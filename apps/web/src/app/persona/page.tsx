'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Play,
  ArrowLeft,
  Download,
  RotateCcw,
  BookOpen,
  X,
  Users,
  BarChart3
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { toPng } from 'html-to-image';
import type { PersonaStatsResponse } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import {
  PERSONAS,
  PERSONA_LIST,
  PERSONA_STAGES,
  calculatePersonaResult,
  type PersonaDef,
  type PersonaStatAxes
} from '@/lib/personaData';
import { playClick, playSendSuccess, playVictory } from '@/lib/sfx';

type GamePhase = 'intro' | 'playing' | 'analyzing' | 'result';

function getAnonKey(): string {
  if (typeof window === 'undefined') return '';
  let key = localStorage.getItem('meekor_persona_anon_key');
  if (!key) {
    key = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('meekor_persona_anon_key', key);
  }
  return key;
}

export default function ChatPersonaGamePage() {
  const { guest, settings } = useApp();
  const [phase, setPhase] = useState<GamePhase>('intro');
  const [stageIdx, setStageIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [pendingReply, setPendingReply] = useState<string | null>(null);
  const [result, setResult] = useState<{ persona: PersonaDef; stats: PersonaStatAxes } | null>(
    null
  );
  const [globalStats, setGlobalStats] = useState<PersonaStatsResponse | null>(null);
  const [showAllModal, setShowAllModal] = useState(false);
  const [exporting, setExporting] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    apiFetch<PersonaStatsResponse>('/api/persona/stats', {
      guestToken: guest?.sessionToken
    })
      .then(setGlobalStats)
      .catch(() => {});
  }, [guest?.sessionToken]);

  const currentStage = PERSONA_STAGES[stageIdx];
  const progressPct = Math.round(((stageIdx + 1) / PERSONA_STAGES.length) * 100);
  const displayName = guest?.displayName || 'ชาวแชท';

  function handleStart() {
    playClick();
    setStageIdx(0);
    setAnswers([]);
    setPendingReply(null);
    setResult(null);
    setPhase('playing');
  }

  function handleBackOne() {
    if (pendingReply || stageIdx <= 0) return;
    playClick();
    setAnswers((prev) => prev.slice(0, -1));
    setStageIdx((i) => Math.max(0, i - 1));
  }

  function handlePickChoice(choiceIdx: number) {
    if (pendingReply) return;
    const choice = currentStage.choices[choiceIdx];
    if (!choice) return;

    playSendSuccess();
    setPendingReply(choice.chatPreview);
    const nextAnswers = [...answers, choiceIdx];

    setTimeout(() => {
      setAnswers(nextAnswers);
      setPendingReply(null);

      if (stageIdx + 1 < PERSONA_STAGES.length) {
        setStageIdx(stageIdx + 1);
      } else {
        // Finished all 8 stages!
        setPhase('analyzing');
        const computed = calculatePersonaResult(nextAnswers);
        setResult(computed);

        apiFetch<PersonaStatsResponse>('/api/persona/submit', {
          method: 'POST',
          guestToken: guest?.sessionToken,
          body: JSON.stringify({
            personaId: computed.persona.id,
            anonKey: guest ? undefined : getAnonKey()
          })
        })
          .then(setGlobalStats)
          .catch(() => {});

        setTimeout(() => {
          setPhase('result');
          playVictory();
          confetti({
            particleCount: 110,
            spread: 85,
            origin: { y: 0.58 },
            colors: ['#F472B6', '#FBCFE8', '#C084FC', '#FDE68A', '#38BDF8']
          });
        }, 900);
      }
    }, 650);
  }

  async function handleSavePng() {
    if (!cardRef.current || exporting) return;
    playClick();
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#FFF4F8'
      });
      const link = document.createElement('a');
      link.download = `meekor-persona-${result?.persona.id ?? 'result'}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      // ignore
    } finally {
      setExporting(false);
    }
  }

  const rankedGlobalStats = useMemo(() => {
    const total = globalStats?.totalPlayers ?? 0;
    return PERSONA_LIST.map((p) => {
      const count = globalStats?.counts?.[p.id] ?? 0;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return { persona: p, count, pct };
    }).sort((a, b) => b.count - a.count);
  }, [globalStats]);

  if (settings.personaEnabled === false) {
    return (
      <div className="min-h-screen pb-16">
        <Navbar />
        <main className="mx-auto max-w-xl px-4 pt-16 text-center">
          <div className="glass-card neon-border rounded-3xl p-8 space-y-3">
            <p className="text-4xl">🎭</p>
            <h1 className="text-xl font-bold text-pink-700">กิจกรรมนี้ปิดชั่วคราว</h1>
            <p className="text-xs text-meekor-ink/65">รอเปิดใช้งานอีกครั้งจากทีมงานนะครับ</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 pt-7 space-y-6">
        {/* Page Header */}
        <div className="text-center space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-bold text-pink-600 shadow-sm">
            <Sparkles className="h-3.5 w-3.5" /> 1 คืนในไลฟ์พี่ไมเนอร์ • 8 ด่าน 10 ฉายา
          </span>
          <h1 className="text-2xl font-bold text-pink-700 sm:text-3xl">
            🎭 คุณคือชาวแชทสายไหน?
          </h1>
          <p className="text-xs text-meekor-ink/70 sm:text-sm">
            จำลองสถานการณ์จริง 1 คืนในไลฟ์ MeekorMeekor แล้วมาดูกันว่าคุณเป็นชาวแชทสายไหน!
          </p>
        </div>

        {/* ==================== INTRO PHASE ==================== */}
        {phase === 'intro' && (
          <section className="glass-card neon-border mx-auto max-w-2xl overflow-hidden rounded-3xl">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-pink-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/persona/meekor-live.jpg"
                alt="MeekorMeekor Live Stream"
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-pink-950/60 via-transparent to-transparent" />
              <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1 text-xs font-bold text-white shadow">
                <span className="h-2 w-2 animate-ping rounded-full bg-white" /> LIVE SIMULATOR
              </span>
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <p className="text-lg font-bold drop-shadow sm:text-xl">
                  พร้อมเข้าห้องไลฟ์หรือยัง, {displayName}? 🐻✨
                </p>
                <p className="text-xs text-pink-100 drop-shadow">
                  8 สถานการณ์จริง (ใช้เวลา ~1 นาที) • รับการ์ดฉายา + แถบพลัง 4 ด้าน เซฟเป็นรูปแชร์ได้เลย!
                </p>
              </div>
            </div>

            <div className="p-6 text-center space-y-4">
              {globalStats && globalStats.totalPlayers > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-semibold text-pink-700">
                  <Users className="h-3.5 w-3.5 text-pink-500" />
                  มีชาวแชทร่วมทายสายไปแล้ว{' '}
                  <strong>{globalStats.totalPlayers.toLocaleString()}</strong> คน
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-400 via-rose-400 to-pink-500 px-7 py-3 text-sm font-semibold text-white shadow-neon-pink transition hover:brightness-105 active:scale-95"
                >
                  <Play className="h-4 w-4 fill-white" /> เริ่มจำลอง 1 คืนในไลฟ์เลย!
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setShowAllModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white px-4 py-3 text-xs font-semibold text-pink-600 hover:bg-pink-50"
                >
                  <BookOpen className="h-4 w-4" /> ดูฉายาทั้งหมด 10 แบบ
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ==================== PLAYING PHASE (STYLE 2: LIVE STREAM + CHAT) ==================== */}
        {phase === 'playing' && currentStage && (
          <section className="glass-card neon-border overflow-hidden rounded-3xl">
            {/* Top Live Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pink-100 bg-pink-50/75 px-5 py-3 text-xs font-bold text-pink-700">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-white" /> LIVE
                </span>
                <span>{currentStage.timeLabel}</span>
              </div>

              <div className="flex items-center gap-3">
                {stageIdx > 0 && (
                  <button
                    type="button"
                    disabled={Boolean(pendingReply)}
                    onClick={handleBackOne}
                    className="inline-flex items-center gap-1 rounded-full border border-pink-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                  >
                    <ArrowLeft className="h-3 w-3" /> ย้อนกลับ
                  </button>
                )}
                <span className="text-pink-500">{progressPct}%</span>
              </div>
            </div>

            {/* Thin Progress Bar */}
            <div className="h-1.5 w-full bg-pink-100">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-gradient-to-r from-pink-400 to-rose-400 transition-all duration-300"
              />
            </div>

            {/* Split: Cozy Streamer Screen (Left) + Soft Pastel Live Chat (Right) */}
            <div className="grid border-b border-pink-100 md:grid-cols-5">
              {/* Left 3 cols: Streamer Screen */}
              <div className="relative flex min-h-[240px] flex-col justify-between overflow-hidden bg-[#3a1f34] p-4 text-white md:col-span-3 sm:p-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/persona/meekor-live.jpg"
                  alt="MeekorMeekor Stream"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2b1326]/95 via-[#2b1326]/45 to-[#2b1326]/40" />

                {/* Top badges */}
                <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-black/45 px-2.5 py-0.5 font-semibold backdrop-blur-sm">
                    Kick • MeekorMeekor
                  </span>
                  <span className="rounded-full bg-pink-500/90 px-2.5 py-0.5 font-bold shadow">
                    {currentStage.sceneBadge}
                  </span>
                </div>

                {/* Speech Bubble */}
                <div className="relative z-10 my-4 flex items-start gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/brand/meekor-icon.jpg"
                    alt="MeekorMeekor"
                    className="h-12 w-12 shrink-0 rounded-2xl border-2 border-pink-300 object-cover shadow-md"
                  />
                  <div className="rounded-2xl rounded-tl-sm bg-white/95 px-4 py-3 text-meekor-ink shadow-md">
                    <p className="text-[11px] font-bold text-pink-600">พี่ไมเนอร์ (MeekorMeekor)</p>
                    <p className="mt-0.5 text-sm font-bold leading-snug">{currentStage.speech}</p>
                  </div>
                </div>

                {/* Narrator Box */}
                <p className="relative z-10 rounded-xl bg-black/45 px-3.5 py-2 text-xs text-pink-100 backdrop-blur-sm">
                  {currentStage.narrator}
                </p>
              </div>

              {/* Right 2 cols: Live Chat Box */}
              <div className="flex flex-col justify-between bg-[#fff9fc] p-4 md:col-span-2">
                <div>
                  <div className="mb-2.5 flex items-center justify-between border-b border-pink-100 pb-1.5 text-[11px] font-bold text-pink-600">
                    <span>💬 แชทสดในไลฟ์</span>
                    <span className="text-emerald-600">● Live</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    {currentStage.chats.map((ch, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-pink-100 bg-white px-3 py-1.5 shadow-sm"
                      >
                        <span className={`font-bold ${ch.color}`}>{ch.name}:</span>{' '}
                        <span className="text-meekor-ink/85">{ch.text}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* User Reply Pop-In */}
                <div className="mt-3">
                  {pendingReply ? (
                    <div className="rounded-xl border border-pink-300 bg-pink-100/90 px-3 py-2 text-xs font-bold text-pink-800 shadow-sm transition-all">
                      🐾 {displayName}: <span className="font-semibold">{pendingReply}</span>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-pink-200 bg-white/70 px-3 py-2 text-[11px] text-pink-400">
                      เลือกคำตอบด้านล่างเพื่อส่งแชท...
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom: 4 Interactive Choices */}
            <div className="bg-white/95 p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-pink-700">
                  👇 {currentStage.title}
                </p>
                <span className="text-[11px] text-meekor-ink/55">เลือก 1 ข้อ</span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {currentStage.choices.map((c, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(pendingReply)}
                    onClick={() => handlePickChoice(idx)}
                    className="group flex w-full items-start gap-2.5 rounded-2xl border border-pink-200 bg-pink-50/35 px-4 py-3 text-left text-xs font-semibold text-meekor-ink transition hover:-translate-y-0.5 hover:border-pink-400 hover:bg-pink-50 hover:shadow-sm active:scale-[0.99] disabled:opacity-60"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-rose-400 text-[11px] font-bold text-white shadow-sm">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="leading-relaxed">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ==================== ANALYZING PHASE ==================== */}
        {phase === 'analyzing' && (
          <section className="glass-card neon-border mx-auto max-w-md rounded-3xl p-10 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 animate-bounce items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-rose-400 text-3xl text-white shadow-neon-pink">
              🎭
            </div>
            <h2 className="text-lg font-bold text-pink-700">กำลังวิเคราะห์สายชาวแชทของคุณ...</h2>
            <p className="text-xs text-meekor-ink/65">
              รวบรวมความป่วน พลังซัพพอร์ต และสกิลชงเรือตลอด 1 คืน ✨
            </p>
          </section>
        )}

        {/* ==================== RESULT PHASE ==================== */}
        {phase === 'result' && result && (() => {
          const { persona, stats } = result;
          const buddy = PERSONAS[persona.buddyId];
          const myCount = globalStats?.counts?.[persona.id] ?? 1;
          const total = Math.max(1, globalStats?.totalPlayers ?? 1);
          const myPct = Math.max(1, Math.round((myCount / total) * 100));

          return (
            <div className="space-y-7">
              {/* Exportable Result Card */}
              <div
                ref={cardRef}
                className={`mx-auto max-w-md overflow-hidden rounded-[2rem] border-2 bg-gradient-to-br p-6 shadow-neon-pink space-y-5 ${persona.cardBg} ${persona.cardBorder}`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-pink-600">
                  <span className={`rounded-full px-3 py-1 ${persona.badgeBg}`}>
                    MEEKOR CHAT PERSONA • 2026
                  </span>
                  <span>🐾 {displayName}</span>
                </div>

                <div className="text-center space-y-2">
                  <div
                    className={`mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br text-5xl shadow-md ${persona.accentGradient}`}
                  >
                    {persona.emoji}
                  </div>
                  <p className="text-xs font-semibold text-pink-500">ฉายาชาวแชทของคุณคือ...</p>
                  <h2 className="text-2xl font-bold text-pink-700">{persona.title}</h2>
                  <p className="text-xs font-semibold text-meekor-ink/60">{persona.subtitle}</p>
                  <p className="pt-1 text-xs leading-relaxed text-meekor-ink/80">
                    {persona.description}
                  </p>
                  <div className="rounded-2xl border border-pink-200/80 bg-white/85 px-4 py-2.5 text-xs font-semibold text-pink-700">
                    {persona.catchphrase}
                  </div>
                </div>

                {/* 4 Stat Bars */}
                <div className="space-y-2.5 rounded-2xl border border-pink-100 bg-white/90 p-4 text-xs">
                  <div>
                    <div className="mb-1 flex justify-between font-semibold">
                      <span>😈 ความป่วน & ขี้แซว</span>
                      <span className="text-rose-600">{stats.chaos}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-rose-100">
                      <div
                        style={{ width: `${stats.chaos}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-rose-400 to-orange-400"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between font-semibold">
                      <span>💖 พลังซัพพอร์ต & ชงเรือ</span>
                      <span className="text-pink-600">{stats.support}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-pink-100">
                      <div
                        style={{ width: `${stats.support}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-pink-400 to-rose-400"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between font-semibold">
                      <span>👀 สกิลซุ่ม & ชิล</span>
                      <span className="text-purple-600">{stats.stealth}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-purple-100">
                      <div
                        style={{ width: `${stats.stealth}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-purple-400 to-indigo-400"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between font-semibold">
                      <span>⚡ ความไว & เดอะแบกแชท</span>
                      <span className="text-amber-600">{stats.speed}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-amber-100">
                      <div
                        style={{ width: `${stats.speed}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Buddy + Global % */}
                <div className="flex items-center justify-between rounded-2xl bg-pink-100/70 px-4 py-2.5 text-xs">
                  <span className="font-medium text-meekor-ink/75">🤝 คู่หูที่เข้าขากับคุณ:</span>
                  <span className="font-bold text-pink-700">
                    {buddy.emoji} {buddy.title}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-1 text-[11px] font-semibold text-pink-600/85">
                  <span>🌍 1 ใน {myPct}% ของชาวแชททั้งหมด</span>
                  <span>meekormeekor.com</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleSavePng}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-400 via-rose-400 to-pink-500 px-6 py-2.5 text-xs font-semibold text-white shadow-neon-pink transition hover:brightness-105 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {exporting ? 'กำลังสร้างรูป...' : 'บันทึกการ์ดผลลัพธ์ (PNG)'}
                </button>
                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex items-center gap-1.5 rounded-full border border-pink-300 bg-white px-4 py-2.5 text-xs font-semibold text-pink-600 hover:bg-pink-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> เล่นใหม่อีกรอบ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setShowAllModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white px-4 py-2.5 text-xs font-semibold text-meekor-ink/75 hover:bg-pink-50"
                >
                  <BookOpen className="h-3.5 w-3.5" /> ดูฉายาครบ 10 แบบ
                </button>
              </div>

              {/* Global Community Persona Breakdown */}
              <section className="glass-card mx-auto max-w-2xl rounded-3xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-base font-bold text-pink-700">
                    <BarChart3 className="h-4 w-4 text-pink-500" />
                    สถิติสายชาวแชททั้งเว็บ ({total.toLocaleString()} คน)
                  </h3>
                  <span className="text-xs text-meekor-ink/60">ช่องพี่ไมเนอร์มีสายไหนเยอะสุด?</span>
                </div>

                <div className="space-y-2.5">
                  {rankedGlobalStats.map(({ persona: p, count, pct }) => {
                    const isMe = p.id === persona.id;
                    return (
                      <div key={p.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className={`font-semibold ${isMe ? 'text-pink-700 font-bold' : 'text-meekor-ink/80'}`}
                          >
                            {p.emoji} {p.title} {isMe && <span className="text-pink-500">(คุณ!)</span>}
                          </span>
                          <span className="font-semibold text-meekor-ink/65">
                            {pct}% ({count.toLocaleString()} คน)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-pink-100/80">
                          <div
                            style={{ width: `${Math.max(pct, count > 0 ? 4 : 0)}%` }}
                            className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${
                              isMe ? 'from-pink-500 to-rose-500' : p.accentGradient
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          );
        })()}
      </main>

      {/* All 10 Personas Showcase Modal */}
      {showAllModal && (
        <div
          onClick={() => setShowAllModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/45 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl border-2 border-pink-300 bg-white p-6 shadow-neon-pink space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowAllModal(false)}
              className="absolute right-4 top-4 rounded-full bg-pink-50 p-2 text-pink-600 hover:bg-pink-100"
            >
              <X className="h-4 w-4" />
            </button>
            <div>
              <h2 className="text-lg font-bold text-pink-700">📖 ฉายาชาวแชททั้งหมด 10 แบบ</h2>
              <p className="text-xs text-meekor-ink/60">
                ลองเล่นดูว่านิสัยการดูไลฟ์ของคุณจะตรงกับสายไหน!
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {PERSONA_LIST.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-2xl border bg-gradient-to-br p-3.5 ${p.cardBg} ${p.cardBorder}`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{p.emoji}</span>
                    <div>
                      <p className="text-sm font-bold text-meekor-ink">{p.title}</p>
                      <p className="text-[11px] font-medium text-pink-600">{p.subtitle}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-meekor-ink/75">{p.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
