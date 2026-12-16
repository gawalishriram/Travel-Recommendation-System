import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { registerUnauthorizedHandler } from '../services/api';
import { authService } from '../services/authService';

const USER_KEY = 'travelai_user_session';
const CONTRIBUTOR_KEY = 'travelai_contributor_session';
const ADMIN_KEY = 'travelai_admin_session';

const AuthContext = createContext(null);

function decodeJwtPayload(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder('utf-8').decode(bytes);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function isTokenValid(token) {
  if (!token) return false;
  const payload = decodeJwtPayload(token);
  if (!payload) return false;
  if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
    return false;
  }
  return true;
}

function normalizeRole(role) {
  return String(role || '').trim().toUpperCase();
}

function readStoredSession(key, expectedRoles) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token || !isTokenValid(parsed.token)) {
      localStorage.removeItem(key);
      return null;
    }
    const payload = decodeJwtPayload(parsed.token);
    const tokenRole = normalizeRole(parsed.role || payload?.role);
    if (expectedRoles.length > 0 && !expectedRoles.includes(tokenRole)) {
      localStorage.removeItem(key);
      return null;
    }
    return {
      ...parsed,
      role: tokenRole || parsed.role,
      userId: parsed.userId ?? payload?.userId ?? null,
      email: parsed.email || payload?.sub || '',
    };
  } catch {
    localStorage.removeItem(key);
    return null;
  }
}

function writeStoredSession(key, session) {
  try {
    if (!session) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(session));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredSession(USER_KEY, ['ROLE_USER', 'USER']));
  const [contributor, setContributor] = useState(() =>
    readStoredSession(CONTRIBUTOR_KEY, ['ROLE_CONTRIBUTOR', 'CONTRIBUTOR'])
  );
  const [admin, setAdmin] = useState(() => readStoredSession(ADMIN_KEY, ['ROLE_ADMIN', 'ADMIN']));

  const logoutUser = useCallback(() => {
    setUser(null);
    writeStoredSession(USER_KEY, null);
  }, []);

  const logoutContributor = useCallback(() => {
    setContributor(null);
    writeStoredSession(CONTRIBUTOR_KEY, null);
  }, []);

  const logoutAdmin = useCallback(() => {
    setAdmin(null);
    writeStoredSession(ADMIN_KEY, null);
  }, []);

  const loginUserSession = useCallback((data, fallbackEmail = '') => {
    const payload = decodeJwtPayload(data?.token);
    const next = {
      userId: data?.userId ?? payload?.userId ?? null,
      name: data?.name || 'Traveler',
      email: data?.email || fallbackEmail || payload?.sub || '',
      role: normalizeRole(data?.role || payload?.role || 'ROLE_USER'),
      token: data?.token,
      profileImageUrl: data?.profileImageUrl || '',
      authProvider: data?.authProvider || 'LOCAL',
    };
    setUser(next);
    writeStoredSession(USER_KEY, next);
    setContributor(null);
    writeStoredSession(CONTRIBUTOR_KEY, null);
    setAdmin(null);
    writeStoredSession(ADMIN_KEY, null);
    return next;
  }, []);

  const loginContributorSession = useCallback((data, fallbackEmail = '') => {
    const payload = decodeJwtPayload(data?.token);
    const next = {
      userId: data?.userId ?? payload?.userId ?? null,
      name: data?.name || 'Contributor',
      email: data?.email || fallbackEmail || payload?.sub || '',
      role: normalizeRole(data?.role || payload?.role || 'ROLE_CONTRIBUTOR'),
      token: data?.token,
      profileImageUrl: data?.profileImageUrl || '',
      authProvider: data?.authProvider || 'LOCAL',
    };
    setContributor(next);
    writeStoredSession(CONTRIBUTOR_KEY, next);
    setUser(null);
    writeStoredSession(USER_KEY, null);
    setAdmin(null);
    writeStoredSession(ADMIN_KEY, null);
    return next;
  }, []);

  const loginAdminSession = useCallback((data, fallbackEmail = '') => {
    const payload = decodeJwtPayload(data?.token);
    const next = {
      userId: data?.userId ?? payload?.userId ?? null,
      email: data?.email || fallbackEmail || payload?.sub || 'admin@travelai.com',
      role: normalizeRole(data?.role || payload?.role || 'ROLE_ADMIN'),
      token: data?.token,
    };
    setAdmin(next);
    writeStoredSession(ADMIN_KEY, next);
    setUser(null);
    writeStoredSession(USER_KEY, null);
    setContributor(null);
    writeStoredSession(CONTRIBUTOR_KEY, null);
    return next;
  }, []);

  const updateUserSession = useCallback((patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...patch };
      writeStoredSession(USER_KEY, updated);
      return updated;
    });
  }, []);

  const updateContributorSession = useCallback((patch) => {
    setContributor((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...patch };
      writeStoredSession(CONTRIBUTOR_KEY, updated);
      return updated;
    });
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      if (user?.token) logoutUser();
      if (contributor?.token) logoutContributor();
      if (admin?.token) logoutAdmin();
    });
    return () => registerUnauthorizedHandler(null);
  }, [user?.token, contributor?.token, admin?.token, logoutUser, logoutContributor, logoutAdmin]);

  useEffect(() => {
    let active = true;
    const activeToken = admin?.token || contributor?.token || user?.token;
    if (!activeToken) return undefined;

    authService
      .getCurrentSession(activeToken)
      .then((me) => {
        if (!active || !me) return;
        const role = normalizeRole(me.role);
        if (role === 'ROLE_USER' && user?.token === activeToken) {
          updateUserSession({
            userId: me.userId ?? user.userId,
            name: me.name || user.name,
            email: me.email || user.email,
            profileImageUrl: me.profileImageUrl ?? user.profileImageUrl,
            authProvider: me.authProvider || user.authProvider,
          });
        } else if (role === 'ROLE_CONTRIBUTOR' && contributor?.token === activeToken) {
          updateContributorSession({
            userId: me.userId ?? contributor.userId,
            name: me.name || contributor.name,
            email: me.email || contributor.email,
            profileImageUrl: me.profileImageUrl ?? contributor.profileImageUrl,
            authProvider: me.authProvider || contributor.authProvider,
          });
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 401 || err?.status === 403) {
          if (user?.token === activeToken) logoutUser();
          if (contributor?.token === activeToken) logoutContributor();
          if (admin?.token === activeToken) logoutAdmin();
        }
      });

    return () => {
      active = false;
    };
  }, [
    user?.token,
    contributor?.token,
    admin?.token,
    updateUserSession,
    updateContributorSession,
    logoutUser,
    logoutContributor,
    logoutAdmin,
  ]);

  const isUserAuthenticated = Boolean(user?.token && isTokenValid(user.token));
  const isContributorAuthenticated = Boolean(contributor?.token && isTokenValid(contributor.token));
  const isAdminAuthenticated = Boolean(admin?.token && isTokenValid(admin.token));

  return (
    <AuthContext.Provider
      value={{
        user: isUserAuthenticated ? user : null,
        contributor: isContributorAuthenticated ? contributor : null,
        admin: isAdminAuthenticated ? admin : null,
        isUserAuthenticated,
        isContributorAuthenticated,
        isAdminAuthenticated,
        loginUserSession,
        loginContributorSession,
        loginAdminSession,
        updateUserSession,
        updateContributorSession,
        logoutUser,
        logoutContributor,
        logoutAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
