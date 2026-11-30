import { useEffect, useState } from 'react';
import { Bell, CheckCheck, Send } from 'lucide-react';
import { api } from '../services/api.js';
import { InlineMessage } from '../components/common/InlineMessage.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { useAuth } from '../features/auth/AuthProvider.jsx';

export function NotificationsPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [broadcast, setBroadcast] = useState({ audience: 'all', title: '', message: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/notifications')
      .then(({ data }) => setNotifications(data.data.notifications))
      .catch((request) => setError(request.response?.data?.message || 'Notifications could not be loaded.'));
  }, []);

  async function markRead(id) {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.patch(`/notifications/${id}/read`);
      setNotifications((items) => items.map((item) => item._id === id ? data.data.notification : item));
    } catch (request) {
      setError(request.response?.data?.message || 'Notification could not be updated.');
    } finally {
      setBusy(false);
    }
  }

  async function sendBroadcast(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await api.post('/notifications/broadcast', broadcast);
      setSuccess(`Notification sent to ${data.data.recipients} active ${broadcast.audience === 'all' ? 'patients and doctors' : broadcast.audience}.`);
      setBroadcast((current) => ({ ...current, title: '', message: '' }));
    } catch (request) {
      setError(request.response?.data?.message || 'Notification could not be sent.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader eyebrow={user.role === 'admin' ? 'OWNER TOOLS' : 'YOUR UPDATES'} title="Notifications" description={user.role === 'admin' ? 'Send an in-app update to active patients, doctors, or both, and review your own notifications.' : 'Appointment and account updates for your signed-in account.'} />
      <InlineMessage>{error}</InlineMessage>
      <InlineMessage tone="success">{success}</InlineMessage>
      {user.role === 'admin' && <section className="surface-card mb-7">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700"><Send size={20} /></span>
          <div>
            <h2 className="font-semibold text-navy-900">Send an announcement</h2>
            <p className="mt-1 text-sm text-slate-500">Recipients will see this in their GlucoCare notification inbox.</p>
          </div>
        </div>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={sendBroadcast}>
          <label className="field-label">Send to
            <select className="field-input" value={broadcast.audience} onChange={(event) => setBroadcast({ ...broadcast, audience: event.target.value })}>
              <option value="all">All active patients and doctors</option>
              <option value="patients">All active patients</option>
              <option value="doctors">All active doctors</option>
            </select>
          </label>
          <label className="field-label">Notification title
            <input className="field-input" required minLength="3" maxLength="120" value={broadcast.title} onChange={(event) => setBroadcast({ ...broadcast, title: event.target.value })} placeholder="e.g. Clinic hours update" />
          </label>
          <label className="field-label md:col-span-2">Message
            <textarea className="field-input min-h-28 resize-y" required minLength="5" maxLength="500" value={broadcast.message} onChange={(event) => setBroadcast({ ...broadcast, message: event.target.value })} placeholder="Write a clear, helpful update…" />
            <span className="mt-1 block text-right text-xs text-slate-400">{broadcast.message.length}/500</span>
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
            <p className="text-xs leading-5 text-amber-800">This sends an in-app notification to every active account in the selected audience.</p>
            <button className="btn-primary" disabled={busy}><Send size={16} /> {busy ? 'Sending…' : 'Send notification'}</button>
          </div>
        </form>
      </section>}
      <h2 className="mb-3 text-lg font-semibold text-navy-900">Your inbox</h2>
      <div className="space-y-3">
        {notifications.length ? notifications.map((item) => (
          <article key={item._id} className={`surface-card flex items-start gap-4 ${item.readAt ? 'opacity-75' : ''}`}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><Bell size={19} /></span>
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold text-navy-900">{item.title}</h2><time className="text-xs text-slate-500">{new Date(item.createdAt).toLocaleString()}</time></div><p className="mt-1 text-sm leading-6 text-slate-600">{item.message}</p></div>
            {!item.readAt && <button className="icon-button" disabled={busy} onClick={() => markRead(item._id)} aria-label="Mark as read"><CheckCheck size={18} /></button>}
          </article>
        )) : <div className="surface-card py-12 text-center text-sm text-slate-500">No notifications to display.</div>}
      </div>
    </>
  );
}
