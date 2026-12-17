import mongoose from 'mongoose';
import { CATEGORIES, ENVIRONMENTS, PROVIDERS, RESOURCE_STATUSES } from '../constants.js';
import { applyToJSON } from './toJSON.js';

const { ObjectId } = mongoose.Schema.Types;

/** A billable cloud resource (a VM, a bucket, a database...) that belongs to a project. */
const resourceSchema = new mongoose.Schema(
  {
    owner: { type: ObjectId, ref: 'User', required: true, index: true },
    project: { type: ObjectId, ref: 'Project', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    provider: { type: String, required: true, enum: PROVIDERS },
    category: { type: String, required: true, enum: CATEGORIES },
    // Free-text product name, e.g. "EC2 t3.large" or "Cloud SQL (Postgres)".
    service: { type: String, trim: true, maxlength: 60, default: '' },
    region: { type: String, trim: true, maxlength: 40, default: '' },
    environment: { type: String, enum: ENVIRONMENTS, default: 'production' },
    status: { type: String, enum: RESOURCE_STATUSES, default: 'active' },
  },
  { timestamps: true },
);

// Resource names are unique within a project, ignoring case.
resourceSchema.index(
  { project: 1, name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } },
);

applyToJSON(resourceSchema, (ret) => {
  ret.owner = String(ret.owner);
  ret.project = String(ret.project);
});

export const Resource = mongoose.model('Resource', resourceSchema);
