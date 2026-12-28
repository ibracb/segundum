#!/usr/bin/env node
'use strict';

/**
 * SegundUM – demo seed data (optional).
 *
 * Creates a set of demo records through the public gateway API: users,
 * products, sales in several states, and ratings. This is an opt-in script:
 * it only runs when you launch it (`node scripts/seed.js` or
 * `docker compose --profile seed run --rm seed`).
 *
 * Properties:
 *  - Idempotent: every record is checked before being created, so the script
 *    can be re-run or used to recover from a partial run without duplicates.
 *  - Disjoint from the Postman collection: its own users, phones, titles,
 *    prices and categories, so backend tests never collide with the seed.
 *  - Dependency-free: uses the global `fetch` of Node 18 or newer.
 *
 * Environment variables:
 *  - API_GATEWAY_URL       Gateway base URL (default http://localhost:8090/api)
 *  - SEED_ADMIN_EMAIL      Admin email used to check connectivity
 *  - SEED_ADMIN_PASSWORD   Admin password
 *  - SEED_WAIT_ATTEMPTS    Attempts while waiting for the gateway (60)
 *  - SEED_WAIT_DELAY_MS    Delay between attempts in milliseconds (5000)
 */

const API_URL = (process.env.API_GATEWAY_URL || 'http://localhost:8090/api').replace(/\/+$/, '');
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@segundum.com';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'admin123';
const WAIT_ATTEMPTS = Number(process.env.SEED_WAIT_ATTEMPTS || 60);
const WAIT_DELAY_MS = Number(process.env.SEED_WAIT_DELAY_MS || 5000);
const HTTP_ATTEMPTS = 3;
const HTTP_RETRY_DELAY_MS = 1000;
// The product read model is an asynchronous projection: after a state change
// (create, publish, take down, bump views) it takes a few milliseconds to
// reflect it, so re-reads are retried.
const INDEX_ATTEMPTS = 10;
const INDEX_RETRY_DELAY_MS = 1000;
// Statuses worth repeating: server errors and the intermittent 403 observed
// during the first seconds of the microservices' life, when the request
// arrives before they have settled.
const RETRYABLE_STATUSES = [403, 500, 502, 503, 504];

// ---------------------------------------------------------------------------
// Seed data
// ---------------------------------------------------------------------------

// Demo sellers and buyers. None of them matches the Postman collection
// (alvaro@um.es, ibra@um.es, gonzalo@um.es).
const USERS = [
  { key: 'lucia', name: 'Lucía', surname: 'Serrano Ferrer', email: 'lucia.serrano@segundum.demo', password: 'lucia.demo123', birthdate: '1995-04-18', phone: '+34611000001' },
  { key: 'pedro', name: 'Pedro', surname: 'Manso Quintana', email: 'pedro.manso@segundum.demo', password: 'pedro.demo123', birthdate: '1990-11-02', phone: '+34611000002' },
  { key: 'nerea', name: 'Nerea', surname: 'Canizares Roure', email: 'nerea.canizares@segundum.demo', password: 'nerea.demo123', birthdate: '1998-07-25', phone: '+34611000003' },
  { key: 'andres', name: 'Andrés', surname: 'Bou Llorens', email: 'andres.bou@segundum.demo', password: 'andres.demo123', birthdate: '2001-02-14', phone: '+34611000004' },
];

