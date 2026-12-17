/**
 * Months are "YYYY-MM" strings, computed in UTC to match the API: otherwise a user
 * east of UTC could pick "next month" a few hours early and have the save rejected.
 */
export function toMonth(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export const currentMonth = () => toMonth(new Date());

export function shiftMonth(month, delta) {
  const [year, monthNumber] = month.split('-').map(Number);
  return toMonth(new Date(Date.UTC(year, monthNumber - 1 + delta, 1)));
}
