'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import { Trophy, RefreshCw, Sparkles, UserMinus, Users } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { playTick, playVictory } from '@/lib/sfx';

const SLICE_COLORS = [
  '#F9A8D4',
  '#FBCFE8',
  '#DDD6FE',
  '#BAE6FD',
  '#FDE68A',
  '#A7F3D0',
  '#FECDD3',
  '#E9D5FF'
];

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
  const [customNames, setCustomNames] = useState('');
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [winner, setWinner] = useState<PoolEntry | null>(null);
  const [wheelSlices, setWheelSlices] = useState<PoolEntry[]>([]);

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
      setWheelSlices(data.slice(0, 12));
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

  function handleApplyCustomNames() {
    const lines = customNames
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name, idx) => ({ guestId: `custom-${idx}-${name}`, displayName: name }));
    if (lines.length === 0) return;
    setPool(lines);
    setWheelSlices(lines.slice(0, 12));
    setWinner(null);
  }

  function handleSpin() {
    if (pool.length === 0 || spinning) return;
    setSpinning(true);
    setWinner(null);

    // Pick true winner from the entire pool (supports 1,500+ names)
    const picked = pool[Math.floor(Math.random() * pool.length)];

    // Build 12 visual slices guaranteeing the winner is at index 0
    const others = pool.filter((p) => p.guestId !== picked.guestId);
    const visual = [picked];
    for (let i = 0; i < Math.min(11, others.length); i++) {
      visual.push(others[Math.floor(Math.random() * others.length)]);
    }
    setWheelSlices(visual);

    // Pointer is at top (0 deg). Slice 0 center is at (360 / N) / 2.
    const sliceDeg = 360 / visual.length;
    const targetOffset = 360 - sliceDeg / 2;
    const nextRotation = rotation - (rotation % 360) + 360 * 6 + targetOffset;
    setRotation(nextRotation);

    // Play ticking sound while spinning
    let tickCount = 0;
    const tickTimer = setInterval(() => {
      tickCount += 1;
      playTick(tickCount > 14);
      if (tickCount >= 18) clearInterval(tickTimer);
    }, 200);

    setTimeout(() => {
      clearInterval(tickTimer);
      setSpinning(false);
      setWinner(picked);
      playVictory();
      confetti({
        particleCount: 150,
        spread: 100,
        origin: { y: 0.55 },
        colors: ['#F472B6', '#FACC15', '#C084FC', '#FFFFFF', '#53FC18']
      });
    }, 4100);
  }

  function handleRemoveWinner() {
    if (!winner) return;
    const remaining = pool.filter((p) => p.guestId !== winner.guestId);
    setPool(remaining);
    setWheelSlices(remaining.slice(0, 12));
    setWinner(null);
  }

  if (!adminToken) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-center">
        <div className="glass-card neon-border max-w-md rounded-3xl p-8 space-y-4">
          <p className="text-lg font-bold text-pink-700">🎡 วงล้อสุ่มผู้โชคดี (Admin Only)</p>
          <p className="text-xs text-meekor-ink/70">กรุณาล็อกอิน Admin เพื่อดึงรายชื่อผู้ชมมาหมุนวงล้อ</p>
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

  const slices = wheelSlices.length > 0 ? wheelSlices : [{ guestId: 'empty', displayName: 'รอรายชื่อ...' }];
  const sliceAngle = 360 / slices.length;

  return (
    <div className="flex min-h-screen flex-col justify-between p-6 sm:p-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-pink-700">
            🎡 วงล้อสุ่มผู้โชคดี MeekorMeekor
          </h1>
          <p className="text-sm text-meekor-ink/70">
            รายชื่อในกล่องสุ่มทั้งหมด:{' '}
            <strong className="text-pink-600">{pool.length.toLocaleString()}</strong> คน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['online', '🟢 คนที่ออนไลน์ตอนนี้'],
              ['all', '👥 คนเข้าเว็บทั้งหมด'],
              ['wall', '💌 คนส่ง Wall'],
              ['quiz', '🎮 คนเล่น Quiz']
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSource(key)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                source === key
                  ? 'border-pink-400 bg-pink-100 text-pink-700'
                  : 'border-pink-200 bg-white text-meekor-ink/70 hover:bg-pink-50'
              }`}
            >
              {label}
            </button>
          ))}
          {source === 'quiz' && quizRuns.length > 0 && (
            <select
              value={selectedRunId}
              onChange={(e) => setSelectedRunId(e.target.value)}
              className="rounded-xl border border-pink-300 bg-white px-3 py-2 text-xs font-bold text-pink-700 focus:border-pink-500 focus:outline-none"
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
              loadQuizRuns();
              loadPool(source, selectedRunId);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-pink-200 bg-white px-3 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> รีเฟรชรายชื่อ
          </button>
        </div>
      </header>

      {/* Main Wheel + Controls */}
      <main className="my-auto grid items-center gap-8 py-6 lg:grid-cols-12">
        {/* Wheel Column */}
        <div className="lg:col-span-7 flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center">
            {/* Pointer Triangle at Top */}
            <div className="absolute -top-4 z-20 h-0 w-0 border-x-[16px] border-t-[28px] border-x-transparent border-t-pink-600 drop-shadow" />

            <div
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning ? 'transform 4s cubic-bezier(0.15, 0.85, 0.2, 1)' : 'none'
              }}
              className="h-[340px] w-[340px] sm:h-[420px] sm:w-[420px] rounded-full border-8 border-white shadow-neon-pink"
            >
              <svg viewBox="0 0 200 200" className="h-full w-full">
                {slices.map((entry, idx) => {
                  const startRad = ((idx * sliceAngle - 90) * Math.PI) / 180;
                  const endRad = (((idx + 1) * sliceAngle - 90) * Math.PI) / 180;
                  const x1 = 100 + 100 * Math.cos(startRad);
                  const y1 = 100 + 100 * Math.sin(startRad);
                  const x2 = 100 + 100 * Math.cos(endRad);
                  const y2 = 100 + 100 * Math.sin(endRad);
                  const largeArc = sliceAngle > 180 ? 1 : 0;
                  const midAngle = idx * sliceAngle + sliceAngle / 2;

                  return (
                    <g key={`${entry.guestId}-${idx}`}>
                      <path
                        d={`M100,100 L${x1},${y1} A100,100 0 ${largeArc},1 ${x2},${y2} Z`}
                        fill={SLICE_COLORS[idx % SLICE_COLORS.length]}
                        stroke="#FFFFFF"
                        strokeWidth="1.2"
                      />
                      <text
                        x="100"
                        y="100"
                        fill="#3D2335"
                        fontSize="6.5"
                        fontWeight="700"
                        textAnchor="end"
                        transform={`rotate(${midAngle - 90}, 100, 100) translate(88, 2)`}
                      >
                        {entry.displayName.slice(0, 12)}
                      </text>
                    </g>
                  );
                })}
                <circle cx="100" cy="100" r="16" fill="#FFFFFF" stroke="#F472B6" strokeWidth="3" />
                <text x="100" y="103" textAnchor="middle" fontSize="11">
                  🐻
                </text>
              </svg>
            </div>
          </div>

          <button
            type="button"
            disabled={pool.length === 0 || spinning}
            onClick={handleSpin}
            className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-400 via-rose-400 to-purple-400 px-10 py-4 text-lg font-extrabold text-white shadow-neon-pink transition hover:scale-105 active:scale-95 disabled:opacity-40"
          >
            <Sparkles className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} />
            {spinning ? 'กำลังหมุนลุ้นผู้โชคดี...' : 'หมุนวงล้อเลย! 🎡'}
          </button>
        </div>

        {/* Winner Display & Custom List */}
        <div className="lg:col-span-5 space-y-5">
          {winner ? (
            <div className="glass-card neon-border animate-card-reveal rounded-3xl p-7 text-center space-y-4">
              <Trophy className="mx-auto h-12 w-12 text-amber-500" />
              <p className="text-xs font-bold uppercase tracking-widest text-pink-500">
                🎉 ผู้โชคดีที่ได้รางวัล!
              </p>
              <h2 className="text-3xl font-black text-pink-700">🐾 {winner.displayName}</h2>
              <button
                type="button"
                onClick={handleRemoveWinner}
                className="inline-flex items-center gap-1.5 rounded-xl border border-pink-300 bg-pink-50 px-4 py-2 text-xs font-bold text-pink-700 hover:bg-pink-100"
              >
                <UserMinus className="h-4 w-4" /> ตัดชื่อคนนี้ออกแล้วหมุนต่อ
              </button>
            </div>
          ) : (
            <div className="glass-card rounded-3xl p-6 text-center space-y-2">
              <Users className="mx-auto h-9 w-9 text-pink-400" />
              <p className="text-sm font-bold text-pink-700">
                พร้อมสุ่มจากรายชื่อทั้งหมด {pool.length.toLocaleString()} คน
              </p>
              <p className="text-xs text-meekor-ink/60">
                กดปุ่ม "หมุนวงล้อเลย!" เพื่อสุ่มผู้โชคดีบนหน้าจอสตรีม
              </p>
            </div>
          )}

          <div className="glass-card rounded-3xl p-5 space-y-3">
            <p className="text-xs font-bold text-pink-600">
              หรือวางรายชื่อเอง (บรรทัดละ 1 ชื่อ):
            </p>
            <textarea
              rows={4}
              value={customNames}
              onChange={(e) => setCustomNames(e.target.value)}
              placeholder={'ชื่อคนดู 1\nชื่อคนดู 2\nชื่อคนดู 3'}
              className="w-full rounded-xl border border-pink-200 bg-white p-3 text-xs text-meekor-ink"
            />
            <button
              type="button"
              onClick={handleApplyCustomNames}
              className="w-full rounded-xl border border-pink-300 bg-pink-50 py-2 text-xs font-bold text-pink-700 hover:bg-pink-100"
            >
              ใช้รายชื่อที่พิมพ์เอง
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
