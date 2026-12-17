import { z } from 'zod';
import { CATEGORIES, ENVIRONMENTS, PROVIDERS, RESOURCE_STATUSES } from '../constants.js';
import { nonEmpty } from './common.js';

const oneOf = (values) => z.enum(values, { error: `Must be one of: ${values.join(', ')}` });

const resourceFields = {
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(1, 'Name is required')
    .max(100, 'Name must be at most 100 characters'),
  provider: oneOf(PROVIDERS),
  category: oneOf(CATEGORIES),
  service: z.string().trim().max(60, 'Service must be at most 60 characters').optional(),
  region: z.string().trim().max(40, 'Region must be at most 40 characters').optional(),
  environment: oneOf(ENVIRONMENTS).optional(),
  status: oneOf(RESOURCE_STATUSES).optional(),
};

export const createResourceSchema = z.object(resourceFields);

export const updateResourceSchema = nonEmpty(z.object(resourceFields).partial());
