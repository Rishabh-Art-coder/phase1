import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../services/api.js';
import { InlineMessage } from '../components/common/InlineMessage.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';

export function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');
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

  return (
    <>
      <PageHeader eyebrow="YOUR UPDATES" title="Notifications" description="Appointment and account updates for your signed-in account." />
      <InlineMessage>{error}</InlineMessage>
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
