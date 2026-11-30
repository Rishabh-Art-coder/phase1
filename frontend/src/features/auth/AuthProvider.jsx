import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api.js';

const AuthContext = createContext(null);

function messageFrom(error) {
  return error.response?.data?.message || 'Request nahi ho saka. Connection check karke dobara try karein.';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    api.get('/auth/me')
      .then(({ data }) => setUser(data.data.user))
      .catch((error) => {
        if (error.response?.status !== 401) setSessionError(messageFrom(error));
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(credentials) {
    const { data } = await api.post('/auth/login', credentials);
    setUser(data.data.user);
    setSessionError('');
  }

  async function register(details) {
    const { data } = await api.post('/auth/register', details);
    setUser(data.data.user);
    setSessionError('');
  }

  async function logout() {
    await api.post('/auth/logout');
    setUser(null);
  }

  const replaceUser = useCallback((updatedUser) => setUser(updatedUser), []);

  const value = useMemo(() => ({
    user, loading, sessionError, login, register, logout, replaceUser,
  }), [user, loading, sessionError, replaceUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}

export { messageFrom };
