import { useEffect, useState } from 'react';
import { BadgeCheck, UserRound } from 'lucide-react';
import { api } from '../services/api.js';
import { InlineMessage } from '../components/common/InlineMessage.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { useAuth } from '../features/auth/AuthProvider.jsx';

const roleDetails = {
  patient: {
    title: 'Patient profile',
    description: 'Manage the account details used for your health journey and appointments.',
    access: 'Your health readings and reports belong to your patient account.',
  },
  doctor: {
    title: 'Doctor profile',
    description: 'Keep your account details up to date for your clinical workspace.',
    access: 'Your workspace provides access to patient records shared with you.',
  },
  admin: {
    title: 'Owner profile',
    description: 'Manage the account details used for your administrator workspace.',
    access: 'Administrator access is limited to account management and aggregate activity.',
  },
};

const requestError = (error) => error.response?.data?.message || 'Profile could not be updated. Please try again.';

export function ProfilePage() {
  const { user, replaceUser } = useAuth();
  const [form, setForm] = useState({ name: user.name, email: user.email });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const details = roleDetails[user.role];

  useEffect(() => {
    setForm({ name: user.name, email: user.email });
  }, [user.name, user.email]);

  async function saveProfile(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const { data } = await api.patch('/auth/profile', form);
      replaceUser(data.data.user);
      setSuccess('Your profile has been updated.');
    } catch (request) {
      setError(requestError(request));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader eyebrow="YOUR ACCOUNT" title={details.title} description={details.description} />
      <InlineMessage>{error}</InlineMessage>
      <InlineMessage tone="success">{success}</InlineMessage>
      <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
        <section className="surface-card">
          <div className="mb-6 flex items-center gap-4">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-teal-50 text-teal-700"><UserRound size={26} /></span>
            <div>
              <h2 className="font-semibold text-navy-900">Personal information</h2>
              <p className="mt-1 text-sm text-slate-500">Update your name and sign-in email.</p>
            </div>
          </div>
          <form className="space-y-4" onSubmit={saveProfile}>
            <label className="field-label">Full name
              <input className="field-input" required minLength="2" maxLength="100" autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
            <label className="field-label">Email address
              <input className="field-input" type="email" required maxLength="254" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
            </label>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
              <span className="text-xs text-slate-500">Your role is managed by the system and cannot be changed here.</span>
            </div>
          </form>
        </section>
        <aside className="surface-card h-fit">
          <span className="badge-blue">{user.role === 'admin' ? 'Owner' : user.role}</span>
          <h2 className="mt-4 font-semibold text-navy-900">Account access</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">{details.access}</p>
          <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-sm">
            <BadgeCheck size={18} className="text-green-600" />
            <span className="text-slate-600">Account status</span>
            <span className="ml-auto capitalize font-medium text-green-700">{user.status}</span>
          </div>
        </aside>
      </div>
    </>
  );
}
