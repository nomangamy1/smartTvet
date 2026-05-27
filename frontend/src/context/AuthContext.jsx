import { createContext, useContext, useState } from 'react';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);

    // Added loadUser function to prevent "loadUser is not a function" errors
    const loadUser = () => {
        console.log("User loading...");
        // Add your logic to fetch user profile from API here
    };

    return (
        <AuthContext.Provider value={{ user, setUser, loadUser }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
