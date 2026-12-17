import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Field } from '../components/ui.jsx';
import { useAuth } from '../context/auth.js';
import { validateRegister } from '../lib/validation.js';
import { AuthLayout } from './AuthLayout.jsx';

export function RegisterPage() {
  const { register } = useAuth();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateRegister(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      // On success the route guard sees the new user and moves on to the dashboard.
      await register({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      });
    } catch (err) {
      setErrors(err.status === 409 ? { email: err.message } : (err.fieldErrors ?? {}));
      if (err.status !== 409) setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start tracking where your cloud budget goes."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert>{formError}</Alert>}
        <Field label="Name" error={errors.name}>
          {(props) => (
            <input
              {...props}
              autoComplete="name"
              className="input"
              value={values.name}
              onChange={update('name')}
            />
          )}
        </Field>
        <Field label="Email" error={errors.email}>
          {(props) => (
            <input
              {...props}
              type="email"
              autoComplete="email"
              className="input"
              value={values.email}
              onChange={update('email')}
            />
          )}
        </Field>
        <Field
          label="Password"
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
        >
          {(props) => (
            <input
              {...props}
              type="password"
              autoComplete="new-password"
              className="input"
              value={values.password}
              onChange={update('password')}
            />
          )}
        </Field>
        <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
