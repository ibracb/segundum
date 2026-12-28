import { Router } from 'express';
import { config, CONDITIONS } from '../config.js';
import {
  ApiError, getRootCategories, getChildCategories, searchProducts,
  getProductDetail, incrementViews, getSellerForSale, proposeSale, getMonthlyHistory, getUserName,
} from '../services/gatewayClient.js';
import { requireAuth, setFlash } from '../middleware/session.js';

const router = Router();

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const conditionOptions = Object.entries(CONDITIONS).map(([value, label]) => ({ value, label }));

/** Adds presentation data to a product (human-readable condition). */
const decorate = (p) => ({ ...p, conditionText: CONDITIONS[p.conditionStatus] });

// ---------------------------------------------------------------- Home
router.get('/', async (req, res, next) => {
  try {
    // Parallel requests; if the backend is down the home page is still rendered
    const [categories, latest] = await Promise.all([
      getRootCategories().catch(() => null),
      searchProducts({ page: 0, size: 8 }).catch(() => null),
    ]);
    res.render('home', {
      title: 'Compra y vende de segunda mano',
      categories: categories || [],
      products: (latest?.items || []).map(decorate),
      apiDown: categories === null && latest === null,
    });
  } catch (err) { next(err); }
});

// -------------------------------------------------------------- Catalog
router.get('/products', async (req, res, next) => {
  try {
    const { categoryId = '', description = '', condition = '', maxPrice = '' } = req.query;
    const pageNumber = Math.max(0, parseInt(req.query.page, 10) || 0);

    const [categories, children, result] = await Promise.all([
      getRootCategories().catch(() => []),
      categoryId ? getChildCategories(categoryId).catch(() => []) : [],
      searchProducts({ categoryId, description, condition, maxPrice, page: pageNumber, size: config.pageSize }),
    ]);

    // Pagination links keeping the active filters
    const baseParams = new URLSearchParams();
    for (const [k, v] of Object.entries({ categoryId, description, condition, maxPrice })) if (v) baseParams.set(k, v);
    const baseQuery = baseParams.toString();

    res.render('catalog', {
      title: 'Catálogo',
      filters: { categoryId, description, condition, maxPrice },
      hasFilters: !!baseQuery,
      categories, children, conditionOptions,
      products: result.items.map(decorate),
      page: result.page,
      baseQuery: baseQuery ? `${baseQuery}&` : '',
      hasPrev: !!result.page && result.page.number > 0,
      hasNext: !!result.page && result.page.number < result.page.totalPages - 1,
      prev: result.page ? result.page.number - 1 : 0,
      next: result.page ? result.page.number + 1 : 0,
    });
  } catch (err) { next(err); }
});

// ----------------------------------------------- Monthly history (most viewed)
router.get('/products/history', async (req, res, next) => {
  try {
    const now = new Date();
    const year = Math.min(now.getFullYear(), Math.max(2000, parseInt(req.query.year, 10) || now.getFullYear()));
    const month = Math.min(12, Math.max(1, parseInt(req.query.month, 10) || now.getMonth() + 1));
    const pageNumber = Math.max(0, parseInt(req.query.page, 10) || 0);
    const result = await getMonthlyHistory(year, month, pageNumber, config.pageSize);

    const years = Array.from({ length: now.getFullYear() - 2023 }, (_, i) => now.getFullYear() - i);
    const months = MONTHS.map((label, i) => ({ value: i + 1, label }));
    res.render('history', {
      title: 'Más vistos del mes',
      year, month, years, months,
      monthLabel: MONTHS[month - 1],
      // The rank continues across pages
      products: result.items.map((p, i) => ({ ...decorate(p), rank: pageNumber * config.pageSize + i + 1 })),
      page: result.page,
      baseQuery: `year=${year}&month=${month}&`,
      basePath: '/products/history',
      hasPrev: !!result.page && result.page.number > 0,
      hasNext: !!result.page && result.page.number < result.page.totalPages - 1,
      prev: result.page ? result.page.number - 1 : 0,
      next: result.page ? result.page.number + 1 : 0,
    });
  } catch (err) { next(err); }
});

// ---------------------------------------------------- Product detail
router.get('/products/:id', async (req, res, next) => {
  try {
    const product = await getProductDetail(req.params.id);
    incrementViews(req.params.id); // does not block the response
    // The detail endpoint does not expose the product status, but the seller's public
    // "for sale" list does: a product that is not in it is not available (draft, reserved, sold).
    const others = await getSellerForSale(product.sellerId, 100).catch(() => null);
    const complete = !!others && (!others.page || others.page.totalElements <= others.items.length);
    const available = others ? others.items.some((p) => p.productId === product.productId) || !complete : true;
    // The seller's name needs a session (the profile endpoint is authenticated); if it cannot
    // be obtained the page simply omits the block
    const isOwner = req.user?.id === product.sellerId;
    const sellerName = req.user && !isOwner
      ? await getUserName(req.token, product.sellerId).catch(() => null)
      : null;
    const loc = product.pickupLocation;
    res.render('product', {
      title: product.title,
      product: { ...product, conditionText: CONDITIONS[product.conditionStatus] },
      more: (others?.items || []).filter((p) => p.productId !== product.productId).slice(0, 4),
      isOwner,
      seller: sellerName && { id: product.sellerId, name: sellerName },
      showLoginForSeller: !req.user,
      available,
      mapUrl: loc ? `https://www.openstreetmap.org/?mlat=${loc.latitude}&mlon=${loc.longitude}#map=14/${loc.latitude}/${loc.longitude}` : null,
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return next(); // → 404
    next(err);
  }
});

// Propose a purchase (creates a sale in PENDING status)
router.post('/products/:id/buy', requireAuth, async (req, res, next) => {
  if (res.locals.isAdmin) {
    setFlash(res, 'warning', 'Los administradores no pueden comprar productos.');
    return res.redirect(`/products/${encodeURIComponent(req.params.id)}`);
  }
  try {
    await proposeSale(req.token, req.params.id, req.user.id);
    setFlash(res, 'success', '¡Propuesta enviada! El vendedor la revisará y la verás en «Mis compras».');
    res.redirect('/account/sales');
  } catch (err) {
    if (err instanceof ApiError && err.status < 500) {
      setFlash(res, 'danger', err.message);
      return res.redirect(`/products/${encodeURIComponent(req.params.id)}`);
    }
    next(err);
  }
});

// ------------------------------------------------------- Static pages
router.get('/how-it-works', (req, res) => res.render('how-it-works', { title: 'Cómo funciona' }));

export default router;
