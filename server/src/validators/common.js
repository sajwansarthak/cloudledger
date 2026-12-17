import { z } from 'zod';
import { MAX_AMOUNT } from '../constants.js';
import { hasAtMostTwoDecimals } from '../utils/money.js';
import { currentMonth, MONTH_PATTERN } from '../utils/month.js';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

export const idParams = z.object({ id: objectId });

/** Any well-formed month: used for reads, where a future month simply has no data. */
export const month = z.string().regex(MONTH_PATTERN, 'Month must use the YYYY-MM format');

/** A month we can record actual costs for: not in the future. */
export const billableMonth = month.refine(
  (value) => value <= currentMonth(),
  'Costs cannot be recorded for a future month',
);

export const monthQuery = z.object({ month: month.optional() });

export const money = z
  .number({ error: 'Must be a number' })
  .min(0, 'Cannot be negative')
  .max(MAX_AMOUNT, `Cannot exceed ${MAX_AMOUNT.toLocaleString('en-US')}`)
  .refine(hasAtMostTwoDecimals, 'Use at most 2 decimal places');

/** A PATCH body must change something; an empty object is almost always a client bug. */
export const nonEmpty = (schema) =>
  schema.refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update');
