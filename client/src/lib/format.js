const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const wholeCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const compactCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  minimumFractionDigits: 0, // currency style defaults to 2, which would print "$20.0K"
  maximumFractionDigits: 1,
});

export const formatCurrency = (amount) => currency.format(amount ?? 0);

/** Axis ticks: in full below $10,000 ($2,000), compact above ($12K). */
export const formatAxisCurrency = (amount, axisMax = amount) =>
  axisMax >= 10_000 ? compactCurrency.format(amount) : wholeCurrency.format(amount);

export const formatPercent = (value) => (value === null || value === undefined ? '—' : `${value}%`);

/** Signed change with a real minus sign: "+12.5%", "−3%", "0%". */
export function formatChange(pct) {
  if (pct === null || pct === undefined) return null;
  const sign = pct > 0 ? '+' : pct < 0 ? '−' : '';
  return `${sign}${Math.abs(pct)}%`;
}

function monthDate(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthNumber - 1, 1));
}

/** "2026-12" -> "December 2026" (or "Dec 2026" with style "short"). */
export function formatMonth(month, style = 'long') {
  return monthDate(month).toLocaleString('en-US', {
    month: style,
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "2026-12" -> "Dec" */
export const formatMonthAbbrev = (month) =>
  monthDate(month).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