// Products: two sellers, one unpublished item (DRAFT) and the rest for sale.
// Titles and prices of their own, nothing to do with the Postman ones.
const PRODUCTS = [
  { key: 'bicicleta', seller: 'lucia', title: 'Bicicleta de montaña Vibe 29 pulgadas', description: 'Cuadro de aluminio con 21 velocidades, recién revisada en taller', price: 145, conditionStatus: 'GOOD', shippingAvailable: true, pickup: { description: 'Recogida en el campus de Espinardo, Murcia', latitude: 38.017, longitude: -1.172 }, views: 4 },
  { key: 'sofa', seller: 'lucia', title: 'Sofá de tres plazas gris', description: 'Tapizado de franela en buen estado, se puede ver antes de comprar', price: 89.9, conditionStatus: 'LIKE_NEW', shippingAvailable: false, pickup: { description: 'Recogida en el barrio de La Flota, Murcia', latitude: 37.985, longitude: -1.128 }, views: 2 },
  { key: 'trona', seller: 'lucia', title: 'Trona de bebé plegable', description: 'Trona con bandeja y arnés, marcas de uso leves', price: 22.5, conditionStatus: 'ACCEPTABLE', shippingAvailable: true, views: 0, draft: true },
  { key: 'portatil', seller: 'pedro', title: 'Portátil Lenovo ThinkPad T480', description: 'Intel i5, 16 GB de RAM, SSD de 512 GB y batería nueva', price: 320, conditionStatus: 'LIKE_NEW', shippingAvailable: true, pickup: { description: 'Recogida en el centro de Murcia', latitude: 37.983, longitude: -1.129 }, views: 6 },
  { key: 'camara', seller: 'pedro', title: 'Cámara réflex Nikon D3500', description: 'Cuerpo con objetivo 18-55 mm, obturador con pocos disparos', price: 210, conditionStatus: 'GOOD', shippingAvailable: true, views: 3 },
  { key: 'altavoz', seller: 'pedro', title: 'Altavoz Bluetooth sin cargar', description: 'Funciona por cable, la batería ya no retiene carga', price: 15, conditionStatus: 'ACCEPTABLE', shippingAvailable: false, pickup: { description: 'Recogida en la zona norte de Murcia', latitude: 38.025, longitude: -1.135 }, views: 1 },
];

// Sales: one per product, in varied states so the admin panels show a bit of
// everything.
const SALES = [
  { product: 'bicicleta', purchaser: 'nerea', target: 'COMPLETED' },
  { product: 'sofa', purchaser: 'andres', target: 'RESERVED' },
  { product: 'portatil', purchaser: 'nerea', target: 'PENDING' },
  { product: 'camara', purchaser: 'andres', target: 'REJECTED' },
  { product: 'altavoz', purchaser: 'nerea', target: 'CANCELLED' },
];

// Ratings on the completed sale: the buyer rates the seller and the seller
// rates the buyer.
const RATINGS = [
  { sale: 'bicicleta', forRole: 'seller', by: 'nerea', score: 5, comment: 'Trato excelente, la bicicleta estaba tal y como describía' },
  { sale: 'bicicleta', forRole: 'purchaser', by: 'lucia', score: 5, comment: 'Compradora rápida y muy amable en la recogida' },
];

// Transitions needed to reach each sale state, in order, with the role that
// must run them and the state each one is valid from. Only the transitions
// matching the current state are applied, so a re-run continues where it
// left off.
const STEPS = {
  PENDING: [],
  RESERVED: [{ action: 'reserve', role: 'seller', requires: 'PENDING' }],
  COMPLETED: [
    { action: 'reserve', role: 'seller', requires: 'PENDING' },
    { action: 'complete', role: 'seller', requires: 'RESERVED' },
  ],
  REJECTED: [{ action: 'reject', role: 'seller', requires: 'PENDING' }],
  CANCELLED: [
    { action: 'reserve', role: 'seller', requires: 'PENDING' },
    { action: 'cancel-by-purchaser', role: 'purchaser', requires: 'RESERVED' },
  ],
};

const STATE_AFTER = {
  reserve: 'RESERVED',
  complete: 'COMPLETED',
  reject: 'REJECTED',
  'cancel-by-purchaser': 'CANCELLED',
  'cancel-by-seller': 'CANCELLED',
};

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const log = (message) => console.log(`  · ${message}`);
const warn = (message) => console.warn(`  ! ${message}`);
const step = (message) => console.log(`\n== ${message}`);

