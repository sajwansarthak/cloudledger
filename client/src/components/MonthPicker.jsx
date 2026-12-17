import { useMonth } from '../context/month.js';
import { formatMonth } from '../lib/format.js';
import { currentMonth, shiftMonth } from '../lib/month.js';

/** Step through billing months. Future months are disabled: there is no spend to show yet. */
export function MonthPicker() {
  const { month, setMonth } = useMonth();
  const latest = currentMonth();
  const isLatest = month >= latest;

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center rounded-lg border border-black/15 bg-surface">
        <button
          type="button"
          className="btn btn-ghost rounded-r-none px-2.5"
          onClick={() => setMonth(shiftMonth(month, -1))}
          aria-label="Previous month"
        >
          ‹
        </button>
        <span className="min-w-36 px-2 text-center text-sm font-medium" aria-live="polite">
          {formatMonth(month)}
        </span>
        <button
          type="button"
          className="btn btn-ghost rounded-l-none px-2.5"
          onClick={() => setMonth(shiftMonth(month, 1))}
          disabled={isLatest}
          aria-label="Next month"
        >
          ›
        </button>
      </div>
      {!isLatest && (
        <button type="button" className="btn btn-ghost text-sm" onClick={() => setMonth(latest)}>
          This month
        </button>
      )}
    </div>
  );
}
