import { z } from 'zod';
import { billableMonth, money, objectId } from './common.js';

/**
 * Record (or clear) one month of costs for several resources of a project at once.
 * `amount: null` removes that resource's entry for the month.
 */
export const upsertCostsSchema = z.object({
  month: billableMonth,
  entries: z
    .array(
      z.object({
        resourceId: objectId,
        amount: money.nullable(),
      }),
    )
    .min(1, 'Provide at least one entry')
    .max(500, 'Too many entries in one request')
    .refine(
      (entries) => new Set(entries.map((e) => e.resourceId)).size === entries.length,
      'Each resource can appear only once',
    ),
});
