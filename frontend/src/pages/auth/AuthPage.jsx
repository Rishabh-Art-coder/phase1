import { useState } from 'react';
import { Activity, ArrowLeft, LoaderCircle } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthProvider.jsx';

export function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { login, register, sessionError } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', identifier: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (isRegister) await register(form);
      else await login({ identifier: form.identifier, password: form.password });
      navigate('/app', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Request nahi ho saka. Connection check karein.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-slate-50 lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-navy-800 p-12 text-white lg:flex">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold"><Activity className="text-teal-300" /> GlucoCare AI</Link>
        <div className="max-w-lg">
          <p className="eyebrow text-teal-200">YOUR HEALTH, YOUR PACE</p>
          <h1 className="mt-5 text-4xl font-semibold leading-tight">A little more clarity for your everyday care.</h1>
          <p className="mt-5 leading-7 text-slate-300">Your health data is personal. GlucoCare keeps it organized and lets you choose when to share it.</p>
        </div>
        <p className="text-xs text-slate-400">Educational support only—not medical advice or a diagnosis.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm text-slate-600 hover:text-navy-800">
            <ArrowLeft size={16} /> Back to home
          </Link>
          <h2 className="text-3xl font-semibold text-navy-900">{isRegister ? 'Create your account' : 'Welcome back'}</h2>
          <p className="mt-2 text-sm text-slate-600">{isRegister ? 'Patient accounts are created here. Doctors are invited by an administrator.' : 'Sign in to continue to your secure health space.'}</p>
          {(error || sessionError) && <div role="alert" className="alert-error mt-5">{error || sessionError}</div>}
          <form onSubmit={submit} className="mt-7 space-y-4">
            {isRegister && (
              <label className="field-label">Full name
                <input className="field-input" name="name" value={form.name} onChange={update} minLength="2" maxLength="100" autoComplete="name" required />
              </label>
            )}
            <label className="field-label">Email or account ID
              <input className="field-input" name="identifier" value={form.identifier} onChange={update} autoComplete="username" required />
            </label>
            <label className="field-label">Password
              <input className="field-input" type="password" name="password" value={form.password} onChange={update} minLength={isRegister ? 10 : 1} autoComplete={isRegister ? 'new-password' : 'current-password'} required />
              {isRegister && <span className="mt-1 block text-xs font-normal text-slate-500">At least 10 characters.</span>}
            </label>
            <button type="submit" className="btn-primary w-full justify-center py-3" disabled={busy}>
              {busy && <LoaderCircle className="animate-spin" size={17} />}
              {isRegister ? 'Create account' : 'Sign in'}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-slate-600">
            {isRegister ? 'Already have an account?' : 'New to GlucoCare?'}{' '}
            <Link className="font-semibold text-teal-700 hover:text-teal-800" to={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
