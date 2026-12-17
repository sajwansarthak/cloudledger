import { CostEntry, Resource } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { isDuplicateKeyError } from '../utils/db.js';
import { fromCents, percentChange } from '../utils/money.js';
import { shiftMonth } from '../utils/month.js';
import { findOwnedProject } from './project.service.js';

const DUPLICATE_NAME = 'This project already has a resource with this name';
const HISTORY_LIMIT = 24;

export async function findOwnedResource(ownerId, resourceId) {
  const resource = await Resource.findOne({ _id: resourceId, owner: ownerId });
  if (!resource) throw AppError.notFound('Resource');
  return resource;
}

/**
 * Resources of a project with their cost for `month` and the month before.
 * `cost: null` means nothing was recorded yet, which is different from a recorded $0.
 */
export async function listResources(ownerId, projectId, month) {
  const project = await findOwnedProject(ownerId, projectId);
  const previousMonth = shiftMonth(month, -1);

  const [resources, entries] = await Promise.all([
    Resource.find({ project: project._id }).collation({ locale: 'en' }).sort({ name: 1 }),
    CostEntry.find({ project: project._id, month: { $in: [previousMonth, month] } }).lean(),
  ]);

  const current = new Map();
  const previous = new Map();
  for (const entry of entries) {
    (entry.month === month ? current : previous).set(String(entry.resource), entry.amountCents);
  }

  return resources.map((resource) => {
    const cents = current.get(resource.id);
    const previousCents = previous.get(resource.id);
    return {
      ...resource.toJSON(),
      cost: cents === undefined ? null : fromCents(cents),
      previousCost: previousCents === undefined ? null : fromCents(previousCents),
      changePct: cents === undefined ? null : percentChange(cents, previousCents),
    };
  });
}

export async function createResource(ownerId, projectId, data) {
  const project = await findOwnedProject(ownerId, projectId);
  try {
    return await Resource.create({ ...data, owner: ownerId, project: project._id });
  } catch (err) {
    if (isDuplicateKeyError(err)) throw AppError.conflict(DUPLICATE_NAME);
    throw err;
  }
}

export async function updateResource(ownerId, resourceId, changes) {
  const resource = await findOwnedResource(ownerId, resourceId);
  resource.set(changes);
  try {
    return await resource.save();
  } catch (err) {
    if (isDuplicateKeyError(err)) throw AppError.conflict(DUPLICATE_NAME);
    throw err;
  }
}

export async function deleteResource(ownerId, resourceId) {
  const resource = await findOwnedResource(ownerId, resourceId);
  await CostEntry.deleteMany({ resource: resource._id });
  await resource.deleteOne();
}

/** The most recent months of cost history for one resource, newest first. */
export async function getResourceCosts(ownerId, resourceId) {
  const resource = await findOwnedResource(ownerId, resourceId);
  const entries = await CostEntry.find({ resource: resource._id })
    .sort({ month: -1 })
    .limit(HISTORY_LIMIT);
  return { resource, entries };
}

/** Every recorded month for one owned resource, formatted as a CSV download. */
export async function getResourceCostHistoryCsv(ownerId, resourceId) {
  const resource = await findOwnedResource(ownerId, resourceId);
  const entries = await CostEntry.find({ resource: resource._id }).sort({ month: -1 }).lean();
  const rows = entries.map((entry) => `${entry.month},${fromCents(entry.amountCents)}`);
  return { resource, csv: ['month,cost_usd', ...rows].join('\r\n') + '\r\n' };
}
