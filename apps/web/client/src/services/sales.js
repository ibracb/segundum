import { request, unwrapHal, q } from './http.js';

export const salesApi = {
  salesAsPurchaser: (id, status) => request(`/sales/purchaser/${id}${q({ status, size: 50 })}`).then((r) => unwrapHal(r.data).items),
  salesAsSeller: (id, status) => request(`/sales/seller/${id}${q({ status, size: 50 })}`).then((r) => unwrapHal(r.data).items),
  saleAction: (saleId, action, body) => request(`/sales/${saleId}/${action}`, { method: 'PATCH', body }),

  // Administrator only: search across all sales
  searchSales: (params) => request(`/sales${q(params)}`).then((r) => unwrapHal(r.data)),
};
