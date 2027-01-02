'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Play,
  ArrowLeft,
  Download,
  RotateCcw,
  Users,
  BookOpen,
  X
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { toPng } from 'html-to-image';
import type { PersonaStatsResponse, WallMessage } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { BRAND } from '@/lib/brand';
import { apiFetch } from '@/lib/api';
import {
  PERSONAS,
  PERSONA_LIST,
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

const SAVED_RESULT_KEY = 'meekor_persona_saved_result_v1';

function PersonaRadarChart({ stats }: { stats: PersonaStatAxes }) {
  const cx = 160;
  const cy = 118;
  const r = 68;

  const diamondPoints = (scale: number) =>
    [
      `${cx},${cy - r * scale}`,
      `${cx + r * scale},${cy}`,
      `${cx},${cy + r * scale}`,
      `${cx - r * scale},${cy}`
    ].join(' ');

  const pTop = { x: cx, y: cy - r * (stats.chaos / 100) };
  const pRight = { x: cx + r * (stats.support / 100), y: cy };
  const pBottom = { x: cx, y: cy + r * (stats.stealth / 100) };
  const pLeft = { x: cx - r * (stats.speed / 100), y: cy };

  const statPoly = `${pTop.x},${pTop.y} ${pRight.x},${pRight.y} ${pBottom.x},${pBottom.y} ${pLeft.x},${pLeft.y}`;

  return (
    <svg viewBox="0 0 320 236" className="mx-auto h-auto w-full select-none">
      {/* Concentric MMO diamond rings */}
      {[1, 0.75, 0.5, 0.25].map((scale) => (
        <polygon
          key={scale}
          points={diamondPoints(scale)}
          fill={scale === 1 ? 'rgba(255,244,248,0.85)' : 'none'}
          stroke="#FBCFE8"
          strokeWidth={scale === 1 ? 1.6 : 1}
        />
      ))}
      {/* Cross axes */}
      <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} stroke="#F9A8D4" strokeWidth="1" strokeDasharray="3 3" />
      <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke="#F9A8D4" strokeWidth="1" strokeDasharray="3 3" />

      {/* Stat Filled Area */}
      <polygon
        points={statPoly}
        fill="rgba(244, 114, 182, 0.34)"
        stroke="#EC4899"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Vertex Dots */}
      {[pTop, pRight, pBottom, pLeft].map((pt, i) => (
        <circle key={i} cx={pt.x} cy={pt.y} r="4.5" fill="#EC4899" stroke="#FFFFFF" strokeWidth="1.8" />
      ))}

      {/* Axis Labels (generous left/right margin so Thai text never clips!) */}
      <text x={cx} y={24} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#BE185D">
        😈 ความป่วน {stats.chaos}%
      </text>
      <text x={cx + r + 10} y={cy - 4} textAnchor="start" fontSize="11.5" fontWeight="700" fill="#E11D48">
        💖 ซัพพอร์ต
      </text>
      <text x={cx + r + 10} y={cy + 12} textAnchor="start" fontSize="11.5" fontWeight="700" fill="#E11D48">
        {stats.support}%
      </text>
      <text x={cx} y={cy + r + 24} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#7E22CE">
        👀 สายซุ่ม {stats.stealth}%
      </text>
      <text x={cx - r - 10} y={cy - 4} textAnchor="end" fontSize="11.5" fontWeight="700" fill="#D97706">
        ⚡ ความไว
      </text>
      <text x={cx - r - 10} y={cy + 12} textAnchor="end" fontSize="11.5" fontWeight="700" fill="#D97706">
        {stats.speed}%
      </text>
    </svg>
  );
}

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
  const [choiceOrders, setChoiceOrders] = useState<number[][]>(() =>
    PERSONA_STAGES.map((st) => st.choices.map((_, idx) => idx))
  );
  const [pendingReply, setPendingReply] = useState<string | null>(null);
  const [result, setResult] = useState<{ persona: PersonaDef; stats: PersonaStatAxes } | null>(
    null
  );
  const [globalStats, setGlobalStats] = useState<PersonaStatsResponse | null>(null);
  const [exporting, setExporting] = useState(false);
  const [showDiscoveryBook, setShowDiscoveryBook] = useState(false);
  const [communityNames, setCommunityNames] = useState<string[]>([]);
  const [typedChars, setTypedChars] = useState(0);
  const [visibleChatCount, setVisibleChatCount] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  // Restore saved result when returning from another page (unless user clicks Play Again)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_RESULT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        personaId?: string;
        stats?: PersonaStatAxes;
        guestId?: string | null;
      };
      if (parsed.guestId && guest?.id && parsed.guestId !== guest.id) return;
      const found = parsed.personaId
        ? PERSONAS[parsed.personaId as keyof typeof PERSONAS]
        : undefined;
      if (found && parsed.stats) {
        setResult({ persona: found, stats: parsed.stats });
        setPhase('result');
      }
    } catch {
      // ignore
    }
  }, [guest?.id]);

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

  const discoveredCount = useMemo(() => {
    const counts = globalStats?.counts ?? {};
    return PERSONA_LIST.filter((p) => (counts[p.id] ?? 0) > 0).length;
  }, [globalStats]);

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

  function buildShuffledOrders(): number[][] {
    return PERSONA_STAGES.map((st) => {
      const order = st.choices.map((_, idx) => idx);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      return order;
    });
  }

  function handleStart() {
    playSendSuccess();
    setStageIdx(0);
    setAnswers([]);
    setChoiceOrders(buildShuffledOrders());
    setPendingReply(null);
    setResult(null);
    setPhase('playing');
  }

  function handleResetToIntro() {
    playClick();
    try {
      localStorage.removeItem(SAVED_RESULT_KEY);
    } catch {
      // ignore
    }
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
        try {
          localStorage.setItem(
            SAVED_RESULT_KEY,
            JSON.stringify({
              personaId: computed.persona.id,
              stats: computed.stats,
              guestId: guest?.id ?? null
            })
          );
        } catch {
          // ignore
        }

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
    const node = cardRef.current;
    if (!node || exporting) return;
    playShutter();
    setExporting(true);
    try {
      const dataUrl = await toPng(node, {
        cacheBust: true,
        pixelRatio: 2,
        width: node.offsetWidth,
        height: node.offsetHeight,
        backgroundColor: '#FFF4F8',
        style: {
          margin: '0',
          transform: 'none'
        }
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
            <Sparkles className="h-3.5 w-3.5" /> 1 คืนในไลฟ์ {BRAND.name}
          </span>
          <h1 className="text-2xl font-bold text-pink-700 sm:text-3xl">
            🎭 คุณคือชาวแชทสายไหน?
          </h1>
          <p className="text-xs text-meekor-ink/70 sm:text-sm">
            จำลองสถานการณ์จริง 1 คืนในไลฟ์ {BRAND.name} แล้วมาดูกันว่าคุณเป็นชาวแชทสายไหน!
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
                {globalStats && globalStats.totalPlayers > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setShowDiscoveryBook(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-5 py-3.5 text-xs font-bold text-purple-700 shadow-sm transition hover:bg-purple-100"
                  >
                    <BookOpen className="h-4 w-4" />
                    ชาวแชทค้นพบแล้ว {discoveredCount} / {PERSONA_LIST.length}
                  </button>
                )}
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
                    Kick • {BRAND.name}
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
                    src={BRAND.avatar}
                    alt={BRAND.name}
                    className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-2xl border-2 border-pink-300 object-cover shadow-md"
                  />
                  <div className="min-h-[82px] sm:min-h-[92px] flex-1 rounded-2xl rounded-tl-sm bg-white/95 px-4 py-3 sm:px-5 sm:py-3.5 text-meekor-ink shadow-md">
                    <p className="text-xs font-bold text-pink-600">{BRAND.name} ({BRAND.hostName})</p>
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
                {(choiceOrders[stageIdx] ?? currentStage.choices.map((_, i) => i)).map(
                  (origIdx, displayIdx) => {
                    const c = currentStage.choices[origIdx];
                    if (!c) return null;
                    return (
                      <button
                        key={displayIdx}
                        type="button"
                        disabled={Boolean(pendingReply) || isTransitioning}
                        onClick={() => handlePickChoice(origIdx)}
                        className="group flex h-full min-h-[72px] w-full items-center gap-3.5 rounded-2xl border border-pink-200 bg-pink-50/35 px-4 py-3.5 sm:px-5 sm:py-4 text-left text-sm font-semibold text-meekor-ink transition hover:-translate-y-0.5 hover:border-pink-400 hover:bg-pink-50 hover:shadow-sm active:scale-[0.99] disabled:opacity-60 sm:text-[15px]"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-rose-400 text-xs font-bold text-white shadow-sm">
                          {String.fromCharCode(65 + displayIdx)}
                        </span>
                        <span className="leading-snug">{c.label}</span>
                      </button>
                    );
                  }
                )}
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
          const maxCount = Math.max(
            1,
            ...PERSONA_LIST.map((p) => globalStats?.counts?.[p.id] ?? 0)
          );
          const rarityTag =
            total >= 5 && myPct <= 8
              ? { label: '💎 สายหายากประจำช่อง', cls: 'bg-amber-400/90 text-amber-950' }
              : total >= 3 && myCount >= maxCount
                ? { label: '🔥 สายยอดฮิตของช่อง', cls: 'bg-rose-500/90 text-white' }
                : myPct <= 20
                  ? { label: '✨ สายเฉพาะตัว', cls: 'bg-purple-500/90 text-white' }
                  : { label: '🌟 สายขวัญใจแชท', cls: 'bg-pink-500/90 text-white' };

          return (
            <div className="space-y-6">
              {/* Outer Centering Wrapper (NO ref here so toPng never shifts right!) */}
              <div className="mx-auto w-full max-w-2xl">
                <div ref={cardRef} className="w-full rounded-[2.2rem] bg-[#FFF4F8] p-2.5 sm:p-3">
                  {/* Collectible RPG Character Card */}
                  <div
                    className={`overflow-hidden rounded-[1.8rem] border-2 bg-gradient-to-br shadow-neon-pink ${persona.cardBg} ${persona.cardBorder}`}
                  >
                    {/* Top Artwork Window (4:3 on mobile so text never covers chibi face, 16:10 on desktop) */}
                    <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden bg-pink-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={persona.imageUrl}
                        alt={persona.title}
                        className="h-full w-full object-cover"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2d1326]/90 via-[#2d1326]/15 to-black/25" />

                      {/* Top Corner Pills (Always 1 crisp line on mobile!) */}
                      <div className="absolute inset-x-3 top-2.5 sm:inset-x-4 sm:top-4 flex items-center justify-between gap-2 font-bold">
                        <span className="whitespace-nowrap rounded-full bg-white/90 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-xs text-pink-700 shadow-sm backdrop-blur-sm">
                          MEEKOR PERSONA • 2026
                        </span>
                        <span className="max-w-[125px] sm:max-w-[180px] truncate whitespace-nowrap rounded-full bg-pink-500/90 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-xs text-white shadow-sm backdrop-blur-sm">
                          🐾 {displayName}
                        </span>
                      </div>

                      {/* Bottom Title Banner Overlay (Compact on mobile so chibi face stays clear!) */}
                      <div className="absolute inset-x-3.5 bottom-2.5 sm:inset-x-5 sm:bottom-4 flex flex-wrap items-end justify-between gap-1.5 sm:gap-2 text-white">
                        <div className="min-w-0">
                          <p className="text-[10px] sm:text-xs font-semibold text-pink-200 drop-shadow">
                            ฉายาชาวแชทของคุณคือ...
                          </p>
                          <h2 className="mt-0.5 text-lg sm:text-3xl font-bold leading-tight tracking-tight drop-shadow">
                            {persona.emoji} {persona.title}
                          </h2>
                          <p className="text-[11px] sm:text-xs font-medium text-pink-100/95 drop-shadow">
                            {persona.subtitle}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`whitespace-nowrap rounded-full px-2.5 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-xs font-bold shadow-sm ${rarityTag.cls}`}
                          >
                            {rarityTag.label}
                          </span>
                          <span className="whitespace-nowrap rounded-full border border-white/30 bg-black/45 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-xs font-semibold text-pink-100 backdrop-blur-sm">
                            🌍 1 ใน {myPct}% ของชาวแชท
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom RPG Status Body (2 Columns: Left MMO Radar Chart | Right Lore & Quote) */}
                    <div className="grid items-center gap-4 p-5 sm:grid-cols-12 sm:p-6">
                      {/* Left 6 cols: SVG MMO 4-Axis Radar Chart */}
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-pink-200/80 bg-white/85 p-3 sm:col-span-6">
                        <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-pink-500">
                          ✦ Chat Stat Radar
                        </p>
                        <PersonaRadarChart stats={stats} />
                      </div>

                      {/* Right 6 cols: Description, Catchphrase, Buddy */}
                      <div className="flex h-full flex-col justify-between space-y-3 sm:col-span-6">
                        <div className="space-y-2.5">
                          <div className="rounded-2xl border border-pink-200/80 bg-white/90 p-3.5">
                            <p className="text-[11px] font-bold text-pink-500">นิสัยประจำไลฟ์</p>
                            <p className="mt-1 text-xs leading-relaxed text-meekor-ink/85 sm:text-sm">
                              {persona.description}
                            </p>
                          </div>

                          <div className="rounded-2xl border border-pink-200/80 bg-pink-50/90 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-pink-700">
                            {persona.catchphrase}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between rounded-2xl border border-pink-200/70 bg-white/90 px-3.5 py-2.5 text-xs">
                            <span className="font-medium text-meekor-ink/70">🤝 คู่หูในแชท:</span>
                            <span className="font-bold text-pink-700">
                              {buddy.emoji} {buddy.title}
                            </span>
                          </div>
                          <div className="flex items-center justify-between px-1 text-[11px] font-semibold text-pink-600/85">
                            <span>{BRAND.hashtag}</span>
                            <span>{BRAND.domain}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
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
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setShowDiscoveryBook(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-5 py-3 text-xs font-bold text-purple-700 shadow-sm hover:bg-purple-100"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  🌍 ชาวแชทค้นพบแล้ว {discoveredCount} / {PERSONA_LIST.length}
                </button>
              </div>
            </div>
          );
        })()}
      </main>

      {/* Community Co-op Discovery Book Modal */}
      {showDiscoveryBook && (
        <div
          onClick={() => setShowDiscoveryBook(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/45 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[86vh] w-full max-w-3xl overflow-y-auto rounded-3xl border-2 border-pink-300 bg-white p-5 sm:p-6 shadow-neon-pink space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowDiscoveryBook(false)}
              className="absolute right-4 top-4 rounded-full bg-pink-50 p-2 text-pink-600 hover:bg-pink-100"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="pr-10 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-pink-700">
                  🌍 สมุดค้นพบฉายาร่วมกันทั้งแชท
                </h2>
                <span className="rounded-full bg-pink-100 px-3 py-0.5 text-xs font-bold text-pink-700">
                  ปลดล็อกแล้ว {discoveredCount} / {PERSONA_LIST.length} ฉายา
                </span>
              </div>
              <p className="text-xs text-meekor-ink/65">
                ปลดล็อกร่วมกันทั้งเว็บ! ฉายาไหนที่ยังไม่มีชาวแชทคนไหนสุ่มได้ จะยังเป็นเงาดำปริศนา ❓
              </p>
            </div>

            {/* Co-op Progress Bar */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-pink-100">
              <div
                style={{ width: `${Math.round((discoveredCount / PERSONA_LIST.length) * 100)}%` }}
                className="h-full rounded-full bg-gradient-to-r from-pink-400 via-rose-400 to-purple-400 transition-all duration-500"
              />
            </div>

            {/* 10-Card Co-op Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {PERSONA_LIST.map((p, idx) => {
                const count = globalStats?.counts?.[p.id] ?? 0;
                const total = Math.max(1, globalStats?.totalPlayers ?? 1);
                const pct = Math.round((count / total) * 100);
                const unlocked = count > 0;
                const isMine = result?.persona.id === p.id;

                return (
                  <div
                    key={p.id}
                    className={`overflow-hidden rounded-2xl border transition ${
                      isMine
                        ? 'border-amber-400 bg-amber-50/70 ring-2 ring-amber-200 shadow-sm'
                        : unlocked
                          ? 'border-pink-200 bg-white shadow-sm'
                          : 'border-pink-100 bg-pink-50/50'
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-pink-100/60">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.imageUrl}
                        alt={unlocked ? p.title : '???'}
                        className={`h-full w-full object-cover ${
                          unlocked ? '' : 'brightness-0 opacity-20 blur-[1px]'
                        }`}
                      />
                      {isMine ? (
                        <span className="absolute right-1.5 top-1.5 rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-black text-amber-950 shadow">
                          ⭐ คุณ
                        </span>
                      ) : unlocked ? (
                        <span className="absolute right-1.5 top-1.5 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold text-white shadow">
                          ✓
                        </span>
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-2xl opacity-50">❓</span>
                        </div>
                      )}
                    </div>
                    <div className="p-2 text-center space-y-0.5">
                      <p
                        className={`truncate text-[11px] font-bold ${
                          unlocked ? 'text-pink-700' : 'text-meekor-ink/40'
                        }`}
                      >
                        {unlocked ? `${p.emoji} ${p.title}` : `#${idx + 1} ???`}
                      </p>
                      <p className="text-[10px] font-semibold text-meekor-ink/55">
                        {unlocked
                          ? `${count.toLocaleString()} คน (${pct}%)`
                          : 'ยังไม่มีใครค้นพบ'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
