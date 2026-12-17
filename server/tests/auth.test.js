import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app, signedInAgent } from './helpers.js';

describe('POST /api/auth/register', () => {
  it('creates an account, starts a session and never returns the password hash', async () => {
    const agent = request.agent(app);
    const res = await agent
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ADA@Example.com ', password: 'password123' })
      .expect(201);

    expect(res.body.user).toMatchObject({ name: 'Ada', email: 'ada@example.com' });
    expect(res.body.user.passwordHash).toBeUndefined();

    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/cl_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    await agent.get('/api/auth/me').expect(200);
  });

  it('returns field-level validation errors', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' })
      .expect(400);

    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('rejects a duplicate email regardless of case', async () => {
    await signedInAgent({ email: 'dup@example.com' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'DUP@example.com', password: 'password123' })
      .expect(409);

    expect(res.body.error.message).toMatch(/already exists/);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials', async () => {
    const { credentials } = await signedInAgent();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: credentials.password })
      .expect(200);

    expect(res.body.user.email).toBe(credentials.email);
    expect(res.headers['set-cookie'][0]).toMatch(/cl_session=/);
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    const { credentials } = await signedInAgent();

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: 'wrong-password1' })
      .expect(401);
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever123' })
      .expect(401);

    expect(wrongPassword.body.error.message).toBe('Invalid email or password');
    expect(unknownEmail.body.error.message).toBe('Invalid email or password');
  });
});

describe('session handling', () => {
  it('rejects protected routes without a session', async () => {
    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/projects').expect(401);
  });

  it('rejects a tampered token', async () => {
    await request(app).get('/api/auth/me').set('Cookie', 'cl_session=not.a.jwt').expect(401);
  });

  it('ends the session on logout', async () => {
    const { agent } = await signedInAgent();
    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
  });
});

describe('error handling', () => {
  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ')
      .expect(400);
    expect(res.body.error.message).toBe('Request body is not valid JSON');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body.error.message).toMatch(/not found/);
  });

  it('reports database health', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'up' });
  });
});
