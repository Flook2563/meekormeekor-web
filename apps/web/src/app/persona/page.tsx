'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Play,
  ArrowLeft,
  Download,
  RotateCcw,
  Users
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { toPng } from 'html-to-image';
import type { PersonaStatsResponse, WallMessage } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import {
  PERSONAS,
  PERSONA_STAGES,
  calculatePersonaResult,
  type PersonaDef,
  type PersonaStatAxes
} from '@/lib/personaData';
import {
  playAnalyzing,
  playBackClick,
  playChatPop,
  playClick,
  playSendSuccess,
  playShutter,
  playTypePop,
  playVictory
} from '@/lib/sfx';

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
  const [exporting, setExporting] = useState(false);
  const [communityNames, setCommunityNames] = useState<string[]>([]);
  const [typedChars, setTypedChars] = useState(0);
  const [visibleChatCount, setVisibleChatCount] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    apiFetch<PersonaStatsResponse>('/api/persona/stats', {
      guestToken: guest?.sessionToken
    })
      .then(setGlobalStats)
      .catch(() => {});

    // Pull real viewer names from Message Wall to populate simulated live chat!
    apiFetch<WallMessage[]>('/api/wall')
      .then((list) => {
        const seen = new Set<string>();
        const names: string[] = [];
        for (const m of list) {
          const clean = m.authorName?.trim();
          if (!clean || seen.has(clean)) continue;
          seen.add(clean);
          names.push(clean);
        }
        // Shuffle community names once
        for (let i = names.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [names[i], names[j]] = [names[j], names[i]];
        }
        setCommunityNames(names);
      })
      .catch(() => {});
  }, [guest?.sessionToken]);

  const currentStage = PERSONA_STAGES[stageIdx];
  const progressPct = Math.round(((stageIdx + 1) / PERSONA_STAGES.length) * 100);
  const displayName = guest?.displayName || 'ชาวแชท';

  // Map real community viewer names (excluding player's own name) onto each stage's simulated chat
  const stageChats = useMemo(() => {
    if (!currentStage) return [];
    const pool = communityNames.filter(
      (n) => n.toLowerCase() !== displayName.toLowerCase()
    );
    return currentStage.chats.map((ch, idx) => {
      if (pool.length === 0) return ch;
      const realName = pool[(stageIdx * 3 + idx) % pool.length];
      return { ...ch, name: realName };
    });
  }, [currentStage, communityNames, displayName, stageIdx]);

  // Visual Novel Typewriter + Staggered Live Chat Pop-In on each stage change
  useEffect(() => {
    if (phase !== 'playing' || !currentStage) return;
    setTypedChars(0);
    setVisibleChatCount(0);

    const fullLen = currentStage.speech.length;
    let cur = 0;
    const typeTimer = setInterval(() => {
      cur += 2;
      if (cur >= fullLen) {
        setTypedChars(fullLen);
        clearInterval(typeTimer);
      } else {
        setTypedChars(cur);
        if (cur % 8 === 0) playTypePop();
      }
    }, 26);

    const chatTimers = currentStage.chats.map((_, idx) =>
      setTimeout(() => {
        setVisibleChatCount(idx + 1);
        if (idx > 0) playTypePop();
      }, 280 + idx * 420)
    );

    return () => {
      clearInterval(typeTimer);
      chatTimers.forEach(clearTimeout);
    };
  }, [phase, stageIdx, currentStage]);

  function handleStart() {
    playSendSuccess();
    setStageIdx(0);
    setAnswers([]);
    setPendingReply(null);
    setResult(null);
    setPhase('playing');
  }

  function handleResetToIntro() {
    playClick();
    setStageIdx(0);
    setAnswers([]);
    setPendingReply(null);
    setResult(null);
    setIsTransitioning(false);
    setPhase('intro');
    // Re-shuffle community chat names for next playthrough
    setCommunityNames((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
  }

  function handleBackOne() {
    if (pendingReply || stageIdx <= 0) return;
    playBackClick();
    setAnswers((prev) => prev.slice(0, -1));
    setStageIdx((i) => Math.max(0, i - 1));
  }

  function handlePickChoice(choiceIdx: number) {
    if (pendingReply || isTransitioning) return;
    const choice = currentStage.choices[choiceIdx];
    if (!choice) return;

    // Reveal full speech immediately if still typing
    setTypedChars(currentStage.speech.length);
    setVisibleChatCount(currentStage.chats.length);
    playChatPop();
    setPendingReply(choice.chatPreview);
    const nextAnswers = [...answers, choiceIdx];

    setTimeout(() => {
      setIsTransitioning(true);
    }, 420);

    setTimeout(() => {
      setAnswers(nextAnswers);
      setPendingReply(null);

      if (stageIdx + 1 < PERSONA_STAGES.length) {
        setStageIdx(stageIdx + 1);
        requestAnimationFrame(() => setIsTransitioning(false));
      } else {
        // Finished all 8 stages!
        setIsTransitioning(false);
        setPhase('analyzing');
        playAnalyzing();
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
        }, 950);
      }
    }, 620);
  }

  async function handleSavePng() {
    if (!cardRef.current || exporting) return;
    playShutter();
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

      <main className="mx-auto max-w-6xl px-4 pt-6 space-y-6">
        {/* Page Header */}
        <div className="text-center space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-bold text-pink-600 shadow-sm">
            <Sparkles className="h-3.5 w-3.5" /> 1 คืนในไลฟ์ MeekorMeekor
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
          <section className="glass-card neon-border mx-auto max-w-5xl overflow-hidden rounded-3xl">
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
              <div className="absolute bottom-5 left-5 right-5 text-white">
                <p className="text-xl font-bold drop-shadow sm:text-2xl">
                  พร้อมเข้าห้องไลฟ์หรือยัง, {displayName}? 🐻✨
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
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-400 via-rose-400 to-pink-500 px-8 py-3.5 text-sm font-semibold text-white shadow-neon-pink transition hover:brightness-105 active:scale-95"
                >
                  <Play className="h-4 w-4 fill-white" /> เริ่มจำลอง 1 คืนในไลฟ์เลย!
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

            {/* Split: Cozy Streamer Screen (Left) + Soft Pastel Live Chat (Right) — NEVER unmount image container! */}
            <div className="grid border-b border-pink-100 md:grid-cols-5">
              {/* Left 3 cols: Persistent Streamer Screen (zero flicker!) */}
              <div className="relative flex min-h-[220px] md:min-h-[420px] flex-col justify-between overflow-hidden bg-[#3a1f34] p-4 text-white md:col-span-3 sm:p-7">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/persona/meekor-live.jpg"
                  alt="MeekorMeekor Stream"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2b1326]/95 via-[#2b1326]/45 to-[#2b1326]/40" />

                {/* Top badges */}
                <div className="relative z-10 flex items-center justify-between gap-2 text-xs sm:text-sm">
                  <span className="rounded-full bg-black/50 px-3 py-1 font-semibold backdrop-blur-sm">
                    Kick • MeekorMeekor
                  </span>
                  <span
                    className={`rounded-full bg-pink-500/95 px-3 py-1 font-bold shadow transition-opacity duration-200 ${
                      isTransitioning ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    {currentStage.sceneBadge}
                  </span>
                </div>

                {/* Visual Novel Speech Bubble (Typewriter — smooth text fade, never unmounts!) */}
                <div
                  onClick={() => setTypedChars(currentStage.speech.length)}
                  className={`relative z-10 my-3 sm:my-5 flex cursor-pointer items-start gap-3 transition-all duration-200 ${
                    isTransitioning ? 'translate-y-1 opacity-0' : 'translate-y-0 opacity-100'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/brand/meekor-icon.jpg"
                    alt="MeekorMeekor"
                    className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-2xl border-2 border-pink-300 object-cover shadow-md"
                  />
                  <div className="min-h-[82px] sm:min-h-[92px] flex-1 rounded-2xl rounded-tl-sm bg-white/95 px-4 py-3 sm:px-5 sm:py-3.5 text-meekor-ink shadow-md">
                    <p className="text-xs font-bold text-pink-600">MeekorMeekor (ไมเนอร์)</p>
                    <p className="mt-1 text-sm font-bold leading-relaxed sm:text-lg">
                      {currentStage.speech.slice(0, typedChars)}
                      {typedChars < currentStage.speech.length && (
                        <span className="ml-0.5 inline-block h-4 w-1 animate-pulse bg-pink-400 align-middle" />
                      )}
                    </p>
                  </div>
                </div>

                {/* Narrator Box */}
                <p
                  className={`relative z-10 rounded-xl bg-black/50 px-3.5 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm leading-relaxed text-pink-100 backdrop-blur-sm transition-opacity duration-200 ${
                    isTransitioning ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  {currentStage.narrator}
                </p>
              </div>

              {/* Right 2 cols: Live Chat Box (Staggered Pop-in with Real Community Names!) */}
              <div className="flex flex-col justify-between bg-[#fff9fc] p-4 sm:p-5 md:col-span-2">
                <div>
                  <div className="mb-2.5 sm:mb-3 flex items-center justify-between border-b border-pink-100 pb-2 text-xs font-bold text-pink-600">
                    <span>💬 แชทสดในไลฟ์</span>
                    <span className="text-emerald-600">● Live</span>
                  </div>
                  <div
                    className={`space-y-2 sm:space-y-2.5 text-xs sm:text-sm transition-opacity duration-200 ${
                      isTransitioning ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    {stageChats.slice(0, visibleChatCount).map((ch, idx) => (
                      <div
                        key={`${currentStage.id}-ch-${idx}`}
                        className="animate-vn-chat rounded-xl border border-pink-100 bg-white px-3.5 py-2 shadow-sm"
                      >
                        <span className={`font-bold ${ch.color}`}>{ch.name}:</span>{' '}
                        <span className="text-meekor-ink/85">{ch.text}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* User Reply Pop-In */}
                <div className="mt-3 sm:mt-4">
                  {pendingReply ? (
                    <div className="animate-vn-chat rounded-xl border border-pink-300 bg-pink-100/90 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-pink-800 shadow-sm">
                      🐾 {displayName}: <span className="font-semibold">{pendingReply}</span>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-pink-200 bg-white/70 px-3.5 py-2 text-xs text-pink-400">
                      เลือกคำตอบด้านล่างเพื่อส่งแชท...
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom: 4 Interactive Choices (Uniform Height, Vertically Centered, Zero Remount Flicker!) */}
            <div className="bg-white/95 p-4 sm:p-7 space-y-3.5">
              <div
                className={`flex flex-wrap items-center justify-between gap-2 transition-opacity duration-200 ${
                  isTransitioning ? 'opacity-0' : 'opacity-100'
                }`}
              >
                <p className="text-sm font-bold text-pink-700 sm:text-base">
                  👇 {currentStage.title}
                </p>
                <span className="text-xs text-meekor-ink/55">เลือก 1 ข้อ</span>
              </div>

              <div
                className={`grid auto-rows-fr gap-3 sm:grid-cols-2 transition-all duration-200 ${
                  isTransitioning ? 'translate-y-1 opacity-0' : 'translate-y-0 opacity-100'
                }`}
              >
                {currentStage.choices.map((c, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(pendingReply) || isTransitioning}
                    onClick={() => handlePickChoice(idx)}
                    className="group flex h-full min-h-[72px] w-full items-center gap-3.5 rounded-2xl border border-pink-200 bg-pink-50/35 px-4 py-3.5 sm:px-5 sm:py-4 text-left text-sm font-semibold text-meekor-ink transition hover:-translate-y-0.5 hover:border-pink-400 hover:bg-pink-50 hover:shadow-sm active:scale-[0.99] disabled:opacity-60 sm:text-[15px]"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-rose-400 text-xs font-bold text-white shadow-sm">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="leading-snug">{c.label}</span>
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
            <div className="space-y-6">
              {/* Exportable Result Card */}
              <div
                ref={cardRef}
                className={`mx-auto max-w-lg overflow-hidden rounded-[2rem] border-2 bg-gradient-to-br p-6 sm:p-7 shadow-neon-pink space-y-5 ${persona.cardBg} ${persona.cardBorder}`}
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

                <div className="rounded-2xl border border-pink-200/70 bg-white/80 px-4 py-2.5 text-center text-xs font-semibold text-pink-700">
                  🌍 คุณคือ 1 ใน <strong>{myPct}%</strong> ของชาวแชทที่ได้ฉายา “{persona.title}”
                </div>

                <div className="text-right text-[11px] font-semibold text-pink-500/80">
                  meekormeekor.com
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleSavePng}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-400 via-rose-400 to-pink-500 px-6 py-3 text-xs font-semibold text-white shadow-neon-pink transition hover:brightness-105 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {exporting ? 'กำลังสร้างรูป...' : 'บันทึกการ์ดผลลัพธ์ (PNG)'}
                </button>
                <button
                  type="button"
                  onClick={handleResetToIntro}
                  className="inline-flex items-center gap-1.5 rounded-full border border-pink-300 bg-white px-5 py-3 text-xs font-semibold text-pink-600 hover:bg-pink-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> เล่นใหม่อีกรอบ
                </button>
              </div>
            </div>
          );
        })()}
      </main>
    </div>
  );
}
