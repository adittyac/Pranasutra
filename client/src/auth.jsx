import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
const IDLE_MS = 15 * 60 * 1000;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const last = useRef(Date.now());

  const refresh = useCallback(() => api('/auth/me').then(setUser).catch(() => setUser(null)), []);
  useEffect(() => { refresh().finally(() => setReady(true)); }, [refresh]);

  const login = async (email, password, code) => {
    const r = await api('/auth/login', { method: 'POST', body: code ? { email, password, code } : { email, password } });
    if (r?.mfaRequired) return { mfaRequired: true };
    const u = await api('/auth/me'); setUser(u); return u;
  };
  const logout = useCallback(async () => { try { await api('/auth/logout', { method: 'POST' }); } catch { /* already gone */ } setUser(null); }, []);

  // auto-logout after inactivity
  useEffect(() => {
    if (!user) return;
    const bump = () => { last.current = Date.now(); };
    ['pointerdown', 'keydown', 'scroll'].forEach((e) => addEventListener(e, bump, { passive: true }));
    const t = setInterval(() => { if (Date.now() - last.current > IDLE_MS) logout(); }, 30000);
    return () => { clearInterval(t); ['pointerdown', 'keydown', 'scroll'].forEach((e) => removeEventListener(e, bump)); };
  }, [user, logout]);

  return <Ctx.Provider value={{ user, ready, login, logout, refresh }}>{children}</Ctx.Provider>;
}
