import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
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
        } catch {
            setUser(null);
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadUser();
    }, [loadUser]);

    const login = async (email, password) => {
        const res = await api.post('/auth/login/', { email, password });
        const { access, refresh, ...userData } = res.data;
        localStorage.setItem('access_token', access);
        localStorage.setItem('refresh_token', refresh);
        // Load full user profile after login
        const profile = await api.get('/auth/me/');
        setUser(profile.data);
        return profile.data;
    };

    const logout = async () => {
        try {
            const refresh = localStorage.getItem('refresh_token');
            if (refresh) await api.post('/auth/logout/', { refresh });
        } catch {
            // ignore errors during logout
        } finally {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            setUser(null);
        }
    };

    const register = async (admissionNumber, email, password) => {
        const res = await api.post('/auth/register/', {
            admission_number: admissionNumber,
            email,
            password,
        });
        return res.data;
    };

    return (
        <AuthContext.Provider value={{ user, setUser, loading, login, logout, register, loadUser }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
