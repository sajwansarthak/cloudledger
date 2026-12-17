import { useState } from 'react';
import { Alert, Field } from '../../components/ui.jsx';
import { validateProject } from '../../lib/validation.js';

/** Create and edit form for a project. `onSubmit` receives API-ready values. */
export function ProjectForm({ initial, submitLabel = 'Save', onSubmit, onCancel }) {
  const [values, setValues] = useState({
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    monthlyBudget: initial ? String(initial.monthlyBudget) : '',
    alertThreshold: String(initial?.alertThreshold ?? 80),
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateProject(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit({
        name: values.name.trim(),
        description: values.description.trim(),
        monthlyBudget: Number(values.monthlyBudget),
        alertThreshold: Number(values.alertThreshold),
      });
    } catch (err) {
      // A duplicate name (409) belongs next to the name field; anything else goes on top.
      if (err.status === 409) {
        setErrors({ name: err.message });
      } else {
        setErrors(err.fieldErrors ?? {});
        setFormError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && <Alert>{formError}</Alert>}
      <Field label="Project name" error={errors.name}>
        {(props) => (
          <input
            {...props}
            className="input"
            value={values.name}
            onChange={update('name')}
            placeholder="e.g. Storefront"
          />
        )}
      </Field>
      <Field label="Description (optional)" error={errors.description}>
        {(props) => (
          <textarea
            {...props}
            rows={2}
            className="input"
            value={values.description}
            onChange={update('description')}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Monthly budget (USD)"
          error={errors.monthlyBudget}
          hint="Use 0 for no budget."
        >
          {(props) => (
            <input
              {...props}
              inputMode="decimal"
              className="input"
              value={values.monthlyBudget}
              onChange={update('monthlyBudget')}
              placeholder="1500"
            />
          )}
        </Field>
        <Field label="Alert at (% of budget)" error={errors.alertThreshold}>
          {(props) => (
            <input
              {...props}
              type="number"
              min={1}
              max={100}
              className="input"
              value={values.alertThreshold}
              onChange={update('alertThreshold')}
            />
          )}
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
