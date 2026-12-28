// Shared HTTP layer of the panel. Every call goes to /api (Express proxy → gateway)
// and the httpOnly access_token cookie is sent automatically (same-origin).

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || body?.error || `Error ${status}`);
    this.status = status;
    this.body = body;
    this.field = body?.field || null; // form input the error refers to (set by the Express proxy)
  }
}

/** Performs a request and returns { data, headers }. Throws ApiError on failure. */
export async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // Network failure: the browser message would be in English
    throw new ApiError(503, { message: 'No se pudo conectar con el servidor de SegundUM. Inténtalo de nuevo en unos instantes.' });
  }

  // Expired session (the JWT lasts 1 hour): go back to the login page
  if (res.status === 401) {
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    throw new ApiError(401, { message: 'Sesión caducada' });
  }

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text }; }
  if (!res.ok) throw new ApiError(res.status, data); // the Express proxy already translates the message
  return { data, headers: res.headers };
}

/** HAL responses (PagedModel/CollectionModel) → { items, page } */
export function unwrapHal(data) {
  if (Array.isArray(data)) return { items: data };
  const embedded = data?._embedded ? Object.values(data._embedded)[0] : [];
  return { items: Array.isArray(embedded) ? embedded : [], page: data?.page };
}

/** Builds a query string, skipping empty values: q({ a: 1, b: '' }) → "?a=1" */
export const q = (params) => {
  const sp = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => v !== '' && v != null && sp.set(k, v));
  const s = sp.toString();
  return s ? `?${s}` : '';
};
