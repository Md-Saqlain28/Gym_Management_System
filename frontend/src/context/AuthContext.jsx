import { createContext, useContext, useState } from 'react';
import { authApi } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  const login = (token, userData, csrfToken = null) => {
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
    if (csrfToken) localStorage.setItem('csrfToken', csrfToken);
    else localStorage.removeItem('csrfToken');
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  };

  const updateUser = (changes) => {
    setUser((current) => {
      const updated = { ...current, ...changes };
      localStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
  };

  const logout = () => {
    const currentUser = user;
    let revoke = Promise.resolve();
    if (currentUser && currentUser.role !== 'member') {
      const csrfToken = localStorage.getItem('csrfToken');
      revoke = authApi.adminLogout({ headers: csrfToken ? { 'X-Ironlog-CSRF': csrfToken } : {} }).catch(() => {});
    }
    localStorage.removeItem('token');
    localStorage.removeItem('csrfToken');
    localStorage.removeItem('user');
    setUser(null);
    return revoke;
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
