import { TREND_MONTHS } from '../constants.js';
import { CostEntry, Project, Resource } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { budgetUsedPct, getBudgetStatus } from '../utils/budget.js';
import { isDuplicateKeyError, mapById, toObjectId } from '../utils/db.js';
import { fromCents, percentChange, toCents } from '../utils/money.js';
import { monthRange, shiftMonth } from '../utils/month.js';

const DUPLICATE_NAME = 'You already have a project with this name';

/**
 * Load a project only if it belongs to the user. Someone else's project returns
 * 404, not 403, so the API never confirms that an id exists for another account.
 */
export async function findOwnedProject(ownerId, projectId) {
  const project = await Project.findOne({ _id: projectId, owner: ownerId });
  if (!project) throw AppError.notFound('Project');
  return project;
}

function withSpend(project, spentCents, resourceCount) {
  return {
    ...project.toJSON(),
    resourceCount,
    spent: fromCents(spentCents),
    budgetUsedPct: budgetUsedPct(spentCents, project.monthlyBudgetCents),
    budgetStatus: getBudgetStatus(spentCents, project.monthlyBudgetCents, project.alertThreshold),
  };
}

/** Convert API fields (dollars) to stored fields (cents). */
function toDocumentFields({ monthlyBudget, ...rest }) {
  return monthlyBudget === undefined
    ? rest
    : { ...rest, monthlyBudgetCents: toCents(monthlyBudget) };
}

export async function listProjects(ownerId, month) {
  const owner = toObjectId(ownerId);
  const [projects, spendRows, countRows] = await Promise.all([
    Project.find({ owner }).sort({ createdAt: -1 }),
    CostEntry.aggregate([
      { $match: { owner, month } },
      { $group: { _id: '$project', cents: { $sum: '$amountCents' } } },
    ]),
    Resource.aggregate([
      { $match: { owner } },
      { $group: { _id: '$project', count: { $sum: 1 } } },
    ]),
  ]);

  const spendByProject = mapById(spendRows, 'cents');
  const countByProject = mapById(countRows, 'count');
  return projects.map((project) =>
    withSpend(project, spendByProject.get(project.id) ?? 0, countByProject.get(project.id) ?? 0),
  );
}

/** One project with its spend for `month`, the month before, and a trend ending at `month`. */
export async function getProjectSummary(ownerId, projectId, month) {
  const project = await findOwnedProject(ownerId, projectId);
  const months = monthRange(month, TREND_MONTHS);

  const [trendRows, resourceCount] = await Promise.all([
    CostEntry.aggregate([
      { $match: { project: project._id, month: { $gte: months[0], $lte: month } } },
      { $group: { _id: '$month', cents: { $sum: '$amountCents' } } },
    ]),
    Resource.countDocuments({ project: project._id }),
  ]);

  const centsByMonth = mapById(trendRows, 'cents');
  const spentCents = centsByMonth.get(month) ?? 0;
  const previousCents = centsByMonth.get(shiftMonth(month, -1)) ?? 0;

  return {
    ...withSpend(project, spentCents, resourceCount),
    month,
    previousSpent: fromCents(previousCents),
    changePct: percentChange(spentCents, previousCents),
    trend: months.map((m) => ({ month: m, spent: fromCents(centsByMonth.get(m) ?? 0) })),
  };
}

export async function createProject(ownerId, data) {
  try {
    return await Project.create({ ...toDocumentFields(data), owner: ownerId });
  } catch (err) {
    if (isDuplicateKeyError(err)) throw AppError.conflict(DUPLICATE_NAME);
    throw err;
  }
}

export async function updateProject(ownerId, projectId, changes) {
  const project = await findOwnedProject(ownerId, projectId);
  project.set(toDocumentFields(changes));
  try {
    return await project.save();
  } catch (err) {
    if (isDuplicateKeyError(err)) throw AppError.conflict(DUPLICATE_NAME);
    throw err;
  }
}

/**
 * Delete a project with its resources and cost history. Children go first: if the
 * process dies halfway, the project still exists and the delete can simply be retried,
 * instead of leaving orphaned costs that nothing points to.
 */
export async function deleteProject(ownerId, projectId) {
  const project = await findOwnedProject(ownerId, projectId);
  await CostEntry.deleteMany({ project: project._id });
  await Resource.deleteMany({ project: project._id });
  await project.deleteOne();
}
