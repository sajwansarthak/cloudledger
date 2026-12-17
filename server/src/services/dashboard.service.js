import { SPIKE_MIN_CENTS, SPIKE_RATIO, TREND_MONTHS } from '../constants.js';
import { CostEntry, Project, Resource } from '../models/index.js';
import { budgetUsedPct, getBudgetStatus } from '../utils/budget.js';
import { mapById, toObjectId } from '../utils/db.js';
import { fromCents, percentChange } from '../utils/money.js';
import { monthRange, shiftMonth } from '../utils/month.js';

const SEVERITY_ORDER = { critical: 0, warning: 1, info: 2 };

/**
 * Everything the dashboard shows for one month, built from four queries that run
 * in parallel:
 *   1. the user's projects (for budgets)
 *   2. total spend per month for the trend chart
 *   3. this month's spend split by provider, category and project ($facet runs the
 *      three groupings over a single scan of the matched entries)
 *   4. per-resource spend for this month and last month, for the insights
 */
export async function getDashboard(ownerId, month) {
  const owner = toObjectId(ownerId);
  const previousMonth = shiftMonth(month, -1);
  const trendMonths = monthRange(month, TREND_MONTHS);
  const resources = Resource.collection.name;

  const [projects, trendRows, [breakdown], resourceRows] = await Promise.all([
    Project.find({ owner }).lean(),

    CostEntry.aggregate([
      { $match: { owner, month: { $gte: trendMonths[0], $lte: month } } },
      { $group: { _id: '$month', cents: { $sum: '$amountCents' } } },
    ]),

    CostEntry.aggregate([
      { $match: { owner, month } },
      { $lookup: { from: resources, localField: 'resource', foreignField: '_id', as: 'res' } },
      { $unwind: '$res' },
      {
        $facet: {
          byProvider: [
            { $group: { _id: '$res.provider', cents: { $sum: '$amountCents' } } },
            { $sort: { cents: -1 } },
          ],
          byCategory: [
            { $group: { _id: '$res.category', cents: { $sum: '$amountCents' } } },
            { $sort: { cents: -1 } },
          ],
          byProject: [{ $group: { _id: '$project', cents: { $sum: '$amountCents' } } }],
        },
      },
    ]),

    CostEntry.aggregate([
      { $match: { owner, month: { $in: [previousMonth, month] } } },
      {
        $group: {
          _id: '$resource',
          current: { $sum: { $cond: [{ $eq: ['$month', month] }, '$amountCents', 0] } },
          previous: { $sum: { $cond: [{ $eq: ['$month', previousMonth] }, '$amountCents', 0] } },
        },
      },
      { $lookup: { from: resources, localField: '_id', foreignField: '_id', as: 'res' } },
      { $unwind: '$res' },
      {
        $project: {
          current: 1,
          previous: 1,
          name: '$res.name',
          status: '$res.status',
          project: '$res.project',
        },
      },
    ]),
  ]);

  const centsByMonth = mapById(trendRows, 'cents');
  const spentCents = centsByMonth.get(month) ?? 0;
  const previousCents = centsByMonth.get(previousMonth) ?? 0;
  const budgetCents = projects.reduce((sum, p) => sum + p.monthlyBudgetCents, 0);

  const spendByProject = mapById(breakdown.byProject, 'cents');
  const projectSummaries = projects
    .map((p) => {
      const cents = spendByProject.get(String(p._id)) ?? 0;
      return {
        id: String(p._id),
        name: p.name,
        monthlyBudget: fromCents(p.monthlyBudgetCents),
        alertThreshold: p.alertThreshold,
        spent: fromCents(cents),
        budgetUsedPct: budgetUsedPct(cents, p.monthlyBudgetCents),
        budgetStatus: getBudgetStatus(cents, p.monthlyBudgetCents, p.alertThreshold),
      };
    })
    .sort((a, b) => b.spent - a.spent);

  return {
    month,
    totals: {
      spent: fromCents(spentCents),
      previousSpent: fromCents(previousCents),
      changePct: percentChange(spentCents, previousCents),
      budget: fromCents(budgetCents),
      budgetUsedPct: budgetUsedPct(spentCents, budgetCents),
      projectCount: projects.length,
    },
    trend: trendMonths.map((m) => ({ month: m, spent: fromCents(centsByMonth.get(m) ?? 0) })),
    byProvider: breakdown.byProvider.map((row) => ({ key: row._id, spent: fromCents(row.cents) })),
    byCategory: breakdown.byCategory.map((row) => ({ key: row._id, spent: fromCents(row.cents) })),
    projects: projectSummaries,
    insights: buildInsights(projectSummaries, resourceRows),
  };
}

/**
 * Rules that turn raw numbers into things worth acting on:
 *  - a project is over budget (critical) or has crossed its alert threshold (warning)
 *  - a stopped/terminated resource still cost money this month (likely waste,
 *    e.g. disks or IPs left behind after shutting a VM down)
 *  - a resource's cost jumped sharply compared with last month
 */
export function buildInsights(projectSummaries, resourceRows) {
  const projectNames = new Map(projectSummaries.map((p) => [p.id, p.name]));
  const insights = [];

  for (const p of projectSummaries) {
    if (p.budgetStatus === 'over') {
      insights.push({
        type: 'over_budget',
        severity: 'critical',
        projectId: p.id,
        title: `${p.name} is over budget`,
        message: `Spent ${p.budgetUsedPct}% of its ${formatUSD(p.monthlyBudget)} monthly budget.`,
      });
    } else if (p.budgetStatus === 'warning') {
      insights.push({
        type: 'near_budget',
        severity: 'warning',
        projectId: p.id,
        title: `${p.name} is close to its budget`,
        message: `Used ${p.budgetUsedPct}% of ${formatUSD(p.monthlyBudget)} (alert at ${p.alertThreshold}%).`,
      });
    }
  }

  for (const r of resourceRows) {
    const projectId = String(r.project);
    const where = projectNames.get(projectId);

    if (r.status !== 'active' && r.current > 0) {
      insights.push({
        type: 'idle_spend',
        severity: 'warning',
        projectId,
        resourceId: String(r._id),
        amount: fromCents(r.current),
        title: `${r.name} is ${r.status} but still costing money`,
        message: `${formatUSD(fromCents(r.current))} this month in ${where}. Check for leftover disks, IPs or snapshots.`,
      });
    }

    const grewSharply = r.previous > 0 && r.current >= r.previous * SPIKE_RATIO;
    if (grewSharply && r.current - r.previous >= SPIKE_MIN_CENTS) {
      insights.push({
        type: 'cost_spike',
        severity: 'info',
        projectId,
        resourceId: String(r._id),
        amount: fromCents(r.current - r.previous),
        title: `${r.name} cost jumped ${percentChange(r.current, r.previous)}%`,
        message: `${formatUSD(fromCents(r.previous))} last month → ${formatUSD(fromCents(r.current))} this month in ${where}.`,
      });
    }
  }

  return insights.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const formatUSD = (amount) => usd.format(amount);
