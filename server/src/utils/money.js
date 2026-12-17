/**
 * Money is stored as integer cents. Floating point cannot represent most decimal
 * fractions exactly (0.1 + 0.2 !== 0.3), so summing dollar floats in an aggregation
 * would slowly drift. Integer sums are exact. Conversion happens only at the API edge.
 */
export const toCents = (amount) => Math.round(amount * 100);

export const fromCents = (cents) => cents / 100;

export function hasAtMostTwoDecimals(value) {
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
}

/** Percentage change from previous to current, or null when there is no baseline. */
export function percentChange(current, previous) {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}
