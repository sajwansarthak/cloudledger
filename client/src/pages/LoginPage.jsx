import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Alert, Field } from '../components/ui.jsx';
import { useAuth } from '../context/auth.js';
import { validateLogin } from '../lib/validation.js';
import { AuthLayout } from './AuthLayout.jsx';

const DEMO = { email: 'demo@cloudledger.dev', password: 'demo1234' };

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateLogin(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await login({ email: values.email.trim(), password: values.password });
      navigate(location.state?.from ?? '/', { replace: true });
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Log in"
      subtitle="Track cloud spend across every provider and project."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-medium text-brand hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert>{formError}</Alert>}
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
        <Field label="Password" error={errors.password}>
          {(props) => (
            <input
              {...props}
              type="password"
              autoComplete="current-password"
              className="input"
              value={values.password}
              onChange={update('password')}
            />
          )}
        </Field>
        <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <div className="mt-5 rounded-lg bg-page px-3 py-2.5 text-xs text-ink-muted">
        Exploring? The seeded demo account has six months of sample data.{' '}
        <button
          type="button"
          className="cursor-pointer font-medium text-brand hover:underline"
          onClick={() => setValues(DEMO)}
        >
          Use demo account
        </button>
      </div>
    </AuthLayout>
  );
}
