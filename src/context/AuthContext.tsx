import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  api,
  clearSession,
  getStoredDonor,
  getStoredToken,
  persistSession,
  updateStoredDonor,
  type Donor,
} from '../lib/api';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AuthContextValue {
  donor: Donor | null;
  token: string | null;
  loading: boolean;
  unreadNotifications: number;
  toast: ToastState | null;
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  login: (email: string, password: string, remember?: boolean) => Promise<void>;
  register: (payload: Record<string, unknown>) => Promise<void>;
  logout: () => void;
  refreshDonor: () => Promise<void>;
  setUnreadNotifications: React.Dispatch<React.SetStateAction<number>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [donor, setDonor] = useState<Donor | null>(() => getStoredDonor());
  const [loading, setLoading] = useState<boolean>(Boolean(getStoredToken()));
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4000);
  }, []);

  const refreshDonor = useCallback(async () => {
    if (!getStoredToken()) {
      setLoading(false);
      return;
    }
    try {
      const [me, notifs] = await Promise.all([api.getMe(), api.listNotifications()]);
      setDonor(me);
      updateStoredDonor(me);
      setUnreadNotifications(notifs.filter((n) => !n.is_read).length);
    } catch {
      clearSession();
      setToken(null);
      setDonor(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshDonor();
  }, [refreshDonor]);

  const login = useCallback(async (email: string, password: string, remember = false) => {
    const res = await api.login(email, password);
    persistSession(res.access_token, res.donor, remember);
    setToken(res.access_token);
    setDonor(res.donor);
    try {
      const notifs = await api.listNotifications();
      setUnreadNotifications(notifs.filter((n) => !n.is_read).length);
    } catch {
      // ignore non-blocking count refresh
    }
  }, []);

  const register = useCallback(async (payload: Record<string, unknown>) => {
    const res = await api.register(payload);
    persistSession(res.access_token, res.donor, false);
    setToken(res.access_token);
    setDonor(res.donor);
    try {
      const notifs = await api.listNotifications();
      setUnreadNotifications(notifs.filter((n) => !n.is_read).length);
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setToken(null);
    setDonor(null);
    setUnreadNotifications(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        donor,
        token,
        loading,
        unreadNotifications,
        toast,
        showToast,
        login,
        register,
        logout,
        refreshDonor,
        setUnreadNotifications,
      }}
    >
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-medium shadow-xl border transition-all ${
            toast.tone === 'error'
              ? 'bg-red-950 text-red-50 border-red-800'
              : toast.tone === 'info'
                ? 'bg-[#0b2f23] text-emerald-50 border-emerald-700'
                : 'bg-[#0f3d2e] text-white border-[#1b6b4f]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
