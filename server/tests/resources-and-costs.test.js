import { describe, expect, it } from 'vitest';
import { shiftMonth } from '../src/utils/month.js';
import {
  createProject,
  createResource,
  lastMonth,
  recordCosts,
  signedInAgent,
  thisMonth,
} from './helpers.js';

describe('resources', () => {
  it('creates a resource with defaults and lists it', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    const resource = await createResource(agent, project.id, {
      name: 'orders-db',
      provider: 'aws',
      category: 'database',
      service: 'RDS PostgreSQL',
      region: 'us-east-1',
    });

    expect(resource).toMatchObject({
      name: 'orders-db',
      project: project.id,
      environment: 'production',
      status: 'active',
    });

    const res = await agent.get(`/api/projects/${project.id}/resources`).expect(200);
    expect(res.body.resources).toHaveLength(1);
    expect(res.body.resources[0]).toMatchObject({ name: 'orders-db', cost: null });
  });

  it('rejects unknown providers and categories', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    const res = await agent
      .post(`/api/projects/${project.id}/resources`)
      .send({ name: 'x', provider: 'oracle', category: 'magic' })
      .expect(400);

    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(['provider', 'category']);
  });

  it('rejects duplicate names within a project', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    await createResource(agent, project.id, { name: 'web-api' });
    await agent
      .post(`/api/projects/${project.id}/resources`)
      .send({ name: 'WEB-API', provider: 'aws', category: 'compute' })
      .expect(409);
  });

  it('updates status and deletes a resource with its cost history', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    const resource = await createResource(agent, project.id);

    const updated = await agent
      .patch(`/api/resources/${resource.id}`)
      .send({ status: 'stopped' })
      .expect(200);
    expect(updated.body.resource.status).toBe('stopped');

    await recordCosts(agent, project.id, thisMonth, [
      { resourceId: resource.id, amount: 5 },
    ]).expect(200);
    await agent.delete(`/api/resources/${resource.id}`).expect(204);
    await agent.get(`/api/resources/${resource.id}/costs`).expect(404);

    const summary = await agent.get(`/api/projects/${project.id}`).expect(200);
    expect(summary.body.project.spent).toBe(0);
  });

  it('cannot be edited by another user', async () => {
    const alice = await signedInAgent();
    const bob = await signedInAgent();
    const project = await createProject(alice.agent);
    const resource = await createResource(alice.agent, project.id);

    await bob.agent.patch(`/api/resources/${resource.id}`).send({ name: 'hijack' }).expect(404);
    await bob.agent.delete(`/api/resources/${resource.id}`).expect(404);
    await bob.agent
      .post(`/api/projects/${project.id}/resources`)
      .send({ name: 'x', provider: 'aws', category: 'compute' })
      .expect(404);
  });
});

