// Entry point of the API services: groups every domain module in a single `api` object,
// so pages and components import `{ api }` from '../services/index.js'.
import { usersApi } from './users.js';
import { categoriesApi } from './categories.js';
import { productsApi } from './products.js';
import { salesApi } from './sales.js';
import { ratingsApi } from './ratings.js';

export { ApiError, unwrapHal } from './http.js';

export const api = {
  ...usersApi,
  ...categoriesApi,
  ...productsApi,
  ...salesApi,
  ...ratingsApi,
};
