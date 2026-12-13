import { createContext, useContext, useState } from 'react';
import api from '../api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);

    const loadUser = async () => {
        try {
            const res = await api.get('/auth/user/');
            setUser(res.data);
        } catch (err) {
            console.error("Failed to load user", err);
            setUser(null);
        }
    };

    return (
        <AuthContext.Provider value={{ user, setUser, loadUser }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
