import { request, unwrapHal, q } from './http.js';

export const productsApi = {
  // Seller products (drafts require the owner; "for sale" is public)
  drafts: (sellerId) => request(`/sellers/${sellerId}/products/drafts?size=50`).then((r) => unwrapHal(r.data).items),
  forSale: (sellerId) => request(`/sellers/${sellerId}/products/for-sale?size=50`).then((r) => unwrapHal(r.data).items),

  // Product lifecycle
  productDetail: (id) => request(`/products/${id}/detail`).then((r) => r.data),
  createProduct: (body) => request('/products', { method: 'POST', body }).then((r) => r.headers.get('location')?.split('/').pop()),
  updateProduct: (id, body) => request(`/products/${id}`, { method: 'PATCH', body }),
  setPickup: (id, body) => request(`/products/${id}/pickup-location`, { method: 'PATCH', body }),
  putForSale: (id) => request(`/products/${id}/put-for-sale`, { method: 'PATCH' }),
  takeDown: (id) => request(`/products/${id}/take-down`, { method: 'PATCH' }),
  discard: (id) => request(`/products/${id}/discard`, { method: 'DELETE' }),
  remove: (id) => request(`/products/${id}/remove`, { method: 'DELETE' }),

  // Monthly history (most viewed products of a month)
  history: (year, month, page = 0, size = 10) =>
    request(`/products/history/year/${year}/month/${month}${q({ page, size })}`).then((r) => unwrapHal(r.data)),
};
