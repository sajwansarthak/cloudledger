/**
 * Billing months are stored as "YYYY-MM" strings. That format sorts correctly as
 * plain text, so range queries like { month: { $gte: '2026-07', $lte: '2026-12' } }
 * work without date math or timezone issues.
 */
export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export const isValidMonth = (value) => MONTH_PATTERN.test(value);

export function toMonth(date = new Date()) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export const currentMonth = () => toMonth(new Date());

export function shiftMonth(month, delta) {
  const [year, monthNumber] = month.split('-').map(Number);
  return toMonth(new Date(Date.UTC(year, monthNumber - 1 + delta, 1)));
}

/** The `count` months ending at `endMonth`, oldest first. */
export function monthRange(endMonth, count) {
  return Array.from({ length: count }, (_, i) => shiftMonth(endMonth, i - (count - 1)));
}
