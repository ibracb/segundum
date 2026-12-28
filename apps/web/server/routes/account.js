import { Router } from 'express';
import { requireAuth } from '../middleware/session.js';

const router = Router();

// The private area is a React SPA (react-router with basename "/account").
// Express only serves the HBS page that contains the root node and the bundle.
router.get(['/', '/*splat'], requireAuth, (req, res) => {
  res.render('account', { layout: 'app', title: 'Mi cuenta' });
});

export default router;
