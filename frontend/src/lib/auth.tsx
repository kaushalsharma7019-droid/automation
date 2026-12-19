import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from './api';
import { useI18n, Lang } from './i18n';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  preferred_language: string;
  font_scale: 'normal' | 'large' | 'xl';
  high_contrast: boolean;
  role: string;
  created_at: string;
}

interface AuthResponse {
  access_token: string;
  token_type: string;
  auth_mode: string;
  user: AuthUser;
}

interface AuthCtx {
  user: AuthUser | null;
  loading: boolean;
  authMode: string;
  login: (email: string, password: string) => Promise<void>;
  signup: (fullName: string, email: string, password: string, language: Lang) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  applyUserPrefs: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState('local_dev');
  const { setLang } = useI18n();

  const applyUserPrefs = useCallback(
    (u: AuthUser) => {
      document.documentElement.setAttribute('data-font-scale', u.font_scale || 'normal');
      document.documentElement.setAttribute('data-high-contrast', u.high_contrast ? 'true' : 'false');
      if (u.preferred_language === 'hi' || u.preferred_language === 'en') {
        setLang(u.preferred_language);
      }
    },
    [setLang],
  );

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<AuthUser>('/api/auth/me');
      setUser(me);
      applyUserPrefs(me);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [applyUserPrefs]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.access_token);
    setAuthMode(res.auth_mode);
    setUser(res.user);
    applyUserPrefs(res.user);
  };

  const signup = async (fullName: string, email: string, password: string, language: Lang) => {
    const res = await apiRequest<AuthResponse>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ full_name: fullName, email, password, preferred_language: language }),
    });
    setStoredToken(res.access_token);
    setAuthMode(res.auth_mode);
    setUser(res.user);
    applyUserPrefs(res.user);
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, authMode, login, signup, logout, refreshUser, applyUserPrefs }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
