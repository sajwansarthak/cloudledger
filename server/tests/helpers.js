import request from 'supertest';
import { createApp } from '../src/app.js';
import { currentMonth, shiftMonth } from '../src/utils/month.js';

export const app = createApp();

export const thisMonth = currentMonth();
export const lastMonth = shiftMonth(thisMonth, -1);

let userCounter = 0;

/** Register a fresh user and return a supertest agent that keeps the session cookie. */
export async function signedInAgent(overrides = {}) {
  userCounter += 1;
  const agent = request.agent(app);
  const credentials = {
    name: 'Test User',
    email: `user${userCounter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await agent.post('/api/auth/register').send(credentials).expect(201);
  return { agent, user: res.body.user, credentials };
}

export async function createProject(agent, data = {}) {
  const res = await agent
    .post('/api/projects')
    .send({ name: 'Storefront', monthlyBudget: 1000, ...data })
    .expect(201);
  return res.body.project;
}

export async function createResource(agent, projectId, data = {}) {
  const res = await agent
    .post(`/api/projects/${projectId}/resources`)
    .send({ name: 'web-api', provider: 'aws', category: 'compute', ...data })
    .expect(201);
  return res.body.resource;
}

export function recordCosts(agent, projectId, month, entries) {
  return agent.put(`/api/projects/${projectId}/costs`).send({ month, entries });
}
