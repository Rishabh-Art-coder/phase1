import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './features/auth/AuthProvider.jsx';
import { AppLayout } from './components/layout/AppLayout.jsx';

const AuthPage = lazy(() => import('./pages/auth/AuthPage.jsx').then((module) => ({ default: module.AuthPage })));
const LandingPage = lazy(() => import('./pages/public/LandingPage.jsx').then((module) => ({ default: module.LandingPage })));
const PatientDashboard = lazy(() => import('./features/patient/PatientDashboard.jsx').then((module) => ({ default: module.PatientDashboard })));
const DoctorDashboard = lazy(() => import('./features/doctor/DoctorDashboard.jsx').then((module) => ({ default: module.DoctorDashboard })));
const AdminDashboard = lazy(() => import('./features/admin/AdminDashboard.jsx').then((module) => ({ default: module.AdminDashboard })));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage.jsx').then((module) => ({ default: module.NotificationsPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx').then((module) => ({ default: module.ProfilePage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx').then((module) => ({ default: module.SettingsPage })));

function SessionGate() {
  const { user, loading } = useAuth();
  if (loading) return <div className="page-message">GlucoCare session check ho raha hai…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <AppLayout><Outlet /></AppLayout>;
}

function RoleHome() {
  const { section = 'overview' } = useParams();
  const { user } = useAuth();
  if (user.role === 'patient') return <PatientDashboard section={section} />;
  if (user.role === 'doctor') return <DoctorDashboard section={section} />;
  if (user.role === 'admin') return <AdminDashboard section={section} />;
  return <div className="page-message">This account has no supported role.</div>;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to="/app" replace /> : <LandingPage />} />
      <Route path="/login" element={user ? <Navigate to="/app" replace /> : <AuthPage mode="login" />} />
      <Route path="/register" element={user ? <Navigate to="/app" replace /> : <AuthPage mode="register" />} />
      <Route path="/app" element={<SessionGate />}>
        <Route index element={<RoleHome />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path=":section" element={<RoleHome />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<div className="page-message">Loading GlucoCare…</div>}>
          <AppRoutes />
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
