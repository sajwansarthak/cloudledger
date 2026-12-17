import {
  CATEGORIES,
  ENVIRONMENTS,
  labelFor,
  PROVIDERS,
  RESOURCE_STATUSES,
} from '../../lib/constants.js';
import { formatChange, formatCurrency } from '../../lib/format.js';

function Change({ pct }) {
  if (pct === null || pct === undefined) return <span className="text-ink-muted">—</span>;
  const color = pct > 0 ? 'text-critical-text' : pct < 0 ? 'text-good-text' : 'text-ink-muted';
  return (
    <span className={color}>
      <span aria-hidden="true">{pct > 0 ? '↑ ' : pct < 0 ? '↓ ' : ''}</span>
      {formatChange(pct)}
    </span>
  );
}

function ResourceStatus({ status }) {
  // The label carries the meaning; the dot is a quick visual cue (filled = running).
  const dot =
    status === 'active' ? 'bg-good' : status === 'stopped' ? 'bg-axis' : 'border border-ink-muted';
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
      <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
      {labelFor(RESOURCE_STATUSES, status)}
    </span>
  );
}

export function ResourceTable({ resources, monthLabel, onEdit, onDelete, onHistory }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[52rem]">
        <thead>
          <tr>
            <th className="table-head">Resource</th>
            <th className="table-head">Provider</th>
            <th className="table-head">Category</th>
            <th className="table-head">Environment</th>
            <th className="table-head">Status</th>
            <th className="table-head text-right">{monthLabel}</th>
            <th className="table-head text-right">vs last month</th>
            <th className="table-head">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {resources.map((resource) => (
            <tr key={resource.id} className="hover:bg-page">
              <td className="table-cell">
                <span className="font-medium">{resource.name}</span>
                {(resource.service || resource.region) && (
                  <span className="block text-xs text-ink-muted">
                    {[resource.service, resource.region].filter(Boolean).join(' · ')}
                  </span>
                )}
              </td>
              <td className="table-cell">{labelFor(PROVIDERS, resource.provider)}</td>
              <td className="table-cell">{labelFor(CATEGORIES, resource.category)}</td>
              <td className="table-cell">{labelFor(ENVIRONMENTS, resource.environment)}</td>
              <td className="table-cell">
                <ResourceStatus status={resource.status} />
              </td>
              <td className="table-cell text-right tabular-nums">
                {resource.cost === null ? (
                  <span className="text-xs text-ink-muted">Not recorded</span>
                ) : (
                  formatCurrency(resource.cost)
                )}
              </td>
              <td className="table-cell text-right tabular-nums">
                <Change pct={resource.changePct} />
              </td>
              <td className="table-cell">
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    className="btn btn-ghost py-1 text-xs"
                    onClick={() => onHistory(resource)}
                  >
                    History
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost py-1 text-xs"
                    onClick={() => onEdit(resource)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost py-1 text-xs hover:text-critical-text"
                    onClick={() => onDelete(resource)}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
