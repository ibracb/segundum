import { request } from './http.js';

export const usersApi = {
  profile: (id) => request(`/users/${id}/profile`).then((r) => r.data),
  stats: (id) => request(`/users/${id}/stats`).then((r) => r.data),
  userRatings: (id) => request(`/users/${id}/ratings`).then((r) => r.data),
  updateProfile: (id, body) => request(`/users/${id}`, { method: 'PATCH', body }),
  deactivate: (id) => request(`/users/${id}`, { method: 'DELETE' }),

  // Administrator only
  users: async () => {
    const data = (await request('/users')).data;
    // The user service answers { users: [{ url, info: {...} }] }; be tolerant with the shape
    const list = Array.isArray(data) ? data : Object.values(data || {}).find(Array.isArray) || [];
    return list.map((r) => r.info ?? r);
  },
};
