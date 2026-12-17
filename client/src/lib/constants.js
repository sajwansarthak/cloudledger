/** Option lists mirror the API's allowed values (server/src/constants.js). */
export const PROVIDERS = [
  { value: 'aws', label: 'AWS' },
  { value: 'gcp', label: 'Google Cloud' },
  { value: 'azure', label: 'Azure' },
  { value: 'digitalocean', label: 'DigitalOcean' },
  { value: 'other', label: 'Other' },
];

export const CATEGORIES = [
  { value: 'compute', label: 'Compute' },
  { value: 'storage', label: 'Storage' },
  { value: 'database', label: 'Database' },
  { value: 'networking', label: 'Networking' },
  { value: 'serverless', label: 'Serverless' },
  { value: 'analytics', label: 'Analytics' },
  { value: 'other', label: 'Other' },
];

export const ENVIRONMENTS = [
  { value: 'production', label: 'Production' },
  { value: 'staging', label: 'Staging' },
  { value: 'development', label: 'Development' },
];

export const RESOURCE_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'stopped', label: 'Stopped' },
  { value: 'terminated', label: 'Terminated' },
];

export const labelFor = (options, value) =>
  options.find((option) => option.value === value)?.label ?? value;

export const MAX_AMOUNT = 10_000_000;
