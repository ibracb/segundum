import { Router } from 'express';
import { ApiError, login, logoutRemote, registerUser } from '../services/gatewayClient.js';
import { startSession, endSession, setFlash } from '../middleware/session.js';

const router = Router();

/** Only internal redirects are allowed (prevents open redirects). */
const safeNext = (value) => (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/account');

// ---------------------------------------------------------------- Login
router.get('/login', (req, res) => {
  if (req.user) return res.redirect('/account');
  res.render('login', { title: 'Iniciar sesión', next: req.query.next || '' });
});

router.post('/login', async (req, res, next) => {
  const { email = '', password = '' } = req.body;
  try {
    const { data } = await login(email.trim(), password);
    startSession(res, data);
    setFlash(res, 'success', `¡Bienvenido/a, ${data.fullName}!`);
    res.redirect(safeNext(req.body.next));
  } catch (err) {
    if (err instanceof ApiError && err.status < 500) {
      return res.status(401).render('login', {
        title: 'Iniciar sesión', next: req.body.next || '', email,
        error: err.status === 401 ? 'Correo o contraseña incorrectos.' : err.message,
      });
    }
    next(err);
  }
});

// -------------------------------------------------------------- Register
router.get('/register', (req, res) => {
  if (req.user) return res.redirect('/account');
  res.render('register', { title: 'Crear cuenta', values: {} });
});

router.post('/register', async (req, res, next) => {
  const values = {
    name: req.body.name?.trim(), surname: req.body.surname?.trim(),
    email: req.body.email?.trim(), birthdate: req.body.birthdate, phone: req.body.phone?.trim(),
  };
  try {
    await registerUser({ ...values, password: req.body.password });
    setFlash(res, 'success', 'Cuenta creada correctamente. Ya puedes iniciar sesión.');
    res.redirect('/login');
  } catch (err) {
    if (err instanceof ApiError && err.status < 500) {
      // A validation error tied to one input is shown under that input; any other one in an alert
      const known = ['name', 'surname', 'email', 'password', 'phone', 'birthdate'];
      const field = known.includes(err.field) ? err.field : null;
      return res.status(err.status === 409 ? 409 : 400).render('register', {
        title: 'Crear cuenta', values,
        fieldErrors: field ? { [field]: err.message } : null,
        error: field ? null : err.message,
      });
    }
    next(err);
  }
});

// ---------------------------------------------------------------- Logout
router.post('/logout', async (req, res) => {
  // Best effort: ask the gateway to end the session too, then clear our cookies
  if (req.token) await logoutRemote(req.token);
  endSession(res);
  setFlash(res, 'info', 'Has cerrado sesión.');
  res.redirect('/');
});

export default router;
