'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Eye,
  Film,
  Heart,
  Lock,
  Radio,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Tv,
  User,
  X
} from 'lucide-react';
import type {
  RadarActorRole,
  RadarCategory,
  RadarLogEntry,
  RadarPresenceEntry,
  RadarSnapshot
} from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';

const PAGE_SIZE = 30;

const ROLE_META: Record<RadarActorRole, { label: string; cls: string }> = {
  superadmin: { label: '👑 Super', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  admin: { label: '🛡️ Admin', cls: 'bg-purple-100 text-purple-800 border-purple-300' },
  guest: { label: '👤 User', cls: 'bg-pink-100 text-pink-700 border-pink-200' },
  anon: { label: '👻 Guest', cls: 'bg-slate-100 text-slate-600 border-slate-200' }
};

const CAT_META: Record<RadarCategory, { label: string; cls: string }> = {
  STAGE: { label: '📺 Stage', cls: 'bg-rose-100 text-rose-700 border-rose-200' },
  WISH_READ: { label: '💌 อ่านคำอวยพร', cls: 'bg-pink-100 text-pink-700 border-pink-200' },
  MEDIA: { label: '🎬 คลิป/ภาพ', cls: 'bg-sky-100 text-sky-700 border-sky-200' },
  ADMIN: { label: '🛡️ Admin', cls: 'bg-purple-100 text-purple-700 border-purple-200' },
  PAGE: { label: '📄 เปิดหน้า', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
};

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  } catch {
    return iso;
  }
}

function formatAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec} วิที่แล้ว`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} นาทีที่แล้ว`;
  return `${Math.floor(mins / 60)} ชม.ที่แล้ว`;
}

