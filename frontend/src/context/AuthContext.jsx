import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const AuthContext = createContext(null);

function isJwtShapeValid(token) {
  return typeof token === 'string' && token.split('.').length === 3;
}

function readInitialUser() {
  const token = localStorage.getItem('token');
  const userId = localStorage.getItem('userId');
  if (!token || !userId || !isJwtShapeValid(token)) {
    return null;
  }
  return {
    token,
    userId,
    name: localStorage.getItem('userName') || 'User',
    email: localStorage.getItem('userEmail') || '',
  };
}

function readInitialAdmin() {
  const token = localStorage.getItem('adminToken');
  if (!token || !isJwtShapeValid(token)) {
    return null;
  }
  return {
    token,
    adminId: localStorage.getItem('adminId') || '',
    email: localStorage.getItem('adminEmail') || 'admin@travelai.com',
    role: localStorage.getItem('adminRole') || 'ADMIN',
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readInitialUser);
  const [admin, setAdmin] = useState(readInitialAdmin);

  const loginUserSession = useCallback((data, fallbackEmail = '') => {
    const nextUser = {
      token: data.token,
      userId: String(data.userId || ''),
      name: data.name || 'User',
      email: data.email || fallbackEmail,
    };
    localStorage.setItem('token', nextUser.token);
    localStorage.setItem('userId', nextUser.userId);
    localStorage.setItem('userName', nextUser.name);
    localStorage.setItem('userEmail', nextUser.email);
    setUser(nextUser);
  }, []);

  const updateUserSession = useCallback((updates) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...updates };
      if (next.name) localStorage.setItem('userName', next.name);
      if (next.email !== undefined) localStorage.setItem('userEmail', next.email);
      return next;
    });
  }, []);

  const loginAdminSession = useCallback((data, fallbackEmail = '') => {
    const nextAdmin = {
      token: data.token,
      adminId: String(data.adminId || ''),
      email: data.email || fallbackEmail,
      role: data.role || 'ADMIN',
    };
    localStorage.setItem('adminToken', nextAdmin.token);
    localStorage.setItem('adminId', nextAdmin.adminId);
    localStorage.setItem('adminEmail', nextAdmin.email);
    localStorage.setItem('adminRole', nextAdmin.role);
    localStorage.setItem('adminLoggedIn', 'true');
    setAdmin(nextAdmin);
  }, []);

  const logoutUser = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    localStorage.removeItem('userName');
    localStorage.removeItem('userEmail');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('userId');
    sessionStorage.removeItem('userName');
    sessionStorage.removeItem('userEmail');
    setUser(null);
  }, []);

  const logoutAdmin = useCallback(() => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminId');
    localStorage.removeItem('adminEmail');
    localStorage.removeItem('adminRole');
    localStorage.removeItem('adminLoggedIn');
    setAdmin(null);
  }, []);

  const logoutAll = useCallback(() => {
    logoutUser();
    logoutAdmin();
    sessionStorage.clear();
  }, [logoutAdmin, logoutUser]);

  const value = useMemo(
    () => ({
      user,
      admin,
      isUserAuthenticated: Boolean(user?.token && user?.userId),
      isAdminAuthenticated: Boolean(admin?.token),
      loginUserSession,
      updateUserSession,
      loginAdminSession,
      logoutUser,
      logoutAdmin,
      logoutAll,
    }),
    [user, admin, loginUserSession, updateUserSession, loginAdminSession, logoutUser, logoutAdmin, logoutAll]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
