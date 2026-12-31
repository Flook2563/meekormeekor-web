'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Trophy,
  Users,
  Activity,
  Download,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronUp,
  Ban,
  CheckCircle2,
  Trash2
} from 'lucide-react';
import type { ActivityLogEntry, ActivityLogType, GuestProfile, QuizHistoryRun } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';

interface GuestWithPresence extends GuestProfile {
  isOnline?: boolean;
}

interface HistoryPayload {
  stats: {
    totalGuests: number;
    onlineGuestsCount?: number;
    totalQuizRuns: number;
    totalWallMessages: number;
    totalQAResponses: number;
    totalDoodles: number;
    totalGallery: number;
    totalClips: number;
    totalPersonaPlayers?: number;
    totalCoupleWishes?: number;
    totalActivityLogs: number;
  };
  guests: GuestWithPresence[];
  quizHistory: QuizHistoryRun[];
  activityLogs: ActivityLogEntry[];
}

function formatDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const LOG_BADGE: Record<ActivityLogType, { label: string; cls: string }> = {
  GACHA: { label: '🔮 กาชา', cls: 'bg-purple-100 text-purple-700 border-purple-200' },
  CARD_SECRET: { label: '💎 การ์ด SECRET', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  CLIP_SUBMIT: { label: '🎬 ส่งคลิป', cls: 'bg-pink-100 text-pink-700 border-pink-200' },
  PHOTO_SUBMIT: { label: '📸 ส่งภาพ', cls: 'bg-sky-100 text-sky-700 border-sky-200' },
  QUIZ_FINISH: { label: '🏆 จบ Quiz', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  PERSONA: { label: '🎭 สายชาวแชท', cls: 'bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200' },
  COUPLE_WISH: { label: '💕 อวยพรคู่รัก', cls: 'bg-rose-100 text-rose-700 border-rose-200' }
};

const PAGE_SIZE = 30;
const QUIZ_RUNS_PER_PAGE = 10;

function PaginationBar({
  page,
  totalItems,
  pageSize,
  onPageChange
}: {
  page: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (next: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const pages: Array<number | '...'> = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...');
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
      <p className="text-xs font-semibold text-meekor-ink/60">
        แสดง {start.toLocaleString()}–{end.toLocaleString()} จาก {totalItems.toLocaleString()} รายการ
        (หน้า {safePage} / {totalPages})
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="rounded-full border border-pink-200 bg-white px-3 py-1.5 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
        >
          ← ก่อนหน้า
        </button>
        {pages.map((p, idx) =>
          p === '...' ? (
            <span key={`dots-${idx}`} className="px-1 text-xs text-meekor-ink/40">
              ...
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`h-8 min-w-[32px] rounded-full px-2.5 text-xs font-extrabold transition ${
                p === safePage
                  ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-neon-pink'
                  : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
              }`}
            >
              {p}
            </button>
          )
        )}
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="rounded-full border border-pink-200 bg-white px-3 py-1.5 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
        >
          ถัดไป →
        </button>
      </div>
    </div>
  );
}

export default function AdminHistoryPage() {
  const { adminToken } = useApp();
  const [data, setData] = useState<HistoryPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'guests' | 'quiz' | 'logs'>('guests');
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);
  const [quizRunsPage, setQuizRunsPage] = useState(1);
  const [runRankingPage, setRunRankingPage] = useState<Record<string, number>>({});
  const [guestSearch, setGuestSearch] = useState('');
  const [guestOnlineFilter, setGuestOnlineFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [guestsPage, setGuestsPage] = useState(1);
  const [logFilter, setLogFilter] = useState<'ALL' | ActivityLogType>('ALL');
  const [logsPage, setLogsPage] = useState(1);

  const loadHistory = useCallback(async () => {
    if (!adminToken) return;
    setLoading(true);
    try {
      const res = await apiFetch<HistoryPayload>('/api/admin/history', { adminToken });
      setData(res);
      if (res.quizHistory.length > 0) {
        setExpandedRunId((curr) => curr ?? res.quizHistory[0].runId);
      }
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    loadHistory().catch(() => {});
  }, [loadHistory]);

  async function handleToggleBan(guest: GuestProfile) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/guests/${guest.id}/ban`, {
      method: 'POST',
      adminToken,
      body: JSON.stringify({ isBanned: !guest.isBanned })
    });
    await loadHistory();
  }

  async function handleDeleteGuest(guest: GuestProfile) {
    if (!adminToken || !confirm(`ยืนยันลบรายชื่อ "${guest.displayName}" ออกจากระบบ?`)) return;
    await apiFetch(`/api/admin/guests/${guest.id}`, {
      method: 'DELETE',
      adminToken
    });
    await loadHistory();
  }

  const filteredGuests = useMemo(() => {
    if (!data) return [];
    const q = guestSearch.trim().toLowerCase();
    return data.guests.filter((g) => {
      if (guestOnlineFilter === 'online' && !g.isOnline) return false;
      if (guestOnlineFilter === 'offline' && g.isOnline) return false;
      if (q && !g.displayName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, guestSearch, guestOnlineFilter]);

  const filteredLogs = useMemo(() => {
    if (!data) return [];
    if (logFilter === 'ALL') return data.activityLogs;
    return data.activityLogs.filter((l) => l.type === logFilter);
  }, [data, logFilter]);

  const quizHistory = data?.quizHistory ?? [];
  const safeQuizRunsPage = Math.min(
    quizRunsPage,
    Math.max(1, Math.ceil(quizHistory.length / QUIZ_RUNS_PER_PAGE))
  );
  const visibleQuizRuns = quizHistory.slice(
    (safeQuizRunsPage - 1) * QUIZ_RUNS_PER_PAGE,
    safeQuizRunsPage * QUIZ_RUNS_PER_PAGE
  );

  const safeGuestsPage = Math.min(
    guestsPage,
    Math.max(1, Math.ceil(filteredGuests.length / PAGE_SIZE))
  );
  const guestsStartIdx = (safeGuestsPage - 1) * PAGE_SIZE;
  const visibleGuests = filteredGuests.slice(guestsStartIdx, guestsStartIdx + PAGE_SIZE);

  const safeLogsPage = Math.min(
    logsPage,
    Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE))
  );
  const visibleLogs = filteredLogs.slice((safeLogsPage - 1) * PAGE_SIZE, safeLogsPage * PAGE_SIZE);

  if (!adminToken) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="p-16 text-center">
          <Link
            href="/admin"
            className="rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-sm font-bold text-white"
          >
            ไปหน้า Admin Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 pt-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="rounded-xl border border-pink-200 bg-white p-2 text-pink-600 hover:bg-pink-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-pink-700">
                📊 ประวัติ & สถิติกิจกรรม (Activity History)
              </h1>
              <p className="text-xs text-meekor-ink/65">
                ดูผลคะแนน Live Quiz แยกทุกรอบ, รายชื่อผู้เล่นทั้งหมด และบันทึกกิจกรรมย้อนหลัง
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadHistory()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-4 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรชข้อมูล
          </button>
        </div>

        {/* Overview Stats */}
        {data && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ['👥 ผู้เล่นทั้งหมด', data.stats.totalGuests],
              ['🏆 รอบ Quiz ที่จบ', data.stats.totalQuizRuns],
              ['💌 ข้อความ Wall', data.stats.totalWallMessages],
              ['💬 คำตอบ Q&A', data.stats.totalQAResponses],
              ['🎨 ภาพวาด', data.stats.totalDoodles],
              ['📸 รูปแกลเลอรี', data.stats.totalGallery],
              ['🎬 คลิป TikTok', data.stats.totalClips],
              ['🎭 ทายสายชาวแชท', data.stats.totalPersonaPlayers ?? 0],
              ['💕 อวยพรคู่รัก', data.stats.totalCoupleWishes ?? 0]
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="glass-card rounded-2xl border border-pink-200/80 p-3.5 text-center"
              >
                <p className="text-[11px] font-semibold text-meekor-ink/65">{label}</p>
                <p className="mt-1 text-2xl font-black text-pink-700">
                  {Number(val).toLocaleString()}
                </p>
              </div>
            ))}
          </section>
        )}

        {/* Tab Switcher */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('guests')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              tab === 'guests'
                ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-neon-pink'
                : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            รายชื่อผู้เข้าร่วมทั้งหมด ({data?.guests.length ?? 0})
          </button>

          <button
            type="button"
            onClick={() => setTab('quiz')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              tab === 'quiz'
                ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-neon-pink'
                : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            ประวัติ Live Quiz แยกตามรอบ ({data?.quizHistory.length ?? 0})
          </button>

          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              tab === 'logs'
                ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-neon-pink'
                : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            บันทึกกิจกรรมล่าสุด ({data?.activityLogs.length ?? 0})
          </button>
        </div>

        {/* TAB 1: Quiz History per Run */}
        {tab === 'quiz' && (
          <section className="space-y-4">
            {!data || quizHistory.length === 0 ? (
              <div className="glass-card rounded-3xl p-12 text-center text-sm text-meekor-ink/60">
                ยังไม่มีประวัติการเล่น Live Quiz ที่จบเกม (เมื่อกด &quot;จบเกม (Podium)&quot; ระบบจะบันทึกผลของแต่ละรอบไว้ที่นี่อัตโนมัติ)
              </div>
            ) : (
              <>
                {visibleQuizRuns.map((run, i) => {
                  const idx = (safeQuizRunsPage - 1) * QUIZ_RUNS_PER_PAGE + i;
                  const isOpen = expandedRunId === run.runId;
                  const currentRankPage = Math.min(
                    runRankingPage[run.runId] ?? 1,
                    Math.max(1, Math.ceil(run.rankings.length / PAGE_SIZE))
                  );
                  const visibleRankings = run.rankings.slice(
                    (currentRankPage - 1) * PAGE_SIZE,
                    currentRankPage * PAGE_SIZE
                  );
                  return (
                    <div
                      key={run.runId}
                      className="glass-card neon-border overflow-hidden rounded-3xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-[11px] font-black text-pink-700">
                              รอบที่ #{quizHistory.length - idx}
                            </span>
                            <h2 className="text-base font-extrabold text-meekor-ink">
                              {run.quizTitle}
                            </h2>
                          </div>
                          <p className="text-xs text-meekor-ink/65">
                            จบเกมเมื่อ {formatDateTime(run.finishedAt)} • ผู้เล่น{' '}
                            <strong className="text-pink-600">{run.playerCount}</strong> คน
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              downloadCsv(
                                `quiz-${run.quizTitle.slice(0, 20)}-${run.finishedAt.slice(0, 10)}.csv`,
                                ['อันดับ', 'ชื่อผู้เล่น', 'คะแนนรวม', 'ตอบถูก (ข้อ)', 'Streak สูงสุด'],
                                run.rankings.map((r) => [
                                  r.rank,
                                  r.displayName,
                                  r.score,
                                  r.correctCount,
                                  r.maxStreak
                                ])
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-pink-200 bg-white px-3 py-1.5 text-xs font-bold text-pink-600 hover:bg-pink-50"
                          >
                            <Download className="h-3.5 w-3.5" /> Export CSV
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedRunId(isOpen ? null : run.runId)}
                            className="inline-flex items-center gap-1 rounded-xl bg-pink-100 px-3 py-1.5 text-xs font-bold text-pink-700 hover:bg-pink-200"
                          >
                            {isOpen ? (
                              <>
                                ซ่อนอันดับ <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                ดูอันดับทั้งหมด <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <>
                          <div className="overflow-x-auto rounded-2xl border border-pink-100 bg-white">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-pink-50/80 text-pink-700">
                                <tr>
                                  <th className="px-4 py-2.5 font-extrabold">อันดับ</th>
                                  <th className="px-4 py-2.5 font-extrabold">ชื่อผู้เล่น</th>
                                  <th className="px-4 py-2.5 font-extrabold text-right">คะแนนรวม</th>
                                  <th className="px-4 py-2.5 font-extrabold text-right">ตอบถูก</th>
                                  <th className="px-4 py-2.5 font-extrabold text-right">Max Streak</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-pink-100">
                                {visibleRankings.map((r) => (
                                  <tr
                                    key={`${run.runId}-${r.guestId}`}
                                    className="hover:bg-pink-50/40"
                                  >
                                    <td className="px-4 py-2 font-black text-pink-600">
                                      {r.rank === 1
                                        ? '🥇 #1'
                                        : r.rank === 2
                                          ? '🥈 #2'
                                          : r.rank === 3
                                            ? '🥉 #3'
                                            : `#${r.rank}`}
                                    </td>
                                    <td className="px-4 py-2 font-bold text-meekor-ink">
                                      {r.displayName}
                                    </td>
                                    <td className="px-4 py-2 text-right font-extrabold text-pink-700">
                                      {r.score.toLocaleString()}
                                    </td>
                                    <td className="px-4 py-2 text-right text-meekor-ink/75">
                                      {r.correctCount} ข้อ
                                    </td>
                                    <td className="px-4 py-2 text-right text-meekor-ink/75">
                                      🔥 {r.maxStreak}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <PaginationBar
                            page={currentRankPage}
                            totalItems={run.rankings.length}
                            pageSize={PAGE_SIZE}
                            onPageChange={(next) =>
                              setRunRankingPage((prev) => ({ ...prev, [run.runId]: next }))
                            }
                          />
                        </>
                      )}
                    </div>
                  );
                })}
                <PaginationBar
                  page={safeQuizRunsPage}
                  totalItems={quizHistory.length}
                  pageSize={QUIZ_RUNS_PER_PAGE}
                  onPageChange={setQuizRunsPage}
                />
              </>
            )}
          </section>
        )}

        {/* TAB 2: All Guests */}
        {tab === 'guests' && (
          <section className="glass-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pink-400" />
                <input
                  type="text"
                  value={guestSearch}
                  onChange={(e) => {
                    setGuestSearch(e.target.value);
                    setGuestsPage(1);
                  }}
                  placeholder="ค้นหาชื่อ Display Name..."
                  className="w-full rounded-xl border border-pink-200 bg-white py-2 pl-9 pr-4 text-sm text-meekor-ink focus:border-pink-400 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={!filteredGuests.length}
                onClick={() =>
                  downloadCsv(
                    `meekor-guests-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['ชื่อผู้เล่น', 'ออนไลน์', 'สถานะ', 'เวลาเข้าใช้งานครั้งแรก'],
                    filteredGuests.map((g) => [
                      g.displayName,
                      g.isOnline ? 'ออนไลน์' : 'ออฟไลน์',
                      g.isBanned ? 'ถูกระงับ' : 'ปกติ',
                      formatDateTime(g.createdAt)
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-4 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" /> Export รายชื่อ CSV
              </button>
            </div>

            {/* Online / Offline Filter Chips */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['all', `ทั้งหมด (${data?.guests.length ?? 0})`],
                  ['online', `🟢 ออนไลน์อยู่ตอนนี้ (${data?.stats.onlineGuestsCount ?? 0})`],
                  [
                    'offline',
                    `⚪ ออฟไลน์ (${(data?.guests.length ?? 0) - (data?.stats.onlineGuestsCount ?? 0)})`
                  ]
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setGuestOnlineFilter(key);
                    setGuestsPage(1);
                  }}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                    guestOnlineFilter === key
                      ? 'bg-pink-500 text-white'
                      : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredGuests.length === 0 ? (
              <p className="py-10 text-center text-sm text-meekor-ink/60">ไม่พบรายชื่อผู้เข้าร่วม</p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-2xl border border-pink-100 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-pink-50/80 text-pink-700">
                      <tr>
                        <th className="px-4 py-2.5 font-extrabold">#</th>
                        <th className="px-4 py-2.5 font-extrabold">ชื่อ Display Name</th>
                        <th className="px-4 py-2.5 font-extrabold">เวลาที่เข้าเว็บ</th>
                        <th className="px-4 py-2.5 font-extrabold">สถานะ</th>
                        <th className="px-4 py-2.5 font-extrabold text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-pink-100">
                      {visibleGuests.map((g, i) => (
                        <tr key={g.id} className="hover:bg-pink-50/40">
                          <td className="px-4 py-2 text-meekor-ink/50">{guestsStartIdx + i + 1}</td>
                          <td className="px-4 py-2 font-bold text-meekor-ink">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                title={g.isOnline ? 'ออนไลน์อยู่ตอนนี้' : 'ออฟไลน์'}
                                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                  g.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                                }`}
                              />
                              🐾 {g.displayName}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-meekor-ink/65">
                            {formatDateTime(g.createdAt)}
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {g.isOnline ? (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                                  🟢 ออนไลน์
                                </span>
                              ) : (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                                  ⚪ ออฟไลน์
                                </span>
                              )}
                              {g.isBanned && (
                                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-700">
                                  ถูกระงับ
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-2 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleToggleBan(g)}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                  g.isBanned
                                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                                }`}
                              >
                                {g.isBanned ? (
                                  <>
                                    <CheckCircle2 className="h-3 w-3" /> ปลดแบน
                                  </>
                                ) : (
                                  <>
                                    <Ban className="h-3 w-3" /> แบน
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteGuest(g)}
                                title="ลบรายชื่อนี้ออกจากรายการ"
                                className="rounded-lg bg-slate-100 p-1.5 text-slate-500 hover:bg-rose-100 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <PaginationBar
                  page={safeGuestsPage}
                  totalItems={filteredGuests.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setGuestsPage}
                />
              </>
            )}
          </section>
        )}

        {/* TAB 3: Activity Logs */}
        {tab === 'logs' && (
          <section className="glass-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['ALL', 'ทั้งหมด'],
                  ['PERSONA', '🎭 สายชาวแชท'],
                  ['COUPLE_WISH', '💕 อวยพรคู่รัก'],
                  ['GACHA', '🔮 กาชา'],
                  ['CARD_SECRET', '💎 การ์ด SECRET'],
                  ['CLIP_SUBMIT', '🎬 ส่งคลิป'],
                  ['PHOTO_SUBMIT', '📸 ส่งภาพ'],
                  ['QUIZ_FINISH', '🏆 จบ Quiz']
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setLogFilter(key);
                    setLogsPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    logFilter === key
                      ? 'bg-pink-500 text-white'
                      : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredLogs.length === 0 ? (
              <p className="py-10 text-center text-sm text-meekor-ink/60">
                ยังไม่มีบันทึกกิจกรรมในหมวดนี้
              </p>
            ) : (
              <>
                <div className="space-y-2">
                  {visibleLogs.map((log) => {
                    const badge = LOG_BADGE[log.type];
                    return (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-pink-100 bg-white px-4 py-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          <span className="font-extrabold text-pink-700">{log.actorName}</span>
                          <span className="text-meekor-ink/80">{log.summary}</span>
                        </div>
                        <span className="text-[11px] text-meekor-ink/50">
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <PaginationBar
                  page={safeLogsPage}
                  totalItems={filteredLogs.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setLogsPage}
                />
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
