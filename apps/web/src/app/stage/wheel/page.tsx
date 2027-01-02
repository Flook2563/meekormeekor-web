'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import {
  Trophy,
  RefreshCw,
  Sparkles,
  UserMinus,
  Users,
  Search,
  Edit3,
  Crown,
  CheckCircle2,
  Trash2
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { playClick, playTick, playVictory } from '@/lib/sfx';

interface PoolEntry {
  guestId: string;
  displayName: string;
}

interface QuizRunSummary {
  runId: string;
  quizTitle: string;
  playerCount: number;
  finishedAt: string;
}

export default function GiveawayWheelOBSPage() {
  const { adminToken } = useApp();
  const [source, setSource] = useState<'online' | 'all' | 'wall' | 'quiz'>('online');
  const [quizRuns, setQuizRuns] = useState<QuizRunSummary[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>('');
  const [pool, setPool] = useState<PoolEntry[]>([]);
  const [sideTab, setSideTab] = useState<'winners' | 'pool' | 'custom'>('winners');
  const [poolSearch, setPoolSearch] = useState('');
  const [customNames, setCustomNames] = useState('');

  // Slot-reel animation state
  const [spinning, setSpinning] = useState(false);
  const [reelNames, setReelNames] = useState<string[]>(['รอเริ่มสุ่ม...', `${BRAND.name} 2026`, 'กดปุ่มด้านล่าง!']);
  const [winner, setWinner] = useState<PoolEntry | null>(null);
  const [winnerHistory, setWinnerHistory] = useState<PoolEntry[]>([]);
  const spinTimerRef = useRef<number | null>(null);

  async function loadQuizRuns() {
    if (!adminToken) return;
    try {
      const runs = await apiFetch<QuizRunSummary[]>('/api/admin/giveaway/quiz-runs', {
        adminToken
      });
      setQuizRuns(runs);
      if (runs.length > 0 && !selectedRunId) {
        setSelectedRunId(runs[0].runId);
      }
    } catch {
      // ignore
    }
  }

  async function loadPool(src: 'online' | 'all' | 'wall' | 'quiz', runIdOverride?: string) {
    if (!adminToken) return;
    try {
      const activeRunId = runIdOverride ?? selectedRunId;
      const query =
        src === 'quiz' && activeRunId
          ? `source=quiz&runId=${encodeURIComponent(activeRunId)}`
          : `source=${src}`;
      const data = await apiFetch<PoolEntry[]>(`/api/admin/giveaway/pool?${query}`, {
        adminToken
      });
      setPool(data);
      if (data.length > 0 && !spinning) {
        setReelNames([
          data[0]?.displayName ?? '...',
          data[1]?.displayName ?? data[0]?.displayName ?? '...',
          data[2]?.displayName ?? data[0]?.displayName ?? '...'
        ]);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadQuizRuns();
  }, [adminToken]);

  useEffect(() => {
    loadPool(source, selectedRunId);
  }, [adminToken, source, selectedRunId]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  function handleApplyCustomNames() {
    const lines = customNames
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name, idx) => ({ guestId: `custom-${idx}-${name}`, displayName: name }));
    if (lines.length === 0) return;
    playClick();
    setPool(lines);
    setWinner(null);
    setSideTab('pool');
    setReelNames([
      lines[0]?.displayName ?? '...',
      lines[1]?.displayName ?? lines[0]?.displayName ?? '...',
      lines[2]?.displayName ?? lines[0]?.displayName ?? '...'
    ]);
  }

  function handleSpin() {
    if (pool.length === 0 || spinning) return;
    setSpinning(true);
    setWinner(null);

    // Fair uniform draw across the ENTIRE pool (150, 500, or 1,500+ names)
    const picked = pool[Math.floor(Math.random() * pool.length)];

    // Dramatic easing schedule: fast ticks -> medium -> slow suspense -> lock onto winner!
    const delays = [
      45, 45, 45, 50, 50, 55, 55, 60, 65, 70, 75, 80, 90, 100, 115, 130, 150, 175, 205, 240, 290,
      360, 440, 540
    ];

    let step = 0;
    const pickRandomName = (excludeId?: string) => {
      if (pool.length === 1) return pool[0].displayName;
      for (let tries = 0; tries < 5; tries++) {
        const cand = pool[Math.floor(Math.random() * pool.length)];
        if (cand.guestId !== excludeId) return cand.displayName;
      }
      return pool[0].displayName;
    };

    const runStep = () => {
      const isLast = step >= delays.length;
      if (isLast) {
        const above = pickRandomName(picked.guestId);
        const below = pickRandomName(picked.guestId);
        setReelNames([above, picked.displayName, below]);
        setSpinning(false);
        setWinner(picked);
        setWinnerHistory((prev) => [picked, ...prev]);
        playVictory();
        confetti({
          particleCount: 160,
          spread: 100,
          origin: { y: 0.55 },
          colors: ['#F472B6', '#FACC15', '#C084FC', '#FFFFFF', '#53FC18']
        });
        return;
      }

      const centerName = pickRandomName();
      const aboveName = pickRandomName();
      const belowName = pickRandomName();
      setReelNames([aboveName, centerName, belowName]);
      playTick(step > delays.length - 6);

      const delay = delays[step];
      step += 1;
      spinTimerRef.current = window.setTimeout(runStep, delay);
    };

    runStep();
  }

  function handleRemoveWinner() {
    if (!winner) return;
    playClick();
    const remaining = pool.filter((p) => p.guestId !== winner.guestId);
    setPool(remaining);
    setWinner(null);
  }

  const filteredPool = useMemo(() => {
    const q = poolSearch.trim().toLowerCase();
    if (!q) return pool;
    return pool.filter((p) => p.displayName.toLowerCase().includes(q));
  }, [pool, poolSearch]);

  if (!adminToken) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-center">
        <div className="glass-card neon-border max-w-md rounded-3xl p-8 space-y-4">
          <p className="text-4xl">🎰</p>
          <h1 className="text-xl font-extrabold text-pink-700">กรุณาล็อกอิน Admin ก่อนเปิดจอสุ่ม</h1>
          <Link
            href="/admin"
            className="inline-block rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-sm font-bold text-white"
          >
            ไปหน้า Admin Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col px-6 py-5">
      {/* Top 16:9 Stage Header */}
      <header className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={BRAND.avatar}
            alt={BRAND.name}
            className="h-12 w-12 rounded-2xl object-cover ring-2 ring-pink-300 shadow-neon-pink"
          />
          <div>
            <h1 className="text-2xl font-extrabold text-pink-700 neon-text-pink">
              🎰 สุ่มผู้โชคดี {BRAND.name} 2026
            </h1>
            <p className="text-xs font-semibold text-meekor-ink/70">
              สุ่มจริงแบบเท่าเทียม 100% จากรายชื่อทั้งหมด{' '}
              <strong className="text-pink-600">{pool.length.toLocaleString()} คน</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['online', '🟢 ออนไลน์ตอนนี้'],
              ['all', '👥 เข้าเว็บทั้งหมด'],
              ['wall', '💌 คนส่ง Wall'],
              ['quiz', '🎮 คนเล่น Quiz']
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                playClick();
                setSource(key);
              }}
              className={`rounded-2xl border px-3.5 py-2 text-xs font-bold transition ${
                source === key
                  ? 'border-pink-400 bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                  : 'border-pink-200 bg-white text-meekor-ink/75 hover:bg-pink-50'
              }`}
            >
              {label}
            </button>
          ))}

          {source === 'quiz' && quizRuns.length > 0 && (
            <select
              value={selectedRunId}
              onChange={(e) => setSelectedRunId(e.target.value)}
              className="rounded-2xl border border-pink-300 bg-white px-3 py-2 text-xs font-bold text-pink-700 focus:border-pink-500 focus:outline-none"
            >
              {quizRuns.map((run, idx) => (
                <option key={run.runId} value={run.runId}>
                  รอบ #{quizRuns.length - idx}: {run.quizTitle} ({run.playerCount} คน)
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => {
              playClick();
              loadQuizRuns();
              loadPool(source, selectedRunId);
            }}
            className="inline-flex items-center gap-1 rounded-2xl border border-pink-200 bg-white px-3.5 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> รีเฟรช
          </button>
        </div>
      </header>

      {/* Main 16:9 Stage Content */}
      <main className="mx-auto my-auto grid w-full max-w-7xl items-stretch gap-6 py-6 lg:grid-cols-12">
        {/* Left / Center: Broadcast Giveaway Reel Machine (8 cols) */}
        <section className="glass-card neon-border relative flex flex-col items-center justify-between overflow-hidden rounded-[2.25rem] p-8 text-center lg:col-span-8">
          <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-pink-200/60 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -right-16 h-56 w-56 rounded-full bg-amber-200/50 blur-3xl" />

          {/* Top Pool Counter Badge */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white/95 px-4 py-1.5 text-xs font-extrabold text-pink-600 shadow-sm">
              <Users className="h-4 w-4" /> มีรายชื่อในกล่องสุ่ม{' '}
              <span className="text-sm font-black text-pink-700">
                {pool.length.toLocaleString()}
              </span>{' '}
              คน
            </span>
            {winner && !spinning && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-3.5 py-1.5 text-xs font-black text-amber-800 shadow-sm">
                <Crown className="h-3.5 w-3.5 text-amber-600" /> ได้ผู้โชคดีแล้ว!
              </span>
            )}
          </div>

          {/* 3-Row Live Scrolling Name Slot Reel */}
          <div className="relative z-10 my-8 w-full max-w-2xl space-y-3">
            {/* Top faded slot */}
            <div className="mx-auto w-[86%] rounded-2xl border border-pink-100 bg-white/55 px-6 py-3 text-xl font-bold text-meekor-ink/35 blur-[0.4px] transition-all">
              {pool.length > 0 ? `🐾 ${reelNames[0]}` : '—'}
            </div>

            {/* Center Glowing Winner Spotlight Slot */}
            <div
              className={`relative flex min-h-[124px] items-center justify-center rounded-[1.75rem] border-4 px-8 py-6 transition-all duration-300 ${
                winner && !spinning
                  ? 'border-amber-400 bg-gradient-to-r from-amber-50 via-white to-pink-50 shadow-[0_0_40px_rgba(250,204,21,0.45)] scale-[1.03]'
                  : spinning
                    ? 'border-pink-400 bg-white shadow-neon-pink'
                    : 'border-pink-300 bg-white/95 shadow-md'
              }`}
            >
              {/* Side pointer arrows */}
              <span className="pointer-events-none absolute -left-3 text-2xl text-pink-500 drop-shadow">
                ▶
              </span>
              <span className="pointer-events-none absolute -right-3 text-2xl text-pink-500 drop-shadow">
                ◀
              </span>

              {pool.length === 0 ? (
                <p className="text-xl font-bold text-meekor-ink/45">
                  ยังไม่มีรายชื่อในหมวดนี้ (ลองสลับหมวดด้านบน)
                </p>
              ) : (
                <div className="min-w-0 space-y-1">
                  {winner && !spinning && (
                    <p className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-widest text-amber-600">
                      <Trophy className="h-4 w-4" /> 🎉 ขอแสดงความยินดีกับผู้โชคดี! 🎉
                    </p>
                  )}
                  <p
                    className={`truncate font-black tracking-tight transition-all ${
                      winner && !spinning
                        ? 'text-4xl sm:text-5xl text-pink-700 neon-text-pink'
                        : 'text-3xl sm:text-4xl text-meekor-ink'
                    }`}
                  >
                    🐾 {reelNames[1]}
                  </p>
                </div>
              )}
            </div>

            {/* Bottom faded slot */}
            <div className="mx-auto w-[86%] rounded-2xl border border-pink-100 bg-white/55 px-6 py-3 text-xl font-bold text-meekor-ink/35 blur-[0.4px] transition-all">
              {pool.length > 0 ? `🐾 ${reelNames[2]}` : '—'}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={spinning || pool.length === 0}
              onClick={handleSpin}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-pink-400 via-rose-400 to-purple-500 px-10 py-4 text-lg font-extrabold text-white shadow-neon-pink transition hover:scale-105 active:scale-95 disabled:opacity-45"
            >
              <Sparkles className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} />
              {spinning ? 'กำลังสุ่มรายชื่อ...' : 'เริ่มสุ่มผู้โชคดีเลย! 🎰'}
            </button>

            {winner && !spinning && (
              <button
                type="button"
                onClick={handleRemoveWinner}
                className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-pink-200 bg-white px-5 py-4 text-xs font-extrabold text-pink-600 shadow-sm hover:bg-pink-50"
              >
                <UserMinus className="h-4 w-4" /> ตัดชื่อ {winner.displayName} ออก (กันออกซ้ำ)
              </button>
            )}
          </div>
        </section>

        {/* Right: Unified Cohesive Control & List Panel (4 cols) */}
        <aside className="glass-card flex h-[540px] flex-col overflow-hidden rounded-[2rem] border border-pink-200/90 p-5 lg:col-span-4">
          {/* Panel Tab Switcher */}
          <div className="grid grid-cols-3 gap-1 rounded-2xl border border-pink-100 bg-pink-50/70 p-1">
            <button
              type="button"
              onClick={() => setSideTab('winners')}
              className={`rounded-xl py-2 text-[11px] font-extrabold transition ${
                sideTab === 'winners'
                  ? 'bg-white text-pink-700 shadow-sm'
                  : 'text-meekor-ink/60 hover:text-pink-600'
              }`}
            >
              🏆 ผู้ชนะ ({winnerHistory.length})
            </button>
            <button
              type="button"
              onClick={() => setSideTab('pool')}
              className={`rounded-xl py-2 text-[11px] font-extrabold transition ${
                sideTab === 'pool'
                  ? 'bg-white text-pink-700 shadow-sm'
                  : 'text-meekor-ink/60 hover:text-pink-600'
              }`}
            >
              👥 รายชื่อ ({pool.length})
            </button>
            <button
              type="button"
              onClick={() => setSideTab('custom')}
              className={`rounded-xl py-2 text-[11px] font-extrabold transition ${
                sideTab === 'custom'
                  ? 'bg-white text-pink-700 shadow-sm'
                  : 'text-meekor-ink/60 hover:text-pink-600'
              }`}
            >
              ✏️ วางชื่อเอง
            </button>
          </div>

          {/* Tab 1: Winners drawn in this session */}
          {sideTab === 'winners' && (
            <div className="mt-4 flex flex-1 flex-col overflow-hidden">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold text-pink-700">รายชื่อผู้โชคดีที่สุ่มได้แล้ว</p>
                {winnerHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setWinnerHistory([])}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500 hover:underline"
                  >
                    <Trash2 className="h-3 w-3" /> ล้างประวัติ
                  </button>
                )}
              </div>

              {winnerHistory.length === 0 ? (
                <div className="my-auto text-center text-xs text-meekor-ink/55 space-y-2 px-4">
                  <Trophy className="mx-auto h-10 w-10 text-pink-300" />
                  <p>ยังไม่ได้สุ่มผู้โชคดีในรอบนี้</p>
                  <p className="text-[11px]">
                    กดปุ่ม &quot;เริ่มสุ่มผู้โชคดีเลย!&quot; ด้านซ้าย รายชื่อผู้ชนะจะมาขึ้นเก็บไว้ตรงนี้
                  </p>
                </div>
              ) : (
                <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                  {winnerHistory.map((w, idx) => (
                    <div
                      key={`${w.guestId}-${idx}`}
                      className="flex items-center justify-between rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50/90 to-pink-50/70 px-4 py-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-black text-white">
                          {winnerHistory.length - idx}
                        </span>
                        <span className="truncate text-sm font-extrabold text-meekor-ink">
                          🐾 {w.displayName}
                        </span>
                      </div>
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Live Pool Directory */}
          {sideTab === 'pool' && (
            <div className="mt-4 flex flex-1 flex-col overflow-hidden space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pink-400" />
                <input
                  type="text"
                  value={poolSearch}
                  onChange={(e) => setPoolSearch(e.target.value)}
                  placeholder="ค้นหาชื่อในกล่องสุ่ม..."
                  className="w-full rounded-xl border border-pink-200 bg-white py-2 pl-8 pr-3 text-xs text-meekor-ink focus:border-pink-400 focus:outline-none"
                />
              </div>

              <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
                {filteredPool.slice(0, 200).map((p, idx) => (
                  <div
                    key={`${p.guestId}-${idx}`}
                    className="flex items-center justify-between rounded-xl border border-pink-100 bg-white/90 px-3 py-2 text-xs"
                  >
                    <span className="truncate font-bold text-meekor-ink">🐾 {p.displayName}</span>
                    <span className="text-[10px] font-semibold text-pink-400">#{idx + 1}</span>
                  </div>
                ))}
                {filteredPool.length > 200 && (
                  <p className="py-2 text-center text-[11px] text-meekor-ink/55">
                    ... และอีก {(filteredPool.length - 200).toLocaleString()} คน (ใช้ช่องค้นหาเพื่อเช็กชื่อได้)
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Custom Names Input */}
          {sideTab === 'custom' && (
            <div className="mt-4 flex flex-1 flex-col space-y-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-pink-700">
                <Edit3 className="h-3.5 w-3.5" /> วางรายชื่อเอง (บรรทัดละ 1 ชื่อ)
              </p>
              <textarea
                value={customNames}
                onChange={(e) => setCustomNames(e.target.value)}
                placeholder={'ชื่อคนดู 1\nชื่อคนดู 2\nชื่อคนดู 3'}
                className="flex-1 resize-none rounded-2xl border border-pink-200 bg-white p-3 text-xs text-meekor-ink focus:border-pink-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleApplyCustomNames}
                className="w-full rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 py-2.5 text-xs font-extrabold text-white shadow-neon-pink hover:brightness-105"
              >
                ใช้รายชื่อที่พิมพ์เอง
              </button>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
