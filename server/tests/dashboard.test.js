import { describe, expect, it } from 'vitest';
import {
  createProject,
  createResource,
  lastMonth,
  recordCosts,
  signedInAgent,
  thisMonth,
} from './helpers.js';

async function seedScenario(agent) {
  const shop = await createProject(agent, { name: 'Shop', monthlyBudget: 300 });
  const data = await createProject(agent, { name: 'Data', monthlyBudget: 1000 });

  const web = await createResource(agent, shop.id, {
    name: 'web',
    provider: 'aws',
    category: 'compute',
  });
  const db = await createResource(agent, shop.id, {
    name: 'db',
    provider: 'aws',
    category: 'database',
  });
  const oldVm = await createResource(agent, shop.id, {
    name: 'old-vm',
    provider: 'azure',
    category: 'compute',
    status: 'stopped',
  });
  const warehouse = await createResource(agent, data.id, {
    name: 'warehouse',
    provider: 'gcp',
    category: 'analytics',
  });

  await recordCosts(agent, shop.id, lastMonth, [
    { resourceId: web.id, amount: 100 },
    { resourceId: db.id, amount: 100 },
  ]).expect(200);
  await recordCosts(agent, shop.id, thisMonth, [
    { resourceId: web.id, amount: 200 }, // doubled: spike
    { resourceId: db.id, amount: 100 },
    { resourceId: oldVm.id, amount: 25.5 }, // stopped but billed: idle spend
  ]).expect(200);
  await recordCosts(agent, data.id, thisMonth, [{ resourceId: warehouse.id, amount: 400 }]).expect(
    200,
  );

  return { shop, data, web, oldVm };
}

describe('GET /api/dashboard', () => {
  it('summarises totals, trend and breakdowns for the month', async () => {
    const { agent } = await signedInAgent();
    await seedScenario(agent);

    const res = await agent.get(`/api/dashboard?month=${thisMonth}`).expect(200);
    const body = res.body;

    expect(body.totals).toEqual({
      spent: 725.5,
      previousSpent: 200,
      changePct: 262.8,
      budget: 1300,
      budgetUsedPct: 55.8,
      projectCount: 2,
    });

    expect(body.trend).toHaveLength(6);
    expect(body.trend.at(-1)).toEqual({ month: thisMonth, spent: 725.5 });
    expect(body.trend.at(-2)).toEqual({ month: lastMonth, spent: 200 });

    expect(body.byProvider).toEqual([
      { key: 'gcp', spent: 400 },
      { key: 'aws', spent: 300 },
      { key: 'azure', spent: 25.5 },
    ]);
    expect(body.byCategory[0]).toEqual({ key: 'analytics', spent: 400 });

    const shop = body.projects.find((p) => p.name === 'Shop');
    expect(shop).toMatchObject({ spent: 325.5, budgetStatus: 'over', budgetUsedPct: 108.5 });
  });

  it('flags over-budget projects, idle spend and cost spikes, most severe first', async () => {
    const { agent } = await signedInAgent();
    const { shop, web, oldVm } = await seedScenario(agent);

    const { body } = await agent.get('/api/dashboard').expect(200);
    const summary = body.insights.map((i) => [i.type, i.severity]);

    expect(summary).toEqual([
      ['over_budget', 'critical'],
      ['idle_spend', 'warning'],
      ['cost_spike', 'info'],
    ]);
    expect(body.insights[0].projectId).toBe(shop.id);
    expect(body.insights[1]).toMatchObject({
      resourceId: oldVm.id,
      amount: 25.5,
      title: expect.stringMatching(/stopped/),
    });
    expect(body.insights[2]).toMatchObject({
      resourceId: web.id,
      amount: 100,
      title: expect.stringMatching(/100%/),
    });
  });

  it('returns zeros for a user with no data', async () => {
    const { agent } = await signedInAgent();
    const { body } = await agent.get('/api/dashboard').expect(200);

    expect(body.totals).toMatchObject({
      spent: 0,
      budget: 0,
      changePct: null,
      budgetUsedPct: null,
    });
    expect(body.trend.every((t) => t.spent === 0)).toBe(true);
    expect(body.insights).toEqual([]);
  });

  it("never includes another user's costs", async () => {
    const alice = await signedInAgent();
    const bob = await signedInAgent();
    await seedScenario(alice.agent);

    const { body } = await bob.agent.get('/api/dashboard').expect(200);
    expect(body.totals.spent).toBe(0);
    expect(body.byProvider).toEqual([]);
  });

  it('rejects a malformed month', async () => {
    const { agent } = await signedInAgent();
    await agent.get('/api/dashboard?month=2026-13').expect(400);
  });
});
