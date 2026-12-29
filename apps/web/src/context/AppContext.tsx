'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  DEFAULT_SITE_SETTINGS,
  type GuestProfile,
  type SiteSettings
} from '@meekor/shared';
import { apiFetch, SOCKET_URL } from '@/lib/api';

interface FloatingReaction {
  id: string;
  emoji: string;
  left: number;
}

interface JackpotToast {
  id: string;
  authorName: string;
  source: 'card' | 'gacha';
  title: string;
}

interface AppContextValue {
  guest: GuestProfile | null;
  guestHydrated: boolean;
  adminToken: string | null;
  adminRole: 'admin' | 'superadmin' | null;
  settings: SiteSettings;
  onlineUsers: number;
  socket: Socket | null;
  reactions: FloatingReaction[];
  setGuestName: (displayName: string) => Promise<GuestProfile>;
  logoutGuest: () => void;
  loginAdmin: (passcode: string) => Promise<void>;
  logoutAdmin: () => void;
  sendReaction: (emoji: string) => void;
  refreshSettings: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const GUEST_STORAGE_KEY = 'meekor_guest_profile';
const ADMIN_STORAGE_KEY = 'meekor_admin_token';
const ADMIN_ROLE_STORAGE_KEY = 'meekor_admin_role';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [guest, setGuest] = useState<GuestProfile | null>(null);
  const [guestHydrated, setGuestHydrated] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminRole, setAdminRole] = useState<'admin' | 'superadmin' | null>(null);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [onlineUsers, setOnlineUsers] = useState<number>(1);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [jackpot, setJackpot] = useState<JackpotToast | null>(null);

  useEffect(() => {
    try {
      const savedGuest = localStorage.getItem(GUEST_STORAGE_KEY);
      if (savedGuest) {
        const parsedGuest = JSON.parse(savedGuest) as GuestProfile;
        setGuest(parsedGuest);
        // Verify guest session still exists on server (handles Pre-Live Reset / Guest clear)
        apiFetch<{ guest: GuestProfile }>('/api/guest/me', {
          guestToken: parsedGuest.sessionToken
        })
          .then((res) => {
            if (res?.guest) {
              setGuest(res.guest);
              try {
                localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(res.guest));
              } catch {
                // ignore
              }
            }
          })
          .catch(() => {
            setGuest(null);
            try {
              localStorage.removeItem(GUEST_STORAGE_KEY);
            } catch {
              // ignore
            }
          });
      }
      const savedAdmin = localStorage.getItem(ADMIN_STORAGE_KEY);
      if (savedAdmin) {
        setAdminToken(savedAdmin);
        const savedRole = localStorage.getItem(ADMIN_ROLE_STORAGE_KEY);
        if (savedRole === 'admin' || savedRole === 'superadmin') {
          setAdminRole(savedRole);
        }
        apiFetch<{ authenticated: boolean; role: 'admin' | 'superadmin' }>('/api/admin/me', {
          adminToken: savedAdmin
        })
          .then((res) => {
            setAdminRole(res.role);
            try {
              localStorage.setItem(ADMIN_ROLE_STORAGE_KEY, res.role);
            } catch {
              // ignore
            }
          })
          .catch(() => {
            setAdminToken(null);
            setAdminRole(null);
            try {
              localStorage.removeItem(ADMIN_STORAGE_KEY);
              localStorage.removeItem(ADMIN_ROLE_STORAGE_KEY);
            } catch {
              // ignore
            }
          });
      }
    } catch {
      // ignore storage errors
    } finally {
      setGuestHydrated(true);
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const data = await apiFetch<SiteSettings>('/api/settings');
      setSettings(data);
    } catch {
      // keep defaults
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    const savedGuest = (() => {
      try {
        const raw = localStorage.getItem(GUEST_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as GuestProfile) : null;
      } catch {
        return null;
      }
    })();
    const savedAdmin = (() => {
      try {
        return localStorage.getItem(ADMIN_STORAGE_KEY);
      } catch {
        return null;
      }
    })();

    const s = io(SOCKET_URL ?? '', {
      transports: ['websocket', 'polling'],
      auth: {
        guestToken: savedGuest?.sessionToken,
        adminToken: savedAdmin ?? undefined
      }
    });

    s.on('site:onlineCount', (payload: { count: number }) => {
      setOnlineUsers(payload.count);
    });

    s.on('guests:cleared', () => {
      setGuest(null);
      try {
        localStorage.removeItem(GUEST_STORAGE_KEY);
      } catch {
        // ignore
      }
    });

    s.on('site:settings', (nextSettings: SiteSettings) => {
      setSettings(nextSettings);
    });

    s.on('reaction:burst', (payload: { emoji: string; ts: number }) => {
      const id = `${payload.ts}-${Math.random().toString(36).slice(2, 7)}`;
      const left = 10 + Math.random() * 80;
      setReactions((prev) => [...prev.slice(-18), { id, emoji: payload.emoji, left }]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== id));
      }, 2300);
    });

    s.on(
      'jackpot:announce',
      (payload: { authorName: string; source: 'card' | 'gacha'; title: string; ts: number }) => {
        const id = `${payload.ts}-${Math.random().toString(36).slice(2, 6)}`;
        setJackpot({ id, authorName: payload.authorName, source: payload.source, title: payload.title });
        setTimeout(() => {
          setJackpot((curr) => (curr?.id === id ? null : curr));
        }, 5500);
      }
    );

    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, []);

  const setGuestName = useCallback(
    async (displayName: string) => {
      const profile = await apiFetch<GuestProfile>('/api/guest/session', {
        method: 'POST',
        body: JSON.stringify({
          displayName,
          sessionToken: guest?.sessionToken
        })
      });
      setGuest(profile);
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(profile));
      } catch {
        // ignore
      }
      socket?.emit('guest:identify', profile.sessionToken);
      return profile;
    },
    [guest?.sessionToken, socket]
  );

  const logoutGuest = useCallback(() => {
    setGuest(null);
    try {
      localStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const loginAdmin = useCallback(async (passcode: string) => {
    const res = await apiFetch<{ ok: boolean; token: string; role: 'admin' | 'superadmin' }>(
      '/api/admin/login',
      {
        method: 'POST',
        body: JSON.stringify({ passcode })
      }
    );
    setAdminToken(res.token);
    setAdminRole(res.role);
    try {
      localStorage.setItem(ADMIN_STORAGE_KEY, res.token);
      localStorage.setItem(ADMIN_ROLE_STORAGE_KEY, res.role);
    } catch {
      // ignore
    }
  }, []);

  const logoutAdmin = useCallback(() => {
    setAdminToken(null);
    setAdminRole(null);
    try {
      localStorage.removeItem(ADMIN_STORAGE_KEY);
      localStorage.removeItem(ADMIN_ROLE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const sendReaction = useCallback(
    (emoji: string) => {
      socket?.emit('reaction:send', { emoji });
    },
    [socket]
  );

  return (
    <AppContext.Provider
      value={{
        guest,
        guestHydrated,
        adminToken,
        adminRole,
        settings,
        onlineUsers,
        socket,
        reactions,
        setGuestName,
        logoutGuest,
        loginAdmin,
        logoutAdmin,
        sendReaction,
        refreshSettings
      }}
    >
      {children}
      {/* Global SECRET Jackpot Announcement Banner */}
      {jackpot && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-50 w-[92%] max-w-xl -translate-x-1/2">
          <div className="animate-card-reveal flex items-center justify-center gap-2 rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-100 via-yellow-50 to-pink-100 px-5 py-3 text-center shadow-neon-pink">
            <span className="text-xl">👑</span>
            <p className="text-xs font-extrabold text-amber-900 sm:text-sm">
              แจ็คพอตแตก!! <span className="text-pink-600">{jackpot.authorName}</span> เพิ่งสุ่มได้{' '}
              <span className="text-purple-700">{jackpot.title}</span>!! 🎉
            </p>
          </div>
        </div>
      )}

      {/* Floating live reactions overlay */}
      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        {reactions.map((r) => (
          <span
            key={r.id}
            style={{ left: `${r.left}%`, bottom: '24px' }}
            className="animate-float-up absolute text-3xl select-none drop-shadow"
          >
            {r.emoji}
          </span>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
