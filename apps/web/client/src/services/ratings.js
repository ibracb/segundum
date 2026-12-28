import { request } from './http.js';

// rating-service (.NET) returns { items: [...] } (or Items depending on the JSON configuration)
function unwrapRatings(data) {
  if (Array.isArray(data)) return data;
  return data?.items || data?.Items || [];
}

export const ratingsApi = {
  rateSeller: (body) => request('/ratings/seller', { method: 'POST', body }),
  ratePurchaser: (body) => request('/ratings/purchaser', { method: 'POST', body }),
  ratingById: (id) => request(`/ratings/${id}`).then((r) => r.data),
  receivedAsSeller: (id) => request(`/ratings/seller/${id}`).then((r) => unwrapRatings(r.data)),
  receivedAsPurchaser: (id) => request(`/ratings/purchaser/${id}`).then((r) => unwrapRatings(r.data)),
};
