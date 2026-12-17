import { Link } from 'react-router';

const SEVERITY = {
  critical: { label: 'Critical', icon: '▲', color: 'text-critical-text', ring: 'bg-critical/10' },
  warning: { label: 'Warning', icon: '!', color: 'text-warning-text', ring: 'bg-warning/20' },
  info: { label: 'Info', icon: 'i', color: 'text-brand', ring: 'bg-accent-tint/60' },
};

/** Cost insights computed by the API: budget alerts, idle spend and cost spikes. */
export function InsightsList({ insights }) {
  return (
    <section className="card flex flex-col p-5" aria-labelledby="insights-title">
      <h2 id="insights-title" className="font-semibold">
        Needs attention
      </h2>
      <p className="mt-0.5 text-sm text-ink-muted">Budget alerts, idle spend and cost spikes</p>

      {insights.length === 0 ? (
        <p className="mt-6 text-sm text-ink-muted">Nothing needs attention this month.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {insights.map((insight, index) => {
            const meta = SEVERITY[insight.severity];
            return (
              <li
                key={`${insight.type}-${insight.resourceId ?? insight.projectId}-${index}`}
                className="flex gap-3"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${meta.ring} ${meta.color}`}
                >
                  {meta.icon}
                </span>
                <div className="min-w-0 text-sm">
                  <p className="font-medium">
                    <span className="sr-only">{meta.label}: </span>
                    {insight.title}
                  </p>
                  <p className="text-ink-muted">{insight.message}</p>
                  <Link
                    to={`/projects/${insight.projectId}`}
                    className="text-xs font-medium text-brand hover:underline"
                  >
                    View project
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
