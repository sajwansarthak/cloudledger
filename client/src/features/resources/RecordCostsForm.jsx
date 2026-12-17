import { useMemo, useState } from 'react';
import { Alert } from '../../components/ui.jsx';
import { CATEGORIES, labelFor, PROVIDERS } from '../../lib/constants.js';
import { formatCurrency, formatMonth } from '../../lib/format.js';
import { amountError } from '../../lib/validation.js';

const toInput = (amount) => (amount === null || amount === undefined ? '' : amount.toFixed(2));

/**
 * Enter one month's costs for every resource of a project at once, the way a
 * team would copy figures from a monthly cloud invoice. Only changed rows are
 * sent; an emptied field clears that month's entry.
 */
export function RecordCostsForm({ resources, month, onSubmit, onCancel }) {
  const initial = useMemo(
    () => Object.fromEntries(resources.map((r) => [r.id, toInput(r.cost)])),
    [resources],
  );
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const total = resources.reduce((sum, r) => {
    const value = values[r.id]?.trim();
    return value && !amountError(value) ? sum + Number(value) : sum;
  }, 0);

  const canCopyLastMonth = resources.some((r) => r.previousCost !== null && !values[r.id]?.trim());

  function copyLastMonth() {
    setValues((current) => {
      const next = { ...current };
      for (const r of resources) {
        if (!next[r.id]?.trim() && r.previousCost !== null) next[r.id] = toInput(r.previousCost);
      }
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);

    const found = {};
    for (const r of resources) {
      const message = amountError(values[r.id], { required: false });
      if (message) found[r.id] = message;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const changed = resources.filter((r) => values[r.id].trim() !== initial[r.id]);
    const entries = changed.map((r) => ({
      resourceId: r.id,
      amount: values[r.id].trim() === '' ? null : Number(values[r.id]),
    }));

    setSubmitting(true);
    try {
      await onSubmit(entries);
    } catch (err) {
      // Server errors refer to rows by their position in `entries`, e.g. "entries.2.amount".
      const rowErrors = {};
      for (const [field, message] of Object.entries(err.fieldErrors ?? {})) {
        const index = Number(field.split('.')[1]);
        if (changed[index]) rowErrors[changed[index].id] = message;
      }
      setErrors(rowErrors);
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {formError && (
        <div className="mb-4">
          <Alert>{formError}</Alert>
        </div>
      )}
      <div className="mb-3 flex items-center justify-between gap-3 text-sm text-ink-muted">
        <span>Leave a field empty for no cost this month.</span>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={copyLastMonth}
          disabled={!canCopyLastMonth}
        >
          Copy last month into empty fields
        </button>
      </div>
      <div className="max-h-[55vh] overflow-y-auto rounded-lg border border-line">
        <table className="w-full">
          <thead className="sticky top-0 bg-surface">
            <tr>
              <th className="table-head">Resource</th>
              <th className="table-head text-right">Last month</th>
              <th className="table-head w-44">{formatMonth(month, 'short')}</th>
            </tr>
          </thead>
          <tbody>
            {resources.map((r) => {
              const inputId = `cost-${r.id}`;
              return (
                <tr key={r.id}>
                  <td className="table-cell">
                    <label htmlFor={inputId} className="font-medium">
                      {r.name}
                    </label>
                    <span className="block text-xs text-ink-muted">
                      {labelFor(PROVIDERS, r.provider)} · {labelFor(CATEGORIES, r.category)}
                      {r.status !== 'active' && ` · ${r.status}`}
                    </span>
                  </td>
                  <td className="table-cell text-right text-ink-muted tabular-nums">
                    {r.previousCost === null ? '—' : formatCurrency(r.previousCost)}
                  </td>
                  <td className="table-cell">
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-2 left-3 text-sm text-ink-muted"
                      >
                        $
                      </span>
                      <input
                        id={inputId}
                        inputMode="decimal"
                        className="input pl-6 text-right tabular-nums"
                        value={values[r.id]}
                        onChange={(e) => setValues((v) => ({ ...v, [r.id]: e.target.value }))}
                        aria-invalid={errors[r.id] ? true : undefined}
                        aria-describedby={errors[r.id] ? `${inputId}-error` : undefined}
                        placeholder="0.00"
                      />
                    </div>
                    {errors[r.id] && (
                      <p id={`${inputId}-error`} className="mt-1 text-xs text-critical-text">
                        {errors[r.id]}
                      </p>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          Total: <span className="font-semibold tabular-nums">{formatCurrency(total)}</span>
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save costs'}
          </button>
        </div>
      </div>
    </form>
  );
}
