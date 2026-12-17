import { config } from '../config/env.js';
import { AUTH_COOKIE } from '../middleware/auth.js';
import { authenticate, registerUser, signSessionToken } from '../services/auth.service.js';

const cookieOptions = () => ({
  httpOnly: true,
  secure: config.cookieSecure,
  // "lax" stops the cookie from being sent on cross-site POSTs (basic CSRF protection)
  // while still sending it when the user follows a link to the app.
  sameSite: 'lax',
  path: '/',
});

function startSession(res, user) {
  res.cookie(AUTH_COOKIE, signSessionToken(user), {
    ...cookieOptions(),
    maxAge: config.sessionDays * 24 * 60 * 60 * 1000,
  });
}

export async function register(req, res) {
  const user = await registerUser(req.valid.body);
  startSession(res, user);
  res.status(201).json({ user });
}

export async function login(req, res) {
  const user = await authenticate(req.valid.body);
  startSession(res, user);
  res.json({ user });
}

export function logout(_req, res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions());
  res.status(204).end();
}

export function me(req, res) {
  res.json({ user: req.user });
}