async function http(method, path, { token, body } = {}) {
  const headers = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;

  const init = {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  };

  let lastError;
  for (let attempt = 1; attempt <= HTTP_ATTEMPTS; attempt++) {
    let res;
    try {
      res = await fetch(`${API_URL}${path}`, init);
    } catch (error) {
      // Network failure: the gateway is not listening yet or it went down.
      lastError = new Error(`${method} ${path}: no response from the gateway (${error.message})`);
      await sleep(HTTP_RETRY_DELAY_MS);
      continue;
    }

    if (RETRYABLE_STATUSES.includes(res.status) && attempt < HTTP_ATTEMPTS) {
      await sleep(HTTP_RETRY_DELAY_MS);
      continue;
    }

    const text = await res.text();
    let json = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    return { status: res.status, headers: res.headers, json, text };
  }

  throw lastError || new Error(`${method} ${path}: no response after ${HTTP_ATTEMPTS} attempts`);
}

function ok(res, expected, context) {
  if (!expected.includes(res.status)) {
    const detail = res.text ? ` – ${res.text.slice(0, 300)}` : '';
    throw new Error(`${context}: expected ${expected.join(' or ')} but got ${res.status}${detail}`);
  }
  return res;
}

/** Identifier of a created resource, taken from the Location header. */
function idFrom(res, context) {
  const location = res.headers.get('location');
  if (!location) throw new Error(`${context}: response has no Location header`);
  return location.split('/').filter(Boolean).pop();
}

/**
 * Items of a list response: HATEOAS (CollectionModel/PagedModel with
 * `_embedded`), a bare array, or `{ items: [...] }` as ratings use.
 * An empty page has no `_embedded`: only `page` remains, and that is also a
 * list (an empty one).
 */
function items(res, context) {
  const json = res.json;
  if (Array.isArray(json)) return json;
  if (json && json._embedded) {
    const lists = Object.values(json._embedded).filter(Array.isArray);
    if (lists.length) return lists[0];
  }
  if (json && Array.isArray(json.items)) return json.items;
  if (json && (json.page || json._links)) return [];
  throw new Error(`${context}: response does not contain a list`);
}

// ---------------------------------------------------------------------------
// Seed steps
// ---------------------------------------------------------------------------

/** Waits for the gateway to listen and answer the admin login. */
async function waitForGateway() {
  let lastError = 'no attempts';

  for (let attempt = 1; attempt <= WAIT_ATTEMPTS; attempt++) {
    let res;
    try {
      res = await http('POST', '/auth/login', {
        body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
      });
    } catch (error) {
      lastError = error.message;
      await sleep(WAIT_DELAY_MS);
      continue;
    }

    if (res.status === 200) return;
    // A 4xx means the gateway already works: the problem is the admin
    // credentials and there is no point in keeping waiting.
    if (res.status < 500) {
      throw new Error(`login for ${ADMIN_EMAIL} returned ${res.status}${res.text ? ` – ${res.text.slice(0, 200)}` : ''}`);
    }
    lastError = `admin login returned ${res.status}`;
    await sleep(WAIT_DELAY_MS);
  }

  throw new Error(`gateway not available at ${API_URL} after ${WAIT_ATTEMPTS} attempts (${lastError})`);
}

/**
 * Creates (or recovers) the seed users and returns their id and token.
 * If the login fails the user is registered; if the registration fails
 * because it already existed, the login is the authority again.
 */
async function ensureUsers() {
  const users = {};

  for (const spec of USERS) {
    const loginBody = { email: spec.email, password: spec.password };
    let login = await http('POST', '/auth/login', { body: loginBody });

    if (login.status !== 200) {
      const created = await http('POST', '/users', {
        body: {
          name: spec.name,
          surname: spec.surname,
          email: spec.email,
          password: spec.password,
          birthdate: spec.birthdate,
          phone: spec.phone,
        },
      });
      if (created.status === 201) log(`user ${spec.email} created`);
      login = await http('POST', '/auth/login', { body: loginBody });
      if (login.status !== 200) {
        ok(created, [201], `registration of ${spec.email}`);
        ok(login, [200], `login of ${spec.email}`);
      }
    } else {
      log(`user ${spec.email} already existed`);
    }

    ok(login, [200], `login of ${spec.email}`);
    if (!login.json || !login.json.id || !login.json.token) {
      throw new Error(`login for ${spec.email}: response does not include id and token`);
    }
    users[spec.key] = { ...spec, id: login.json.id, token: login.json.token };
  }

  return users;
}

