/** Allowed values shared by the Mongoose models and the request validators. */
export const PROVIDERS = ['aws', 'gcp', 'azure', 'digitalocean', 'other'];
export const CATEGORIES = [
  'compute',
  'storage',
  'database',
  'networking',
  'serverless',
  'analytics',
  'other',
];
export const ENVIRONMENTS = ['production', 'staging', 'development'];
export const RESOURCE_STATUSES = ['active', 'stopped', 'terminated'];

/** Budget alert threshold (percent of budget) used when a project does not set one. */
export const DEFAULT_ALERT_THRESHOLD = 80;

/** Upper bound for any single money value, in dollars. Guards against typos like 1e12. */
export const MAX_AMOUNT = 10_000_000;

/**
 * Cost spike detection: a resource is flagged when this month's cost is at least
 * SPIKE_RATIO times last month's AND grew by at least SPIKE_MIN_CENTS. The absolute
 * floor stops tiny resources ($0.10 -> $0.30) from creating noise.
 */
export const SPIKE_RATIO = 1.5;
export const SPIKE_MIN_CENTS = 10_00;

/** Number of months shown in trend charts. */
export const TREND_MONTHS = 6;
