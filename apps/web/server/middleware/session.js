import { config } from '../config.js';

const baseCookie = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.cookieSecure,
  path: '/',
};

/** Stores the JWT and the user's public data after a successful login. */
export function startSession(res, auth) {
  res.cookie('access_token', auth.token, { ...baseCookie, maxAge: config.tokenMaxAgeMs });
  res.cookie('session', JSON.stringify({ id: auth.id, fullName: auth.fullName, roles: auth.roles }), {
    ...baseCookie, signed: true, maxAge: config.tokenMaxAgeMs,
  });
}

export function endSession(res) {
  res.clearCookie('access_token', baseCookie);
  res.clearCookie('session', baseCookie);
}

/** Reads the session from the cookies and exposes it as req.user, req.token and res.locals.user. */
export function loadSession(req, res, next) {
  req.user = null;
  req.token = req.cookies.access_token || null;
  const raw = req.signedCookies?.session;
  if (raw && req.token) {
    try { req.user = JSON.parse(raw); } catch { req.user = null; }
  }
  res.locals.user = req.user;
  res.locals.isAdmin = !!req.user?.roles?.includes('ADMINISTRATOR');
  next();
}

/** Protects routes: redirects to the login page keeping the destination URL. */
export function requireAuth(req, res, next) {
  if (req.user) return next();
  setFlash(res, 'warning', 'Inicia sesión para acceder a esta página.');
  res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
}

// ---- Flash messages (single-use signed cookie) ------------------------------
export function setFlash(res, type, message) {
  res.cookie('flash', JSON.stringify({ type, message }), { ...baseCookie, signed: true, maxAge: 60_000 });
}

export function flash(req, res, next) {
  const raw = req.signedCookies?.flash;
  if (raw) {
    try { res.locals.flash = JSON.parse(raw); } catch { /* ignorar */ }
    res.clearCookie('flash', baseCookie);
  }
  next();
}
