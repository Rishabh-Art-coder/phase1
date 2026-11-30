import { useState } from 'react';
import {
  Activity, Bell, CalendarDays, FileText, HeartPulse, LayoutDashboard,
  LogOut, Menu, MessageCircle, Settings2, ShieldCheck, Stethoscope, UserRound, X,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthProvider.jsx';

const linksByRole = {
  patient: [
    { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/app/glucose', label: 'Glucose log', icon: Activity },
    { to: '/app/screening', label: 'Risk screening', icon: HeartPulse },
    { to: '/app/appointments', label: 'Appointments', icon: CalendarDays },
    { to: '/app/reports', label: 'My reports', icon: FileText },
    { to: '/app/assistant', label: 'AI assistant', icon: MessageCircle },
    { to: '/app/guidance', label: 'Healthy habits', icon: ShieldCheck },
  ],
  doctor: [
    { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/app/appointments', label: 'Appointments', icon: CalendarDays },
    { to: '/app/patients', label: 'Shared patient records', icon: Stethoscope },
  ],
  admin: [
    { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/app/users', label: 'User management', icon: Settings2 },
  ],
};

export function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const links = linksByRole[user.role] || [];

  async function signOut() {
    setError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not sign out. Try again.');
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {open && <button aria-label="Close navigation" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-navy-950/30 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-20 items-center justify-between border-b border-slate-100 px-6">
          <Link to="/app" className="flex items-center gap-2 font-bold text-navy-800">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><HeartPulse size={22} /></span>
            GlucoCare <span className="text-teal-600">AI</span>
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <div className="px-5 py-5">
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">{user.role} workspace</p>
          <nav className="mt-3 space-y-1">
            {links.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setOpen(false)}
                className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
              >
                <Icon size={18} /> {label}
              </NavLink>
            ))}
            <NavLink to="/app/profile" onClick={() => setOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
              <UserRound size={18} /> My profile
            </NavLink>
            <NavLink to="/app/settings" onClick={() => setOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
              <Settings2 size={18} /> Settings
            </NavLink>
            <NavLink to="/app/notifications" onClick={() => setOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
              <Bell size={18} /> Notifications
            </NavLink>
          </nav>
        </div>
        <div className="mt-auto border-t border-slate-100 p-5">
          {error && <p role="alert" className="mb-3 text-xs text-red-600">{error}</p>}
          <div className="mb-4 flex items-center gap-3 px-2">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-navy-50 font-semibold text-navy-700">{user.name?.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          <button onClick={signOut} className="nav-link w-full text-slate-600 hover:bg-red-50 hover:text-red-700"><LogOut size={18} /> Sign out</button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-7">
          <button className="grid h-10 w-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
          <div className="flex-1 text-sm text-slate-500">Your health space</div>
          <Link to="/app/notifications" className="grid h-10 w-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100" aria-label="Notifications"><Bell size={19} /></Link>
          <span className="hidden text-sm font-medium text-slate-700 sm:block">{user.role === 'patient' ? 'Patient' : user.role === 'doctor' ? 'Doctor' : 'Administrator'}</span>
        </header>
        <div className="mx-auto max-w-7xl p-4 sm:p-7">{children}</div>
      </main>
    </div>
  );
}
