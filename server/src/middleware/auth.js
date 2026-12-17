import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

export const AUTH_COOKIE = 'cl_session';

/**
 * Require a valid session. The JWT lives in an httpOnly cookie, so page scripts
 * (and any injected XSS payload) cannot read it. The user is re-loaded on every
 * request so a deleted account loses access immediately.
 */
export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) throw AppError.unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw AppError.unauthorized('Your session has expired. Please log in again.');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw AppError.unauthorized();

  req.user = { id: user.id, name: user.name, email: user.email };
  next();
}
