
















































import { createContext, useState, useEffect, useMemo } from "react";

export const AuthContext = createContext();

const AuthContextProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const login = (userData, token) => {
        setLoading(true);
        localStorage.setItem("user", JSON.stringify(userData));
        localStorage.setItem("token", token);
        setUser(userData);
        setLoading(false);
    };

    const logout = () => {
        setLoading(true);
        localStorage.removeItem("user");
        localStorage.removeItem("token");
        setUser(null);
        setLoading(false);
    };

    useEffect(() => {
        setLoading(true);
        const token = localStorage.getItem("token");
        const storedUser = localStorage.getItem("user");
        console.log(token, storedUser);
        if (token && storedUser) {
            setUser(JSON.parse(storedUser));
        } else {
            
            setUser(null);
        }
        setLoading(false);
    }, []);

    
    
    
    const memoizedValue = useMemo(() => ({
        user,
        loading,
        login,
        logout,
        isAuthenticated: user !== null
    }), [user, loading]);

    return (
        <AuthContext.Provider value={memoizedValue}>
            {children}
        </AuthContext.Provider>
    );
};

export default AuthContextProvider;