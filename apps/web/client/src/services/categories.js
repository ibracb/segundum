import { request, unwrapHal } from './http.js';

export const categoriesApi = {
  rootCategories: () => request('/categories/root').then((r) => unwrapHal(r.data).items),
  childCategories: (id) => request(`/categories/${id}/children`).then((r) => unwrapHal(r.data).items),
};