/**
 * Picks two categories other than 922 (the one Postman uses): first the
 * children of the root categories and, if there are not enough, the roots
 * themselves.
 */
async function pickCategories() {
  const roots = items(await http('GET', '/categories/root'), 'root categories');
  const candidates = [];
  for (const root of roots) {
    const children = items(
      await http('GET', `/categories/${root.id}/children`),
      `children of ${root.id}`
    );
    candidates.push(...children);
    if (candidates.length >= 2) break;
  }
  const usable = (candidates.length >= 2 ? candidates : roots).filter((c) => String(c.id) !== '922');
  if (usable.length < 2) throw new Error('could not find two usable categories');
  return [usable[0], usable[1]];
}

/**
 * Index of existing products by title. Read from the seller lists (drafts
 * and for sale, with their views) and from the buyers' sales (for the ones
 * that already left the catalog).
 */
async function indexProducts(users) {
  const known = new Map();

  for (const user of Object.values(users)) {
    for (const list of ['drafts', 'for-sale']) {
      const res = await http('GET', `/sellers/${user.id}/products/${list}?size=100`, { token: user.token });
      ok(res, [200], `${list} products of ${user.email}`);
      for (const product of items(res, `${list} products of ${user.email}`)) {
        known.set(product.title, { id: product.productId, views: product.views, seller: user.key, list });
      }
    }
  }

  for (const user of Object.values(users)) {
    const res = await http('GET', `/sales/purchaser/${user.id}?size=100`, { token: user.token });
    ok(res, [200], `sales of ${user.email}`);
    for (const sale of items(res, `sales of ${user.email}`)) {
      if (sale.product && !known.has(sale.product.title)) {
        known.set(sale.product.title, { id: sale.product.productId, views: null, seller: null, list: 'sales' });
      }
    }
  }

  return known;
}

/**
 * Re-reads products until every seed product shows up in some list: the read
 * model is an asynchronous projection and it has just changed with a
 * creation or a publication change.
 */
async function waitForProducts(users) {
  for (let attempt = 1; attempt <= INDEX_ATTEMPTS; attempt++) {
    const known = await indexProducts(users);
    const missing = PRODUCTS.find((spec) => !known.has(spec.title));
    if (!missing) return known;
    if (attempt === INDEX_ATTEMPTS) {
      throw new Error(`product "${missing.title}" does not appear in any list after ${INDEX_ATTEMPTS} attempts`);
    }
    await sleep(INDEX_RETRY_DELAY_MS);
  }
}

/**
 * Waits for the bumped views to show up in the read model, so an immediate
 * re-run does not add them again. Only products with numeric views are
 * checked: the ones that already left the catalog (in a sale) do not expose
 * views in their lists.
 */
async function waitForViews(users) {
  for (let attempt = 1; attempt <= INDEX_ATTEMPTS; attempt++) {
    const known = await indexProducts(users);
    const behind = PRODUCTS.find((spec) => {
      if (!spec.views) return false;
      const found = known.get(spec.title);
      return Boolean(found) && typeof found.views === 'number' && found.views < spec.views;
    });
    if (!behind) return;
    if (attempt === INDEX_ATTEMPTS) {
      warn(`views of "${behind.title}" have not reached the read model; an immediate re-run might overshoot them`);
      return;
    }
    await sleep(INDEX_RETRY_DELAY_MS);
  }
}

/**
 * Creates the missing products, sets their pickup location and publishes
 * them, and bumps their views up to the target without going past it.
 * Returns an index by key with the real id of each product.
 */
