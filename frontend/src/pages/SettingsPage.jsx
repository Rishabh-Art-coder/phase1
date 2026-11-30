import { useState } from 'react';
import { KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { InlineMessage } from '../components/common/InlineMessage.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { useAuth } from '../features/auth/AuthProvider.jsx';

const requestError = (error) => error.response?.data?.message || 'Settings could not be updated. Please try again.';

export function SettingsPage() {
  const { user } = useAuth();
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  async function changePassword(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (passwords.newPassword !== passwords.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (passwords.newPassword === passwords.currentPassword) {
      setError('Choose a new password that is different from your current password.');
      return;
    }

    setBusy(true);
    try {
      await api.put('/auth/password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setSuccess('Your password has been changed.');
    } catch (request) {
      setError(requestError(request));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader eyebrow="ACCOUNT PREFERENCES" title="Settings" description="Manage your sign-in security and review how your account is protected." />
      <InlineMessage>{error}</InlineMessage>
      <InlineMessage tone="success">{success}</InlineMessage>
      <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
        <section className="surface-card">
          <div className="mb-6 flex items-center gap-4">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-teal-50 text-teal-700"><KeyRound size={22} /></span>
            <div>
              <h2 className="font-semibold text-navy-900">Change password</h2>
              <p className="mt-1 text-sm text-slate-500">Use your current password to confirm this change.</p>
            </div>
          </div>
          <form className="space-y-4" onSubmit={changePassword}>
            <label className="field-label">Current password
              <input className="field-input" type="password" autoComplete="current-password" required value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} />
            </label>
            <label className="field-label">New password
              <input className="field-input" type="password" autoComplete="new-password" minLength="10" maxLength="128" required value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} />
            </label>
            <label className="field-label">Confirm new password
              <input className="field-input" type="password" autoComplete="new-password" minLength="10" maxLength="128" required value={passwords.confirmPassword} onChange={(event) => setPasswords({ ...passwords, confirmPassword: event.target.value })} />
            </label>
            <p className="text-xs leading-5 text-slate-500">Choose at least 10 characters. Avoid reusing a password from another account.</p>
            <button className="btn-primary" disabled={busy}><LockKeyhole size={16} /> {busy ? 'Updating…' : 'Update password'}</button>
          </form>
        </section>
        <aside className="surface-card h-fit">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><ShieldCheck size={22} /></span>
          <h2 className="mt-4 font-semibold text-navy-900">Account & privacy</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Your workspace permissions follow your assigned role. Keep your contact details current so account updates reach you.</p>
          <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
            <div className="flex justify-between gap-3"><span className="text-slate-500">Signed in as</span><span className="truncate font-medium text-slate-700">{user.email}</span></div>
            <div className="flex justify-between gap-3"><span className="text-slate-500">Workspace role</span><span className="capitalize font-medium text-slate-700">{user.role === 'admin' ? 'Owner' : user.role}</span></div>
          </div>
          <Link className="mt-5 inline-flex text-sm font-semibold text-teal-700 hover:text-teal-800" to="/app/profile">Manage profile details</Link>
        </aside>
      </div>
    </>
  );
}
