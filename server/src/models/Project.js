import mongoose from 'mongoose';
import { DEFAULT_ALERT_THRESHOLD } from '../constants.js';
import { fromCents } from '../utils/money.js';
import { applyToJSON } from './toJSON.js';

const projectSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    // 0 means "no budget set".
    monthlyBudgetCents: { type: Number, required: true, min: 0 },
    // Percent of the budget at which the project is flagged as "warning".
    alertThreshold: { type: Number, min: 1, max: 100, default: DEFAULT_ALERT_THRESHOLD },
  },
  { timestamps: true },
);

// Project names are unique per user, ignoring case ("Storefront" == "storefront").
projectSchema.index(
  { owner: 1, name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } },
);

applyToJSON(projectSchema, (ret) => {
  ret.owner = String(ret.owner);
  ret.monthlyBudget = fromCents(ret.monthlyBudgetCents);
  delete ret.monthlyBudgetCents;
});

export const Project = mongoose.model('Project', projectSchema);
