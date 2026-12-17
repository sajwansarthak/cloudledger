import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/env.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    config: {
      ...actual.config,
      isTest: false,
    },
  };
});

const { createApp } = await import('../src/app.js');

describe('POST /api/auth/login rate limiter', () => {
  it('allows 20 attempts per IP and blocks the 21st', async () => {
    const app = createApp();

    for (let attempt = 0; attempt < 20; attempt += 1) {
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'wrong-password' })
        .expect(401);
    }

    const blocked = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong-password' })
      .expect(429);

    expect(blocked.body.error.message).toBe(
      'Too many attempts. Please try again in a few minutes.',
    );
  });
});