export default function SuperAdminRadarPage() {
  const { adminToken, adminRole, socket } = useApp();
  const isSuperAdmin = adminRole === 'superadmin';

  const [presence, setPresence] = useState<RadarPresenceEntry[]>([]);
  const [logs, setLogs] = useState<RadarLogEntry[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'ADMIN' | 'USER'>('ALL');
  const [catFilter, setCatFilter] = useState<'ALL' | RadarCategory>('ALL');
  const [pageFilter, setPageFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [logPage, setLogPage] = useState(1);

  const loadSnapshot = useCallback(async () => {
    if (!adminToken || !isSuperAdmin) return;
    setLoading(true);
    try {
      const snap = await apiFetch<RadarSnapshot>('/api/superadmin/radar', { adminToken });
      setPresence(snap.presence ?? []);
      setLogs(snap.logs ?? []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [adminToken, isSuperAdmin]);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  useEffect(() => {
    if (!socket || !adminToken || !isSuperAdmin) return;
    const subscribe = () => {
      socket.emit('superadmin:radarSubscribe', { token: adminToken });
    };
    subscribe();
    socket.on('connect', subscribe);

    const onSnapshot = (snap: RadarSnapshot) => {
      setPresence(snap.presence ?? []);
      setLogs(snap.logs ?? []);
    };
    const onPresence = (next: RadarPresenceEntry[]) => {
      setPresence(next ?? []);
    };
    const onLogNew = (entry: RadarLogEntry) => {
      setLogs((prev) => [entry, ...prev.filter((l) => l.id !== entry.id)].slice(0, 600));
    };

    socket.on('radar:snapshot', onSnapshot);
    socket.on('radar:presence', onPresence);
    socket.on('radar:logNew', onLogNew);

    return () => {
      socket.off('connect', subscribe);
      socket.off('radar:snapshot', onSnapshot);
      socket.off('radar:presence', onPresence);
      socket.off('radar:logNew', onLogNew);
    };
  }, [socket, adminToken, isSuperAdmin]);

  async function handleClearLogs() {
    if (!adminToken || !isSuperAdmin) return;
    if (!confirm('ยืนยันล้าง Radar Log ทั้งหมด?')) return;
    await apiFetch('/api/superadmin/radar/logs', { method: 'DELETE', adminToken });
    setLogs([]);
  }

  // Group presence by page for summary pills
  const presenceByPage = useMemo(() => {
    const map = new Map<string, { total: number; admins: number }>();
    for (const p of presence) {
      const cur = map.get(p.page) ?? { total: 0, admins: 0 };
      cur.total += 1;
      if (p.role === 'admin' || p.role === 'superadmin') cur.admins += 1;
      map.set(p.page, cur);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [presence]);

  const filteredPresence = useMemo(() => {
    const q = search.trim().toLowerCase();
    return presence.filter((p) => {
      if (roleFilter === 'ADMIN' && p.role !== 'admin' && p.role !== 'superadmin') return false;
      if (roleFilter === 'USER' && (p.role === 'admin' || p.role === 'superadmin')) return false;
      if (pageFilter && p.page !== pageFilter) return false;
      if (!q) return true;
      return p.actorName.toLowerCase().includes(q) || p.page.toLowerCase().includes(q);
    });
  }, [presence, roleFilter, pageFilter, search]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (roleFilter === 'ADMIN' && l.role !== 'admin' && l.role !== 'superadmin') return false;
      if (roleFilter === 'USER' && (l.role === 'admin' || l.role === 'superadmin')) return false;
      if (catFilter !== 'ALL' && l.category !== catFilter) return false;
      if (pageFilter && l.page !== pageFilter) return false;
      if (!q) return true;
      return (
        l.actorName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        (l.detail ?? '').toLowerCase().includes(q) ||
        l.page.toLowerCase().includes(q)
      );
    });
  }, [logs, roleFilter, catFilter, pageFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(logPage, totalPages);
  const visibleLogs = filteredLogs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (!adminToken || !isSuperAdmin) {
    return (
      <div className="min-h-screen pb-16">
        <Navbar />
        <main className="mx-auto max-w-lg px-4 pt-16">
          <div className="glass-card neon-border rounded-3xl p-8 text-center space-y-3">
            <Lock className="mx-auto h-10 w-10 text-pink-500" />
            <h1 className="text-lg font-bold text-pink-700">จำกัดสิทธิ์เฉพาะ Super Admin</h1>
            <p className="text-xs text-meekor-ink/65">
              หน้านี้ไม่สามารถเข้าถึงได้ด้วยสิทธิ์ทั่วไป
            </p>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl bg-pink-500 px-4 py-2 text-xs font-bold text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> กลับหน้า Admin
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-20">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 pt-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="rounded-xl border border-pink-200 bg-white p-2 text-pink-600 hover:bg-pink-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold text-pink-700 sm:text-2xl">
                <Radio className="h-5 w-5 animate-pulse text-rose-500" />
                Live Radar & Hidden Audit Log
              </h1>
              <p className="text-xs text-meekor-ink/60">
                เฉพาะ Super Admin • ดูแบบสดๆ ว่าใครกำลังเปิดหน้าไหน และประวัติการอ่านคำอวยพร / Stage / คลิป
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadSnapshot}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-3.5 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              รีเฟรช
            </button>
            <button
              type="button"
              onClick={handleClearLogs}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              ล้าง Log
            </button>
          </div>
        </div>

        {/* Section 1: Live Presence */}
        <section className="glass-card neon-border rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-pink-700">
              <Eye className="h-4 w-4 text-emerald-500" />
              ออนไลน์อยู่ตอนนี้ ({presence.length} การเชื่อมต่อ)
            </h2>
            {pageFilter && (
              <button
                type="button"
                onClick={() => {
                  setPageFilter('');
                  setLogPage(1);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-3 py-1 text-[11px] font-bold text-pink-700 hover:bg-pink-200"
              >
                กำลังกรองหน้า: {pageFilter} <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Summary by Page */}
          {presenceByPage.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {presenceByPage.map(([pg, stats]) => (
                <button
                  key={pg}
                  type="button"
                  onClick={() => {
                    setPageFilter((cur) => (cur === pg ? '' : pg));
                    setLogPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                    pageFilter === pg
                      ? 'border-pink-500 bg-pink-500 text-white'
                      : 'border-pink-200 bg-white text-meekor-ink/80 hover:bg-pink-50'
                  }`}
                >
                  <span className="font-mono">{pg}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                      pageFilter === pg ? 'bg-white/25 text-white' : 'bg-pink-100 text-pink-700'
                    }`}
                  >
                    {stats.total}
                  </span>
                  {stats.admins > 0 && (
                    <span
                      className={`rounded-full px-1.5 text-[10px] ${
                        pageFilter === pg ? 'bg-amber-300 text-amber-950' : 'bg-purple-100 text-purple-700'
                      }`}
                    >
                      🛡️ {stats.admins}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Live Online People List */}
          {filteredPresence.length === 0 ? (
            <p className="rounded-2xl border border-pink-100 bg-white/80 p-4 text-center text-xs text-meekor-ink/55">
              ยังไม่มีการเชื่อมต่อที่ตรงเงื่อนไขในตอนนี้
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPresence.map((p) => {
                const rm = ROLE_META[p.role];
                return (
                  <button
                    key={p.socketId}
                    type="button"
                    onClick={() => {
                      setSearch(p.actorName.replace(/ \((Admin|Super)\)$/, ''));
                      setLogPage(1);
                    }}
                    title="คลิกเพื่อกรอง Log เฉพาะคนนี้"
                    className="flex items-center justify-between gap-2 rounded-2xl border border-pink-100 bg-white/95 px-3.5 py-2.5 text-left transition hover:border-pink-300 hover:bg-pink-50/50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500" />
                        <span className="truncate text-xs font-bold text-meekor-ink">
                          {p.actorName}
                        </span>
                        <span className={`shrink-0 rounded-full border px-1.5 py-0.2 text-[9px] font-bold ${rm.cls}`}>
                          {rm.label}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-pink-600">
                        {p.page}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] text-meekor-ink/45">
                      {formatAgo(p.enteredAt)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 2: Filterable Audit Log */}
        <section className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-pink-700">
              📜 บันทึกกิจกรรมเชิงลึก ({filteredLogs.length} / {logs.length} รายการ)
            </h2>

            {/* Search Input */}
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pink-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setLogPage(1);
                }}
                placeholder="ค้นหาชื่อคนดู, Admin, หน้าเว็บ, คำอวยพร..."
                className="w-full rounded-xl border border-pink-200 bg-white py-2 pl-9 pr-8 text-xs text-meekor-ink focus:border-pink-400 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setLogPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-pink-400 hover:text-pink-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Role & Category Filter Bars */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-pink-200 bg-white p-0.5">
              {(
                [
                  ['ALL', 'ทุกบทบาท'],
                  ['ADMIN', '🛡️ เฉพาะ Admin'],
                  ['USER', '👤 เฉพาะ User']
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setRoleFilter(key);
                    setLogPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    roleFilter === key
                      ? 'bg-purple-500 text-white shadow-sm'
                      : 'text-meekor-ink/70 hover:text-purple-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['ALL', 'ทุกหมวด', Eye],
                  ['STAGE', '📺 Stage', Tv],
                  ['WISH_READ', '💌 อ่านคำอวยพร', Heart],
                  ['MEDIA', '🎬 คลิป/ภาพ', Film],
                  ['ADMIN', '🛡️ Admin', Shield],
                  ['PAGE', '📄 เปลี่ยนหน้า', User]
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setCatFilter(key);
                    setLogPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    catFilter === key
                      ? 'bg-pink-500 text-white shadow-sm'
                      : 'border border-pink-200 bg-white text-pink-700 hover:bg-pink-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Logs List */}
          {visibleLogs.length === 0 ? (
            <p className="rounded-2xl border border-pink-100 bg-white/80 p-6 text-center text-xs text-meekor-ink/55">
              ยังไม่มีบันทึกที่ตรงกับเงื่อนไขการกรอง
            </p>
          ) : (
            <div className="space-y-2">
              {visibleLogs.map((l) => {
                const rm = ROLE_META[l.role];
                const cm = CAT_META[l.category];
                return (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-2xl border border-pink-100 bg-white/95 px-4 py-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${cm.cls}`}>
                          {cm.label}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${rm.cls}`}>
                          {rm.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSearch(l.actorName.replace(/ \((Admin|Super)\)$/, ''));
                            setLogPage(1);
                          }}
                          title="คลิกเพื่อดูเฉพาะกิจกรรมของคนนี้"
                          className="text-xs font-extrabold text-meekor-ink hover:text-pink-600 hover:underline"
                        >
                          {l.actorName}
                        </button>
                        <span className="text-xs text-meekor-ink/85">{l.action}</span>
                        <span className="rounded bg-pink-50 px-1.5 py-0.5 font-mono text-[10px] text-pink-600">
                          {l.page}
                        </span>
                      </div>
                      {l.detail && (
                        <p className="pl-1 text-[11px] italic text-meekor-ink/60">
                          “{l.detail}”
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-[10px] text-meekor-ink/45">
                      {formatTime(l.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-pink-100 pt-3 text-xs">
              <span className="text-meekor-ink/60">
                หน้า {safePage} / {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-pink-200 bg-white px-3 py-1 font-bold text-pink-600 disabled:opacity-40"
                >
                  ← ก่อนหน้า
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setLogPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-pink-200 bg-white px-3 py-1 font-bold text-pink-600 disabled:opacity-40"
                >
                  ถัดไป →
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
