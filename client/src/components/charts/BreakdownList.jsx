import { formatCurrency } from '../../lib/format.js';

/**
 * Ranked horizontal bars ("bar list"). The categories have no natural order, so
 * every bar uses the same colour; the row label carries identity and the value
 * sits at the end of the row. The share of the total is in the row's tooltip
 * and accessible name.
 */
export function BreakdownList({ items, labelFor, emptyText = 'No spend recorded this month.' }) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-ink-muted">{emptyText}</p>;
  }

  const max = Math.max(...items.map((item) => item.spent));
  const total = items.reduce((sum, item) => sum + item.spent, 0);

  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const share = total > 0 ? Math.round((item.spent / total) * 1000) / 10 : 0;
        const label = labelFor(item.key);
        return (
          <li
            key={item.key}
            title={`${label}: ${formatCurrency(item.spent)} (${share}% of total)`}
            aria-label={`${label}: ${formatCurrency(item.spent)}, ${share}% of total`}
          >
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span>{label}</span>
              <span className="font-medium tabular-nums">{formatCurrency(item.spent)}</span>
            </div>
            <div className="h-2 w-full">
              <div
                className="h-full rounded-r bg-accent"
                style={{ width: `${max > 0 ? Math.max((item.spent / max) * 100, 1) : 0}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
