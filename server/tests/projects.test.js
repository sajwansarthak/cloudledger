import { describe, expect, it } from 'vitest';
import {
  createProject,
  createResource,
  recordCosts,
  signedInAgent,
  thisMonth,
} from './helpers.js';

describe('projects', () => {
  it('creates a project and lists it with spend and budget status', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent, {
      name: 'Storefront',
      monthlyBudget: 1000,
      description: 'Customer-facing shop',
    });

    expect(project).toMatchObject({
      name: 'Storefront',
      monthlyBudget: 1000,
      alertThreshold: 80,
      description: 'Customer-facing shop',
    });
    expect(project.monthlyBudgetCents).toBeUndefined();

    const resource = await createResource(agent, project.id);
    await recordCosts(agent, project.id, thisMonth, [{ resourceId: resource.id, amount: 850.5 }]).expect(
      200,
    );

    const res = await agent.get('/api/projects').expect(200);
    expect(res.body.month).toBe(thisMonth);
    expect(res.body.projects).toHaveLength(1);
    expect(res.body.projects[0]).toMatchObject({
      spent: 850.5,
      budgetUsedPct: 85.1,
      budgetStatus: 'warning',
      resourceCount: 1,
    });
  });

  it('validates input', async () => {
    const { agent } = await signedInAgent();
    const res = await agent
      .post('/api/projects')
      .send({ name: '', monthlyBudget: -5, alertThreshold: 150 })
      .expect(400);

    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'monthlyBudget', 'alertThreshold']));
  });

  it('rejects duplicate names for the same user, ignoring case', async () => {
    const { agent } = await signedInAgent();
    await createProject(agent, { name: 'Storefront' });
    const res = await agent
      .post('/api/projects')
      .send({ name: 'STOREFRONT', monthlyBudget: 10 })
      .expect(409);
    expect(res.body.error.message).toMatch(/already have a project/);
  });

  it('allows two users to use the same project name', async () => {
    const alice = await signedInAgent();
    const bob = await signedInAgent();
    await createProject(alice.agent, { name: 'Shared Name' });
    await createProject(bob.agent, { name: 'Shared Name' });
  });

  it('returns a summary with a 6-month trend', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    const res = await agent.get(`/api/projects/${project.id}?month=2026-03`).expect(200);

    expect(res.body.project.trend.map((t) => t.month)).toEqual([
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
  });

  it('updates a project', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    const res = await agent
      .patch(`/api/projects/${project.id}`)
      .send({ monthlyBudget: 2500.75, alertThreshold: 90 })
      .expect(200);

    expect(res.body.project).toMatchObject({ monthlyBudget: 2500.75, alertThreshold: 90 });
  });

  it('rejects an empty update', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    await agent.patch(`/api/projects/${project.id}`).send({}).expect(400);
  });

  it('deletes a project together with its resources and costs', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    const resource = await createResource(agent, project.id);
    await recordCosts(agent, project.id, thisMonth, [{ resourceId: resource.id, amount: 10 }]).expect(
      200,
    );

    await agent.delete(`/api/projects/${project.id}`).expect(204);
    await agent.get(`/api/projects/${project.id}`).expect(404);
    await agent.get(`/api/resources/${resource.id}/costs`).expect(404);

    const dashboard = await agent.get('/api/dashboard').expect(200);
    expect(dashboard.body.totals.spent).toBe(0);
  });

  it('returns 400 for a malformed id and 404 for an unknown one', async () => {
    const { agent } = await signedInAgent();
    await agent.get('/api/projects/not-an-id').expect(400);
    await agent.get('/api/projects/64b7f0c2a1b2c3d4e5f60718').expect(404);
  });

  it("hides other users' projects (404, not 403)", async () => {
    const alice = await signedInAgent();
    const bob = await signedInAgent();
    const project = await createProject(alice.agent);

    await bob.agent.get(`/api/projects/${project.id}`).expect(404);
    await bob.agent.patch(`/api/projects/${project.id}`).send({ name: 'Mine now' }).expect(404);
    await bob.agent.delete(`/api/projects/${project.id}`).expect(404);
    await bob.agent.get(`/api/projects/${project.id}/resources`).expect(404);

    const list = await bob.agent.get('/api/projects').expect(200);
    expect(list.body.projects).toHaveLength(0);
  });
});
