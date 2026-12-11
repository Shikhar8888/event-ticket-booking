import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button, ErrorAlert, Field, errorMessage, inputClass } from '../components/ui';
import { AuthLayout } from './AuthLayout';

const MIN_PASSWORD = 8;

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Passwords do not match');
      return;
    }
    setBusy(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle={
        <>
          Already have one?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name" htmlFor="reg-name">
          <input id="reg-name" autoComplete="name" className={inputClass} value={form.name} onChange={set('name')} required />
        </Field>
        <Field label="Email" htmlFor="reg-email">
          <input id="reg-email" type="email" autoComplete="email" className={inputClass} value={form.email} onChange={set('email')} required />
        </Field>
        <Field label="Password" htmlFor="reg-password" hint={`At least ${MIN_PASSWORD} characters`}>
          <input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD}
            className={inputClass}
            value={form.password}
            onChange={set('password')}
            required
          />
        </Field>
        <Field label="Confirm password" htmlFor="reg-confirm">
          <input id="reg-confirm" type="password" autoComplete="new-password" className={inputClass} value={form.confirm} onChange={set('confirm')} required />
        </Field>
        {error && <ErrorAlert message={error} />}
        <Button type="submit" disabled={busy} className="w-full py-3">
          {busy ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  );
}
