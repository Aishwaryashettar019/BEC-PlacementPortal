import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);

// Canonical Role Normalization (STUDENT, PLACEMENT_OFFICER, SUPER_ADMIN)
export function normalizeRole(role) {
  if (!role) return 'STUDENT';
  const r = String(role).toUpperCase();
  if (r === 'SUPER_ADMIN' || r === 'SUPERADMIN') return 'SUPER_ADMIN';
  if (r === 'PLACEMENT_OFFICER' || r === 'ADMIN' || r === 'TPO') return 'PLACEMENT_OFFICER';
  return 'STUDENT';
}

// Client-Side JWT Payload Decoder (Does not require secret)
export function decodeJwtPayload(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (e) {
    return null;
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('bec_jwt_token');
    if (!token) {
      localStorage.removeItem('bec_user');
      return null;
    }

    const payload = decodeJwtPayload(token);
    // If token is invalid or expired, purge authentication
    if (!payload || (payload.exp && payload.exp * 1000 < Date.now())) {
      localStorage.removeItem('bec_jwt_token');
      localStorage.removeItem('bec_refresh_token');
      localStorage.removeItem('bec_user');
      return null;
    }

    const canonicalRole = normalizeRole(payload.role);
    const saved = localStorage.getItem('bec_user');
    let parsedUser = null;
    if (saved) {
      try { parsedUser = JSON.parse(saved); } catch (e) {}
    }

    return {
      ...(parsedUser || {}),
      id: payload.id || parsedUser?.id,
      usn: payload.usn || parsedUser?.usn || '',
      email: payload.email || parsedUser?.email || '',
      role: canonicalRole, // JWT is the single source of truth for role
      department: payload.department || parsedUser?.department
    };
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      localStorage.setItem('bec_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('bec_user');
      localStorage.removeItem('bec_jwt_token');
      localStorage.removeItem('bec_refresh_token');
    }
  }, [user]);

  const studentLogin = async (identifier, password) => {
    setLoading(true);
    try {
      const res = await api.studentLogin(identifier, password);
      if (res.success && res.user && res.token) {
        localStorage.setItem('bec_jwt_token', res.token);
        if (res.refreshToken) localStorage.setItem('bec_refresh_token', res.refreshToken);

        const payload = decodeJwtPayload(res.token);
        const canonicalRole = normalizeRole(payload?.role || res.user.role || 'STUDENT');

        const authenticatedUser = {
          ...res.user,
          id: payload?.id || res.user.id,
          usn: payload?.usn || res.user.usn,
          email: payload?.email || res.user.email,
          role: canonicalRole
        };

        setUser(authenticatedUser);
        return { success: true, message: res.message, user: authenticatedUser };
      }
      return { success: false, message: res.message || 'Login failed.' };
    } catch (err) {
      return { success: false, message: err.message || 'Invalid USN/Email or Password.' };
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, role, password) => {
    setLoading(true);
    try {
      const res = await api.login(email, role, password);
      if (res.success && res.user && res.token) {
        localStorage.setItem('bec_jwt_token', res.token);
        if (res.refreshToken) localStorage.setItem('bec_refresh_token', res.refreshToken);

        const payload = decodeJwtPayload(res.token);
        const canonicalRole = normalizeRole(payload?.role || res.user.role);

        const authenticatedUser = {
          ...res.user,
          id: payload?.id || res.user.id,
          email: payload?.email || res.user.email,
          role: canonicalRole
        };

        setUser(authenticatedUser);
        return { success: true, message: res.message, user: authenticatedUser };
      }
      return { success: false, message: res.message || 'Authentication failed.' };
    } catch (err) {
      return { success: false, message: err.message || 'Invalid credentials provided.' };
    } finally {
      setLoading(false);
    }
  };

  const register = async (studentData) => {
    setLoading(true);
    try {
      const res = await api.register(studentData);
      if (res.success && res.user && res.token) {
        localStorage.setItem('bec_jwt_token', res.token);
        const payload = decodeJwtPayload(res.token);
        const canonicalRole = normalizeRole(payload?.role || res.user.role || 'STUDENT');
        const authenticatedUser = {
          ...res.user,
          id: payload?.id || res.user.id,
          role: canonicalRole
        };
        setUser(authenticatedUser);
        return { success: true };
      }
      return { success: false, message: res.message };
    } catch (err) {
      return { success: false, message: err.message };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try { await api.logout(); } catch (e) {}
    setUser(null);
    localStorage.removeItem('bec_user');
    localStorage.removeItem('bec_jwt_token');
    localStorage.removeItem('bec_refresh_token');
    try { sessionStorage.clear(); } catch (e) {}
  };

  const updateUserProfile = (updatedFields) => {
    setUser(prev => prev ? ({ ...prev, ...updatedFields }) : null);
  };

  const isStudent = user?.role === 'STUDENT';
  const isOfficer = user?.role === 'PLACEMENT_OFFICER' || user?.role === 'SUPER_ADMIN';

  return (
    <AuthContext.Provider value={{
      user,
      setUser,
      loading,
      studentLogin,
      login,
      register,
      logout,
      updateUserProfile,
      isStudent,
      isOfficer
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
