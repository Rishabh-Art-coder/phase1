import { useEffect, useState } from 'react';
import { Activity, UserPlus, Users, UserRoundCheck } from 'lucide-react';
import { api } from '../../services/api.js';
import { InlineMessage } from '../../components/common/InlineMessage.jsx';
import { MetricCard } from '../../components/common/MetricCard.jsx';
import { PageHeader } from '../../components/common/PageHeader.jsx';

const requestError = (error) => error.response?.data?.message || 'Request nahi ho saka. Connection check karein.';

export function AdminDashboard({ section }) {
  const [summary, setSummary] = useState(null);
  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    api.get('/admin/dashboard').then(({ data }) => setSummary(data.data)).catch((request) => setError(requestError(request)));
  }, [refresh]);

  useEffect(() => {
    const params = filter === 'all' ? {} : { params: { role: filter } };
    api.get('/admin/users', params).then(({ data }) => setUsers(data.data.users)).catch((request) => setError(requestError(request)));
  }, [filter, refresh]);

  async function createDoctor(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api.post('/admin/doctors', form);
      setForm({ name: '', email: '', password: '' });
      setSuccess('Doctor account created. Send the temporary password through a secure channel.');
      setRefresh((value) => value + 1);
    } catch (request) {
      setError(requestError(request));
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(user, status) {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api.patch(`/admin/users/${user.id}/status`, { status });
      setSuccess(`Account ${status === 'active' ? 'enabled' : 'disabled'}.`);
      setRefresh((value) => value + 1);
    } catch (request) {
      setError(requestError(request));
    } finally {
      setBusy(false);
    }
  }

  const usersView = section === 'users';
  return (
    <>
      <PageHeader eyebrow="ADMINISTRATION" title={usersView ? 'User management' : 'System overview'} description="Manage accounts and review aggregate service activity. Patient health details are not shown on this page." />
      <InlineMessage>{error}</InlineMessage>
      <InlineMessage tone="success">{success}</InlineMessage>
      {!usersView && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard label="Total accounts" value={summary?.users ?? '—'} caption="All roles" icon={Users} />
        <MetricCard label="Active patients" value={summary?.patients ?? '—'} caption="Patient accounts" icon={UserRoundCheck} />
        <MetricCard label="Active doctors" value={summary?.doctors ?? '—'} caption="Doctor accounts" icon={UserPlus} />
        <MetricCard label="Appointment requests" value={summary?.pendingAppointments ?? '—'} caption="Awaiting doctor response" />
        <MetricCard label="Screenings" value={summary?.screenings ?? '—'} caption="Aggregate count only" />
        <MetricCard label="Glucose readings" value={summary?.glucoseReadings ?? '—'} caption="Aggregate count only" icon={Activity} />
      </div>}
      {usersView && <div className="grid gap-5 xl:grid-cols-[.75fr_1.25fr]">
        <section className="surface-card">
          <h2 className="mb-4 font-semibold text-navy-900">Create doctor account</h2>
          <form className="space-y-4" onSubmit={createDoctor}>
            <label className="field-label">Full name<input className="field-input" required minLength="2" maxLength="100" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="field-label">Email<input className="field-input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label className="field-label">Temporary password<input className="field-input" type="password" minLength="10" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
            <p className="text-xs leading-5 text-amber-800">Share temporary credentials securely. A password reset workflow is not part of this project build.</p>
            <button className="btn-primary" disabled={busy}><UserPlus size={16} /> Create doctor</button>
          </form>
        </section>
        <section className="surface-card">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold text-navy-900">Accounts</h2><select className="field-input max-w-44" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">All roles</option><option value="patient">Patients</option><option value="doctor">Doctors</option><option value="admin">Admins</option></select></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th /></tr></thead><tbody>
            {users.map((user) => <tr key={user.id}><td className="font-medium">{user.name}</td><td>{user.email}</td><td className="capitalize">{user.role}</td><td><span className={user.status === 'active' ? 'badge-green' : 'badge-red'}>{user.status}</span></td><td>{user.role !== 'admin' && <button className="btn-small btn-small-muted" disabled={busy} onClick={() => setStatus(user, user.status === 'active' ? 'disabled' : 'active')}>{user.status === 'active' ? 'Disable' : 'Enable'}</button>}</td></tr>)}
            {!users.length && <tr><td colSpan="5" className="py-8 text-center text-slate-500">No accounts found.</td></tr>}
          </tbody></table></div>
        </section>
      </div>}
    </>
  );
}
