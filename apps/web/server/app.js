import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { engine } from 'express-handlebars';
import { createProxyMiddleware, responseInterceptor } from 'http-proxy-middleware';
import { translateError, errorField } from './errors.js';

import { config } from './config.js';
import { helpers } from './helpers.js';
import { ApiError } from './services/gatewayClient.js';
import { loadSession, flash } from './middleware/session.js';
import siteRoutes from './routes/site.js';
import authRoutes from './routes/auth.js';
import accountRoutes from './routes/account.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

export const app = express();

// ---- Template engine: express-handlebars + custom and third-party helpers
app.engine('hbs', engine({
  extname: '.hbs',
  layoutsDir: path.join(__dirname, 'views', 'layouts'),
  partialsDir: path.join(__dirname, 'views', 'partials'),
  defaultLayout: 'main',
  helpers,
}));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');

// ---- Proxy /api → gateway (used by the React panel; forwards the access_token cookie)
// It must be registered before express.json() so the request body is not consumed.
const target = new URL(config.apiUrl).origin;
app.use('/api/auth', (req, res) => res.status(404).json({ message: 'Use /login and /logout' }));
app.use('/api', createProxyMiddleware({
  target,
  changeOrigin: true,
  selfHandleResponse: true,
  pathFilter: (p) => !p.startsWith('/api/users/authenticate'),
  pathRewrite: (p) => `/api${p}`.replace(/^\/api\/api/, '/api'),
  on: {
    // Error bodies coming from the backend are in English: translate them before they reach the browser
    proxyRes: responseInterceptor(async (buffer, proxyRes, req, res) => {
      if (proxyRes.statusCode < 400) return buffer;
      let original = '';
      try { original = JSON.parse(buffer.toString('utf8')).message; } catch { /* body is not JSON */ }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return JSON.stringify({
        status: proxyRes.statusCode,
        message: translateError(proxyRes.statusCode, original),
        field: errorField(original), // lets the forms mark the offending input
      });
    }),
    error: (err, req, res) => {
      res.writeHead?.(502, { 'Content-Type': 'application/json' });
      res.end?.(JSON.stringify({ message: translateError(503) }));
    },
  },
}));

// ---- General middleware
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(config.cookieSecret));

// ---- Static assets (own CSS/JS, React bundle and Bootstrap from node_modules)
app.use(express.static(path.join(root, 'public')));
app.use('/vendor/bootstrap', express.static(path.join(root, 'node_modules', 'bootstrap', 'dist')));
app.use('/vendor/bootstrap-icons', express.static(path.join(root, 'node_modules', 'bootstrap-icons', 'font')));

app.use(loadSession);
app.use(flash);

// ---- Routes
app.get('/api-health', (req, res) => res.json({ status: 'ok' }));
app.use('/', authRoutes);
app.use('/account', accountRoutes);
app.use('/', siteRoutes);

// ---- 404 handler
app.use((req, res) => {
  res.status(404).render('error', { title: 'Página no encontrada', code: 404, message: 'La página que buscas no existe o ha sido retirada.' });
});

// ---- Error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err instanceof ApiError ? (err.status >= 500 ? 502 : err.status) : err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).render('error', {
    title: 'Ha ocurrido un error',
    code: status,
    message: err instanceof ApiError ? err.message : 'Algo ha salido mal. Inténtalo de nuevo más tarde.',
  });
});
