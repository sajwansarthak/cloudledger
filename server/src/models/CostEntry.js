import mongoose from 'mongoose';
import { fromCents } from '../utils/money.js';
import { MONTH_PATTERN } from '../utils/month.js';
import { applyToJSON } from './toJSON.js';

const { ObjectId } = mongoose.Schema.Types;

/**
 * What one resource cost in one billing month. `owner` and `project` are copied
 * from the resource so that dashboard aggregations can filter and group without a
 * join on every query.
 */
const costEntrySchema = new mongoose.Schema(
  {
    owner: { type: ObjectId, ref: 'User', required: true },
    project: { type: ObjectId, ref: 'Project', required: true },
    resource: { type: ObjectId, ref: 'Resource', required: true },
    month: { type: String, required: true, match: MONTH_PATTERN },
    amountCents: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

// At most one entry per resource per month; also serves "history of one resource".
costEntrySchema.index({ resource: 1, month: 1 }, { unique: true });
// Dashboard queries: "all of this user's costs in these months".
costEntrySchema.index({ owner: 1, month: 1 });
// Project page queries: "all of this project's costs in these months".
costEntrySchema.index({ project: 1, month: 1 });

applyToJSON(costEntrySchema, (ret) => {
  ret.owner = String(ret.owner);
  ret.project = String(ret.project);
  ret.resource = String(ret.resource);
  ret.amount = fromCents(ret.amountCents);
  delete ret.amountCents;
});

export const CostEntry = mongoose.model('CostEntry', costEntrySchema);
