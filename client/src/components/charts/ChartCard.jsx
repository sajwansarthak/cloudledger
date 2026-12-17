import { useState } from 'react';

/**
 * Card wrapper that lets every chart switch to a plain table of the same data,
 * so no value is reachable only by hovering a chart.
 */
export function ChartCard({ title, subtitle, table, children, dimmed = false }) {
  const [view, setView] = useState('chart');

  return (
    <section className="card flex h-full flex-col p-5" aria-label={title}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>}
        </div>
        {table && (
          <div
            className="flex rounded-lg border border-black/10 p-0.5 text-xs"
            role="group"
            aria-label="View"
          >
            {['chart', 'table'].map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
                className={`cursor-pointer rounded-md px-2 py-1 capitalize ${
                  view === option
                    ? 'bg-black/5 font-medium text-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>
      {/* While a new month loads, keep the previous render visible at reduced opacity. */}
      <div className={`flex flex-1 flex-col transition-opacity ${dimmed ? 'opacity-50' : ''}`}>
        {view === 'table' && table ? table : children}
      </div>
    </section>
  );
}
