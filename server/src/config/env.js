import { z } from 'zod';

/**
 * All configuration is read from environment variables once, validated here,
 * and exported as a plain object. The app fails fast with a readable message
 * instead of crashing later on an undefined value.
 */
const DEV_JWT_SECRET = 'dev-only-insecure-secret-do-not-use-in-production';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/cloudledger'),
    JWT_SECRET: z.string().min(32, 'must be at least 32 characters long').optional(),
    SESSION_DAYS: z.coerce.number().int().min(1).max(30).default(7),
    CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
    COOKIE_SECURE: z.enum(['true', 'false']).optional(),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  })
  .refine((env) => env.NODE_ENV !== 'production' || Boolean(env.JWT_SECRET), {
    message: 'is required in production',
    path: ['JWT_SECRET'],
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

const env = parsed.data;
const isProd = env.NODE_ENV === 'production';
const isTest = env.NODE_ENV === 'test';

if (!env.JWT_SECRET && !isTest) {
  console.warn('JWT_SECRET is not set: using an insecure development secret.');
}

export const config = Object.freeze({
  env: env.NODE_ENV,
  isProd,
  isTest,
  port: env.PORT,
  mongoUri: env.MONGODB_URI,
  jwtSecret: env.JWT_SECRET ?? DEV_JWT_SECRET,
  sessionDays: env.SESSION_DAYS,
  clientOrigin: env.CLIENT_ORIGIN,
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : isProd,
  trustProxy: env.TRUST_PROXY,
  // bcrypt is intentionally slow; use the minimum cost in tests to keep them fast.
  bcryptRounds: isTest ? 4 : 12,
});
