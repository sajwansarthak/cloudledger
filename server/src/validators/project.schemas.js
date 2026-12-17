import { z } from 'zod';
import { money, nonEmpty } from './common.js';

const projectFields = {
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(1, 'Name is required')
    .max(80, 'Name must be at most 80 characters'),
  description: z.string().trim().max(500, 'Description must be at most 500 characters').optional(),
  // 0 means "no budget".
  monthlyBudget: money,
  alertThreshold: z
    .number({ error: 'Must be a number' })
    .int('Must be a whole number')
    .min(1, 'Must be between 1 and 100')
    .max(100, 'Must be between 1 and 100')
    .optional(),
};

// z.object strips unknown keys, so a client cannot set fields like `owner`.
export const createProjectSchema = z.object(projectFields);

export const updateProjectSchema = nonEmpty(z.object(projectFields).partial());
