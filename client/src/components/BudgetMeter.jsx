import { formatCurrency, formatPercent } from '../lib/format.js';

/**
 * Budget state is never shown by colour alone: each status has an icon and a
 * label, and the meter has an accessible name that states the numbers.
 */
const BUDGET_STATUS = {
  ok: {
    label: 'On track',
    icon: '✓',
    fill: 'bg-accent',
    track: 'bg-accent-tint',
    iconColor: 'text-good-text',
  },
  warning: {
    label: 'Near limit',
    icon: '!',
    fill: 'bg-warning',
    track: 'bg-warning/25',
    iconColor: 'text-warning-text',
  },
  over: {
    label: 'Over budget',
    icon: '▲',
    fill: 'bg-critical',
    track: 'bg-critical/20',
    iconColor: 'text-critical-text',
  },
  no_budget: {
    label: 'No budget',
    icon: '–',
    fill: '',
    track: 'bg-line',
    iconColor: 'text-ink-muted',
  },
};

export function StatusBadge({ status }) {
  const meta = BUDGET_STATUS[status] ?? BUDGET_STATUS.no_budget;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-surface px-2 py-0.5 text-xs font-medium whitespace-nowrap text-ink">
      <span aria-hidden="true" className={`font-bold ${meta.iconColor}`}>
        {meta.icon}
      </span>
      {meta.label}
    </span>
  );
}

export function BudgetMeter({ spent, budget, usedPct, status, compact = false }) {
  const meta = BUDGET_STATUS[status] ?? BUDGET_STATUS.no_budget;

  if (status === 'no_budget' || !budget) {
    return (
      <div className="flex items-center justify-between gap-3 text-sm text-ink-muted">
        <span>{formatCurrency(spent)} spent · no budget set</span>
        <StatusBadge status="no_budget" />
      </div>
    );
  }

  const width = Math.min(usedPct ?? 0, 100);
  const label = `${formatCurrency(spent)} of ${formatCurrency(budget)} budget used (${formatPercent(usedPct)}): ${meta.label}`;

  return (
    <div>
      {!compact && (
        <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
          <span>
            <span className="font-medium">{formatCurrency(spent)}</span>
            <span className="text-ink-muted"> of {formatCurrency(budget)}</span>
          </span>
          <StatusBadge status={status} />
        </div>
      )}
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(width)}
        className={`h-2 w-full overflow-hidden rounded-full ${meta.track}`}
      >
        <div className={`h-full rounded-full ${meta.fill}`} style={{ width: `${width}%` }} />
      </div>
      {!compact && (
        <p className="mt-1 text-xs text-ink-muted">{formatPercent(usedPct)} of monthly budget</p>
      )}
    </div>
  );
}