async function ensureProducts(users) {
  let known = await indexProducts(users);

  for (const spec of PRODUCTS) {
    if (known.has(spec.title)) {
      log(`product "${spec.title}" already existed`);
      continue;
    }

    const seller = users[spec.seller];
    const created = await http('POST', '/products', {
      token: seller.token,
      body: {
        title: spec.title,
        description: spec.description,
        price: spec.price,
        conditionStatus: spec.conditionStatus,
        categoryId: spec.categoryId,
        shippingAvailable: spec.shippingAvailable,
        sellerId: seller.id,
      },
    });
    ok(created, [201], `product "${spec.title}"`);
    const id = idFrom(created, `product "${spec.title}"`);
    log(`product "${spec.title}" created`);

    if (spec.pickup) {
      const pickup = await http('PATCH', `/products/${id}/pickup-location`, {
        token: seller.token,
        body: spec.pickup,
      });
      ok(pickup, [204], `pickup location of "${spec.title}"`);
    }

    if (!spec.draft) {
      const forSale = await http('PATCH', `/products/${id}/put-for-sale`, { token: seller.token });
      ok(forSale, [204], `publication of "${spec.title}"`);
    }
  }

  // Publication state: every product must end up as the seed declares it
  // (draft or for sale), also when it already existed from a previous run.
  known = await waitForProducts(users);
  for (const spec of PRODUCTS) {
    const found = known.get(spec.title);
    // If it already left the catalog (reserved or sold) it is not touched.
    if (found.list === 'sales') continue;
    const wantsDraft = Boolean(spec.draft);
    if ((found.list === 'drafts') === wantsDraft) continue;

    const seller = users[spec.seller];
    const action = wantsDraft ? 'take-down' : 'put-for-sale';
    const res = await http('PATCH', `/products/${found.id}/${action}`, { token: seller.token });
    if (res.status !== 204) {
      // The list may be stale (asynchronous projection): if re-reading the
      // product shows it already in the desired state, it is not an error.
      const fresh = (await indexProducts(users)).get(spec.title);
      if (!fresh || (fresh.list === 'drafts') !== wantsDraft) {
        ok(res, [204], `${action} of "${spec.title}"`);
      }
    }
    log(`product "${spec.title}": ${wantsDraft ? 'draft' : 'for sale'}`);
  }

  // After creating, publishing or taking down, wait for every product to
  // show up in the read model before moving on.
  known = await waitForProducts(users);

  // Views: re-read so as not to depend on what this run created, and only
  // bump them up to the target, so a re-run does not duplicate them.
  for (const spec of PRODUCTS) {
    if (!spec.views) continue;
    const found = known.get(spec.title);
    if (!found || found.views === null) continue;
    const missing = spec.views - found.views;
    if (missing <= 0) continue;
    const seller = users[spec.seller];
    for (let i = 0; i < missing; i++) {
      const res = await http('PATCH', `/products/${found.id}/views`, { token: seller.token });
      ok(res, [204], `views of "${spec.title}"`);
    }
    log(`views of "${spec.title}": ${found.views} → ${spec.views}`);
  }
  await waitForViews(users);

  known = await indexProducts(users);
  const index = {};
  for (const spec of PRODUCTS) {
    const found = known.get(spec.title);
    if (!found) throw new Error(`product "${spec.title}" does not appear in any list`);
    index[spec.key] = { ...found, title: spec.title, seller: spec.seller };
  }
  return index;
}

/** Drives a sale to the target state, applying only the missing transitions. */
async function reachState(saleId, from, target, seller, purchaser) {
  let state = from;

  for (const stepDef of STEPS[target] || []) {
    if (state === target) break;
    if (state !== stepDef.requires) continue;

    const isSeller = stepDef.role === 'seller';
    const actor = isSeller ? seller : purchaser;
    const res = await http('PATCH', `/sales/${saleId}/${stepDef.action}`, {
      token: actor.token,
      body: isSeller ? { sellerId: seller.id } : { purchaserId: purchaser.id },
    });
    ok(res, [204], `${stepDef.action} of sale ${saleId}`);
    state = STATE_AFTER[stepDef.action];
    log(`sale ${saleId}: ${stepDef.action} → ${state}`);
  }

  if (state !== target) {
    warn(`sale ${saleId}: could not move from ${from} to ${target} (current state: ${state})`);
  }
  return state;
}

/**
 * Creates the missing sales and drives them to their final state. Returns an
 * index by product key with the sale id and its state.
 */
