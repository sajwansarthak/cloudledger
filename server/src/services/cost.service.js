import { CostEntry, Resource } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { toCents } from '../utils/money.js';
import { findOwnedProject } from './project.service.js';

/**
 * Record one month of costs for several resources of a project in a single request.
 *
 * Every resource id is checked before anything is written, so a bad id rejects the
 * whole request rather than saving half of it. Each entry then becomes an upsert
 * keyed on (resource, month): saving the same month twice updates rather than
 * duplicates. `amount: null` clears that resource's entry for the month.
 */
export async function upsertMonthCosts(ownerId, projectId, { month, entries }) {
  const project = await findOwnedProject(ownerId, projectId);

  const ids = entries.map((entry) => entry.resourceId);
  const owned = await Resource.find({ _id: { $in: ids }, project: project._id }).select('_id');
  const ownedIds = new Set(owned.map((resource) => resource.id));

  const invalid = entries
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => !ownedIds.has(entry.resourceId))
    .map(({ index }) => ({
      field: `entries.${index}.resourceId`,
      message: 'Resource not found in this project',
    }));
  if (invalid.length > 0) {
    throw AppError.badRequest('Some entries refer to resources outside this project', invalid);
  }

  const operations = entries.map(({ resourceId, amount }) =>
    amount === null
      ? { deleteOne: { filter: { resource: resourceId, month } } }
      : {
          updateOne: {
            filter: { resource: resourceId, month },
            update: {
              $set: { amountCents: toCents(amount) },
              $setOnInsert: { owner: project.owner, project: project._id },
            },
            upsert: true,
          },
        },
  );
  await CostEntry.bulkWrite(operations, { ordered: false });

  const cleared = entries.filter((entry) => entry.amount === null).length;
  return { month, saved: entries.length - cleared, cleared };
}

export async function deleteCostEntry(ownerId, entryId) {
  const entry = await CostEntry.findOneAndDelete({ _id: entryId, owner: ownerId });
  if (!entry) throw AppError.notFound('Cost entry');
}
