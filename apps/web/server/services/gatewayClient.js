import { config } from '../config.js';
import { translateError, errorField } from '../errors.js';

/** API error carrying the HTTP status and the body returned by the gateway. */
export class ApiError extends Error {
  constructor(status, body) {
    // The message is always translated: the UI is entirely in Spanish
    super(translateError(status, body?.message || body?.error));
    this.field = errorField(body?.message || body?.error);
    this.status = status;
    this.body = body;
  }
}

/**
 * Minimal client for the gateway API (native fetch + async/await).
 * @param {string} path  Relative path, e.g. "/products?page=0"
 * @param {{method?:string, body?:object, token?:string}} [opts]
 * @returns {Promise<{status:number, data:any, headers:Headers}>}
 */
export async function api(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(config.apiUrl + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new ApiError(503, {});
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  if (!res.ok) throw new ApiError(res.status, typeof data === 'object' ? data : { message: data });
  return { status: res.status, data, headers: res.headers };
}

/**
 * Normalizes a HAL response (Spring HATEOAS): PagedModel or CollectionModel.
 * Returns { items, page } regardless of the name of the embedded collection.
 */
export function unwrapHal(data) {
  if (Array.isArray(data)) return { items: data, page: null };
  const embedded = data?._embedded ? Object.values(data._embedded)[0] : [];
  const items = Array.isArray(embedded) ? embedded : [];
  const p = data?.page;
  return {
    items,
    page: p && {
      size: p.size, number: p.number,
      totalElements: p.totalElements, totalPages: p.totalPages,
    },
  };
}

/** Extracts the id of the created resource from the Location header. */
export function idFromLocation(headers) {
  const loc = headers.get('location');
  return loc ? loc.split('/').filter(Boolean).pop() : null;
}

// ---- Domain functions ----------------------------------------------------

export const getRootCategories = async () =>
  unwrapHal((await api('/categories/root')).data).items;

export const getChildCategories = async (id) =>
  unwrapHal((await api(`/categories/${encodeURIComponent(id)}/children`)).data).items;

export async function searchProducts(filters = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v);
  }
  return unwrapHal((await api(`/products?${qs}`)).data);
}

export const getProductDetail = async (id) =>
  (await api(`/products/${encodeURIComponent(id)}/detail`)).data;

export const incrementViews = (id) =>
  api(`/products/${encodeURIComponent(id)}/views`, { method: 'PATCH' }).catch(() => null);

export const getSellerForSale = async (sellerId, size = 4) =>
  unwrapHal((await api(`/sellers/${encodeURIComponent(sellerId)}/products/for-sale?size=${size}`)).data);

export const login = (email, password) =>
  api('/auth/login', { method: 'POST', body: { email, password } });

export const registerUser = (payload) =>
  api('/users', { method: 'POST', body: payload });

export const proposeSale = (token, productId, purchaserId) =>
  api('/sales', { method: 'POST', token, body: { productId, purchaserId } });

export const logoutRemote = (token) =>
  api('/auth/logout', { method: 'POST', token }).catch(() => null);

/** Monthly history: products published in a month, sorted by views (public). */
export async function getMonthlyHistory(year, month, page = 0, size = 12) {
  return unwrapHal((await api(`/products/history/year/${year}/month/${month}?page=${page}&size=${size}`)).data);
}

/** Public name of a user. Only the name is returned: the profile also has email and phone. */
export async function getUserName(token, userId) {
  const { data } = await api(`/users/${encodeURIComponent(userId)}/profile`, { token });
  return [data?.name, data?.surname].filter(Boolean).join(' ') || null;
}
