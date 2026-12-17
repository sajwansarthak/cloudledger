import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { config } from '../config/env.js';
import * as auth from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/auth.schemas.js';

// Slow down password guessing: 20 attempts per IP per 15 minutes.
const credentialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => config.isTest,
  message: { error: { message: 'Too many attempts. Please try again in a few minutes.' } },
});

const router = Router();

router.post('/register', credentialLimiter, validate({ body: registerSchema }), auth.register);
router.post('/login', credentialLimiter, validate({ body: loginSchema }), auth.login);
router.post('/logout', auth.logout);
router.get('/me', requireAuth, auth.me);

export default router;
