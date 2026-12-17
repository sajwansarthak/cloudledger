import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

// Compared against when the email does not exist, so a login for an unknown email
// takes as long as a wrong password and response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', config.bcryptRounds);

export async function registerUser({ name, email, password }) {
  if (await User.exists({ email })) {
    throw AppError.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
  try {
    return await User.create({ name, email, passwordHash });
  } catch (err) {
    // Two sign-ups with the same email at the same moment: the unique index decides.
    if (err?.code === 11000) throw AppError.conflict('An account with this email already exists');
    throw err;
  }
}

export async function authenticate({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) {
    throw AppError.unauthorized('Invalid email or password');
  }
  return user;
}

export function signSessionToken(user) {
  return jwt.sign({ sub: user.id }, config.jwtSecret, { expiresIn: `${config.sessionDays}d` });
}
