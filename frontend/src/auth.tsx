import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { storage } from '@/src/utils/storage';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;
export const API_BASE = `${API}/api`;
export const WS_BASE = `${API!.replace(/^http/, 'ws')}/api`;

export type User = {
  id: string;
  email: string;
  full_name: string;
  role: 'client' | 'worker' | 'admin';
  phone?: string;
  language: string;
  avatar?: string | null;
  rating_avg: number;
  rating_count: number;
  worker_profile?: any;
};

type AuthCtx = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({} as any);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const t = await storage.getItem('token');
      const u = await storage.getItem('user');
      if (t && u) {
        setToken(t);
        try { setUser(JSON.parse(u)); } catch {}
      }
      setLoading(false);
    })();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const r = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(err.detail || 'Login failed');
    }
    const d = await r.json();
    setToken(d.access_token);
    setUser(d.user);
    await storage.setItem('token', d.access_token);
    await storage.setItem('user', JSON.stringify(d.user));
  }, []);

  const register = useCallback(async (data: any) => {
    const r = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(err.detail || 'Registration failed');
    }
    const d = await r.json();
    setToken(d.access_token);
    setUser(d.user);
    await storage.setItem('token', d.access_token);
    await storage.setItem('user', JSON.stringify(d.user));
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    const r = await fetch(`${API_BASE}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) {
      const u = await r.json();
      setUser(u);
      await storage.setItem('user', JSON.stringify(u));
    }
  }, [token]);

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    await storage.removeItem('token');
    await storage.removeItem('user');
  }, []);

  return (
    <Ctx.Provider value={{ user, token, loading, login, register, logout, refreshUser }}>
      {children}
    </Ctx.Provider>
  );
};

export const useAuth = () => useContext(Ctx);

export async function api(path: string, opts: RequestInit = {}, token?: string | null) {
  const headers: any = {
    'Content-Type': 'application/json',
    ...(opts.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error(e.detail || `HTTP ${r.status}`);
  }
  return r.json();
}
