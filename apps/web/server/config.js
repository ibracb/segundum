import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';

// Root .env — the same file Docker Compose interpolates. Shell variables keep
// priority: dotenv never overrides what is already set.
loadDotenv({
  path: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '.env'),
});

// Centralized configuration (environment variables with local-development defaults)
export const config = {
  port: Number(process.env.PORT) || 3000,
  // Base URL of the gateway API (includes the /api context path)
  apiUrl: (process.env.API_GATEWAY_URL || 'http://localhost:8090/api').replace(/\/$/, ''),
  cookieSecret: process.env.COOKIE_SECRET,
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  tokenMaxAgeMs: 3600 * 1000, // same as the gateway's jwt.expiration (1 hour)
  pageSize: Number(process.env.PAGE_SIZE) || 12,
};

// The session and flash cookies are signed with this secret and there is no
// default on purpose: a missing value must fail fast at startup instead of
// breaking every signed cookie at runtime.
if (!config.cookieSecret) {
  throw new Error('COOKIE_SECRET is required (no default): set it in .env before starting the web app');
}

export const CONDITIONS = {
  NEW: 'Nuevo',
  LIKE_NEW: 'Como nuevo',
  GOOD: 'Buen estado',
  ACCEPTABLE: 'Aceptable',
  FOR_PARTS: 'Para piezas',
};

export const SALE_STATUS = {
  PENDING: 'Pendiente',
  RESERVED: 'Reservada',
  REJECTED: 'Rechazada',
  CANCELLED: 'Cancelada',
  COMPLETED: 'Completada',
};
