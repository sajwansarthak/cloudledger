import { useState } from 'react';
import { Alert, Field } from '../../components/ui.jsx';
import { CATEGORIES, ENVIRONMENTS, PROVIDERS, RESOURCE_STATUSES } from '../../lib/constants.js';
import { validateResource } from '../../lib/validation.js';

function Select({ options, placeholder, ...props }) {
  return (
    <select {...props} className="input">
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function ResourceForm({ initial, submitLabel = 'Save', onSubmit, onCancel }) {
  const [values, setValues] = useState({
    name: initial?.name ?? '',
    provider: initial?.provider ?? '',
    category: initial?.category ?? '',
    service: initial?.service ?? '',
    region: initial?.region ?? '',
    environment: initial?.environment ?? 'production',
    status: initial?.status ?? 'active',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateResource(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit({
        ...values,
        name: values.name.trim(),
        service: values.service.trim(),
        region: values.region.trim(),
      });
    } catch (err) {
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
      <Field label="Resource name" error={errors.name}>
        {(props) => (
          <input
            {...props}
            className="input"
            value={values.name}
            onChange={update('name')}
            placeholder="e.g. orders-db"
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Provider" error={errors.provider}>
          {(props) => (
            <Select
              {...props}
              options={PROVIDERS}
              placeholder="Choose…"
              value={values.provider}
              onChange={update('provider')}
            />
          )}
        </Field>
        <Field label="Category" error={errors.category}>
          {(props) => (
            <Select
              {...props}
              options={CATEGORIES}
              placeholder="Choose…"
              value={values.category}
              onChange={update('category')}
            />
          )}
        </Field>
        <Field label="Service (optional)" error={errors.service}>
          {(props) => (
            <input
              {...props}
              className="input"
              value={values.service}
              onChange={update('service')}
              placeholder="e.g. RDS PostgreSQL"
            />
          )}
        </Field>
        <Field label="Region (optional)" error={errors.region}>
          {(props) => (
            <input
              {...props}
              className="input"
              value={values.region}
              onChange={update('region')}
              placeholder="e.g. us-east-1"
            />
          )}
        </Field>
        <Field label="Environment" error={errors.environment}>
          {(props) => (
            <Select
              {...props}
              options={ENVIRONMENTS}
              value={values.environment}
              onChange={update('environment')}
            />
          )}
        </Field>
        <Field label="Status" error={errors.status}>
          {(props) => (
            <Select
              {...props}
              options={RESOURCE_STATUSES}
              value={values.status}
              onChange={update('status')}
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