describe('recording costs', () => {
  it('upserts one month of costs and reports change vs last month', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    const api = await createResource(agent, project.id, { name: 'web-api' });
    const db = await createResource(agent, project.id, { name: 'orders-db', category: 'database' });

    await recordCosts(agent, project.id, lastMonth, [
      { resourceId: api.id, amount: 100 },
      { resourceId: db.id, amount: 200 },
    ]).expect(200);

    const res = await recordCosts(agent, project.id, thisMonth, [
      { resourceId: api.id, amount: 150 },
      { resourceId: db.id, amount: 200 },
    ]).expect(200);
    expect(res.body).toEqual({ month: thisMonth, saved: 2, cleared: 0 });

    // Saving the same month again updates instead of duplicating.
    await recordCosts(agent, project.id, thisMonth, [
      { resourceId: api.id, amount: 120.25 },
    ]).expect(200);

    const list = await agent.get(`/api/projects/${project.id}/resources`).expect(200);
    const byName = Object.fromEntries(list.body.resources.map((r) => [r.name, r]));
    expect(byName['web-api']).toMatchObject({ cost: 120.25, previousCost: 100, changePct: 20.3 });
    expect(byName['orders-db']).toMatchObject({ cost: 200, previousCost: 200, changePct: 0 });

    const history = await agent.get(`/api/resources/${api.id}/costs`).expect(200);
    expect(history.body.entries.map((e) => [e.month, e.amount])).toEqual([
      [thisMonth, 120.25],
      [lastMonth, 100],
    ]);
  });

  it('exports every recorded month as a newest-first CSV', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    const resource = await createResource(agent, project.id);

    for (let monthsAgo = 0; monthsAgo < 25; monthsAgo += 1) {
      await recordCosts(agent, project.id, shiftMonth(thisMonth, -monthsAgo), [
        { resourceId: resource.id, amount: monthsAgo + 1 },
      ]).expect(200);
    }

    const response = await agent.get(`/api/resources/${resource.id}/costs/export`).expect(200);

    expect(response.headers['content-type']).toMatch(/^text\/csv/);
    expect(response.headers['content-disposition']).toBe(
      'attachment; filename="web-api-cost-history.csv"',
    );
    const rows = response.text.trimEnd().split('\r\n');
    expect(rows).toHaveLength(26);
    expect(rows[0]).toBe('month,cost_usd');
    expect(rows[1]).toBe(`${thisMonth},1`);
    expect(rows.at(-1)).toBe(`${shiftMonth(thisMonth, -24)},25`);
  });

  it('only exports cost history to its owner', async () => {
    const alice = await signedInAgent();
    const bob = await signedInAgent();
    const project = await createProject(alice.agent);
    const resource = await createResource(alice.agent, project.id);

    await bob.agent.get(`/api/resources/${resource.id}/costs/export`).expect(404);
    await alice.agent.get('/api/resources/000000000000000000000000/costs/export').expect(404);
  });

  it('clears an entry when amount is null', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    const resource = await createResource(agent, project.id);
    await recordCosts(agent, project.id, thisMonth, [
      { resourceId: resource.id, amount: 42 },
    ]).expect(200);

    const res = await recordCosts(agent, project.id, thisMonth, [
      { resourceId: resource.id, amount: null },
    ]).expect(200);
    expect(res.body.cleared).toBe(1);

    const list = await agent.get(`/api/projects/${project.id}/resources`).expect(200);
    expect(list.body.resources[0].cost).toBeNull();
  });

  it('rejects future months, negative amounts, too many decimals and duplicates', async () => {
    const { agent } = await signedInAgent();
    const project = await createProject(agent);
    const resource = await createResource(agent, project.id);

    const future = await recordCosts(agent, project.id, shiftMonth(thisMonth, 1), [
      { resourceId: resource.id, amount: 1 },
    ]).expect(400);
    expect(future.body.error.details[0]).toMatchObject({ field: 'month' });

    const invalid = await recordCosts(agent, project.id, thisMonth, [
      { resourceId: resource.id, amount: -1 },
    ]).expect(400);
    expect(invalid.body.error.details[0].field).toBe('entries.0.amount');

    await recordCosts(agent, project.id, thisMonth, [
      { resourceId: resource.id, amount: 1.234 },
    ]).expect(400);

    await recordCosts(agent, project.id, thisMonth, [
      { resourceId: resource.id, amount: 1 },
      { resourceId: resource.id, amount: 2 },
    ]).expect(400);
  });

  it('rejects the whole batch if any resource belongs to another project', async () => {
    const { agent } = await signedInAgent();
    const projectA = await createProject(agent, { name: 'A' });
    const projectB = await createProject(agent, { name: 'B' });
    const inA = await createResource(agent, projectA.id);
    const inB = await createResource(agent, projectB.id);

    const res = await recordCosts(agent, projectA.id, thisMonth, [
      { resourceId: inA.id, amount: 10 },
      { resourceId: inB.id, amount: 10 },
    ]).expect(400);
    expect(res.body.error.details).toEqual([
      { field: 'entries.1.resourceId', message: 'Resource not found in this project' },
    ]);

    // Nothing was written, including the valid entry.
    const list = await agent.get(`/api/projects/${projectA.id}/resources`).expect(200);
    expect(list.body.resources[0].cost).toBeNull();
  });

  it('deletes a single cost entry, only for its owner', async () => {
    const alice = await signedInAgent();
    const bob = await signedInAgent();
    const project = await createProject(alice.agent);
    const resource = await createResource(alice.agent, project.id);
    await recordCosts(alice.agent, project.id, thisMonth, [
      { resourceId: resource.id, amount: 9 },
    ]).expect(200);

    const history = await alice.agent.get(`/api/resources/${resource.id}/costs`).expect(200);
    const entryId = history.body.entries[0].id;

    await bob.agent.delete(`/api/costs/${entryId}`).expect(404);
    await alice.agent.delete(`/api/costs/${entryId}`).expect(204);
    await alice.agent.delete(`/api/costs/${entryId}`).expect(404);
  });
});