async function ensureSales(users, products) {
  const index = {};

  for (const spec of SALES) {
    const product = products[spec.product];
    const purchaser = users[spec.purchaser];
    const seller = users[product.seller];

    // The buyer's sales, indexed by product, tell whether it already exists.
    const listed = await http('GET', `/sales/purchaser/${purchaser.id}?size=100`, { token: purchaser.token });
    ok(listed, [200], `sales of ${purchaser.email}`);
    const existing = items(listed, `sales of ${purchaser.email}`)
      .find((sale) => sale.product && sale.product.productId === product.id);

    let saleId;
    let state;
    if (existing) {
      saleId = existing.saleId;
      state = existing.status;
      log(`sale of "${product.title}" already existed (${state})`);
    } else {
      const created = await http('POST', '/sales', {
        token: purchaser.token,
        body: { productId: product.id, purchaserId: purchaser.id },
      });
      ok(created, [201], `sale of "${product.title}"`);
      saleId = idFrom(created, `sale of "${product.title}"`);
      state = 'PENDING';
      log(`sale of "${product.title}" created (${saleId})`);
    }

    state = await reachState(saleId, state, spec.target, seller, purchaser);
    index[spec.product] = { id: saleId, state, seller: product.seller, purchaser: spec.purchaser };
  }

  return index;
}

/** Creates the missing ratings on the completed sale. */
async function ensureRatings(users, sales) {
  let createdCount = 0;
  let existingCount = 0;

  for (const spec of RATINGS) {
    const sale = sales[spec.sale];
    if (!sale) {
      warn(`rating skipped: there is no sale for "${spec.sale}"`);
      continue;
    }
    if (sale.state !== 'COMPLETED') {
      warn(`rating skipped: the sale of "${spec.sale}" is ${sale.state}, not COMPLETED`);
      continue;
    }

    const forSeller = spec.forRole === 'seller';
    const seller = users[sale.seller];
    const purchaser = users[sale.purchaser];
    const rated = forSeller ? seller : purchaser;
    const rater = forSeller ? purchaser : seller;
    if (rater.key !== spec.by) {
      warn(`unexpected rating: expected ${spec.by} to rate, but the pairing does not add up`);
    }

    const check = await http('GET', `/ratings/${spec.forRole}/${rated.id}`, { token: rater.token });
    ok(check, [200], `ratings of ${rated.email}`);
    const already = items(check, `ratings of ${rated.email}`).some((r) => r.saleId === sale.id);
    if (already) {
      log(`rating of ${rater.email} to ${rated.email} already existed`);
      existingCount++;
      continue;
    }

    const created = await http('POST', `/ratings/${spec.forRole}`, {
      token: rater.token,
      body: forSeller
        ? { saleId: sale.id, purchaserId: purchaser.id, score: spec.score, comment: spec.comment }
        : { saleId: sale.id, sellerId: seller.id, score: spec.score, comment: spec.comment },
    });
    ok(created, [201], `rating of ${rater.email} to ${rated.email}`);
    log(`rating of ${rater.email} to ${rated.email} created`);
    createdCount++;
  }

  return { created: createdCount, existing: existingCount };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  console.log(`SegundUM – demo seed data against ${API_URL}`);

  step('Waiting for the gateway');
  await waitForGateway();
  log('gateway available');

  step('Users');
  const users = await ensureUsers();

  step('Categories');
  const [categoryA, categoryB] = await pickCategories();
  log(`categories picked: ${categoryA.name} and ${categoryB.name}`);
  PRODUCTS.forEach((product, index) => {
    product.categoryId = (index % 2 === 0 ? categoryA : categoryB).id;
  });

  step('Products');
  const products = await ensureProducts(users);

  step('Sales');
  const sales = await ensureSales(users, products);

  step('Ratings');
  const ratings = await ensureRatings(users, sales);

  const states = SALES.map((spec) => (sales[spec.product] ? sales[spec.product].state : 'no sale')).join(', ');
  console.log('\nSeed completed:');
  console.log(`  · users:     ${Object.keys(users).length}`);
  console.log(`  · products:  ${Object.keys(products).length}`);
  console.log(`  · sales:     ${states}`);
  console.log(`  · ratings:   ${ratings.created + ratings.existing} (${ratings.created} created in this run)`);
  console.log('\nRun the script again whenever you want: it does not duplicate data.');
}

main().catch((error) => {
  console.error(`\nThe seed failed: ${error.message}`);
  process.exit(1);
});
