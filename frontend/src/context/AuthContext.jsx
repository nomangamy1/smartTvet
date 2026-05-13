import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('access_token');
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/auth/me/');
      setUser(res.data);
    } catch (err) {
      // Don’t wipe tokens on a simple 401 while developing.
      // For example, if access token is present but backend denies /auth/me,
      // the caller will handle redirects based on `user`.
      const status = err?.response?.status;
      if (status === 401) {
        setUser(null);
      } else {
        localStorage.clear();
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadUser(); }, [loadUser]);

  const login = async (email, password) => {
    try {
      const res = await api.post('/auth/login/', { email, password });
      localStorage.setItem('access_token',  res.data.access);
      localStorage.setItem('refresh_token', res.data.refresh);

      // If user key exists use it, otherwise fetch from /me/
      let userData = res.data.user;
      if (!userData) {
        const meRes = await api.get('/auth/me/');
        userData = meRes.data;
      }
      setUser(userData);
      return userData;
    } catch (err) {
      // Avoid using stale tokens after a failed login attempt.
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      setUser(null);
      throw err;
    }
  };

  const logout = async () => {
    try {
      const refresh = localStorage.getItem('refresh_token');
      await api.post('/auth/logout/', { refresh });
    } catch {}
    finally {
      localStorage.clear();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, loadUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
