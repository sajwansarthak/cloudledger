import { formatChange } from '../lib/format.js';

/**
 * Month-over-month change for a cost: going up is bad, going down is good.
 * Direction is shown by the arrow and the sign, not only by colour.
 */
export function CostChange({ pct, comparedTo }) {
  if (pct === null || pct === undefined) {
    return <span className="text-sm text-ink-muted">No data for {comparedTo}</span>;
  }
  const up = pct > 0;
  const color = pct === 0 ? 'text-ink-muted' : up ? 'text-critical-text' : 'text-good-text';
  return (
    <span className={`text-sm font-medium ${color}`}>
      <span aria-hidden="true">{pct === 0 ? '→' : up ? '↑' : '↓'} </span>
      {formatChange(pct)}
      <span className="font-normal text-ink-muted"> vs {comparedTo}</span>
    </span>
  );
}

export function StatTile({ label, value, footer, hero = false }) {
  return (
    <div className="card flex flex-col gap-1 p-5">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className={`font-semibold tracking-tight ${hero ? 'text-5xl' : 'text-2xl'}`}>{value}</p>
      {footer && <div className="mt-1">{footer}</div>}
    </div>
  );
}
