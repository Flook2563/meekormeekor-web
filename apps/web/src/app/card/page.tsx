'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { toPng } from 'html-to-image';
import confetti from 'canvas-confetti';
import {
  Download,
  Sparkles,
  Trophy,
  Wand2,
  Gift,
  Heart,
  Crown,
  Smartphone,
  CreditCard,
  Gem
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { playClick, playShake, playVictory } from '@/lib/sfx';

type CardRarity = 'NORMAL' | 'RARE' | 'SR' | 'SSR' | 'SECRET';
type CardAspect = 'standard' | 'story';

interface QuizSummary {
  quizTitle: string;
  score: number;
  rank: number;
  correctCount: number;
  maxStreak: number;
  totalPlayers: number;
}

interface SavedSouvenirCard {
  note: string;
  serialNo: string;
  rarity: CardRarity;
  createdAt: string;
}

type CardStage = 'SEALED' | 'CRAFTING' | 'REVEALED';

const RARITY_CONFIG: Record<
  CardRarity,
  {
    label: string;
    rate: string;
    border: string;
    bg: string;
    badge: string;
    stampColor: string;
    holo: string;
  }
> = {
  NORMAL: {
    label: '🌸 PASTEL PINK',
    rate: 'NORMAL',
    border: 'border-pink-300',
    bg: 'from-[#FFF0F6] via-[#FFFFFF] to-[#FFE6F2]',
    badge: 'border-pink-300 bg-pink-100 text-pink-700',
    stampColor: 'border-pink-300 text-pink-500',
    holo: 'rgba(244, 114, 182, 0.24)'
  },
  RARE: {
    label: '💜 LAVENDER HOLO',
    rate: 'RARE',
    border: 'border-purple-300',
    bg: 'from-[#F5EDFF] via-[#FFFFFF] to-[#FCE7F3]',
    badge: 'border-purple-300 bg-purple-100 text-purple-700',
    stampColor: 'border-purple-300 text-purple-500',
    holo: 'rgba(192, 132, 252, 0.34)'
  },
  SR: {
    label: '🌈 PRISM HOLO',
    rate: 'SR',
    border: 'border-sky-300',
    bg: 'from-[#FFEAF6] via-[#F4F0FF] to-[#E0F7FA]',
    badge: 'border-sky-300 bg-gradient-to-r from-pink-100 via-purple-100 to-sky-100 text-purple-700',
    stampColor: 'border-sky-400 text-sky-600',
    holo: 'rgba(56, 189, 248, 0.35)'
  },
  SSR: {
    label: '👑 GOLDEN VIP',
    rate: 'SSR 5%',
    border: 'border-amber-400',
    bg: 'from-[#FFF8DC] via-[#FFFDF5] to-[#FFE4EE]',
    badge: 'border-amber-400 bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-200 text-amber-900',
    stampColor: 'border-amber-400 text-amber-600',
    holo: 'rgba(250, 204, 21, 0.42)'
  },
  SECRET: {
    label: '💎 SECRET 1% • MYTHIC',
    rate: 'MYTHIC 1%',
    border: 'border-pink-400 ring-4 ring-pink-300/60',
    bg: 'from-[#FFEAF7] via-[#F0F7FF] to-[#FFF5D6]',
    badge:
      'border-pink-400 bg-gradient-to-r from-pink-200 via-sky-100 to-amber-200 text-pink-900',
    stampColor: 'border-pink-500 text-pink-600',
    holo: 'rgba(244, 114, 182, 0.45)'
  }
};

const STICKER_PRESETS = [
  { id: 'ribbon', emoji: '🎀', label: 'โบว์' },
  { id: 'strawberry', emoji: '🍓', label: 'สตรอว์เบอร์รี' },
  { id: 'bear', emoji: '🐻', label: 'หมี' },
  { id: 'cat', emoji: '🐱', label: 'แมว' },
  { id: 'duck', emoji: '🐥', label: 'เป็ด' },
  { id: 'crown', emoji: '👑', label: 'มงกุฎ' },
  { id: 'sparkle', emoji: '✨', label: 'วิ้งๆ' }
] as const;

function rollCardRarity(): CardRarity {
  const r = Math.random() * 100;
  if (r < 1) return 'SECRET';
  if (r < 6) return 'SSR';
  if (r < 18) return 'SR';
  if (r < 46) return 'RARE';
  return 'NORMAL';
}

function getStorageKey(guestId: string) {
  return `meekor_souvenir_card_${guestId}`;
}

export default function SouvenirCardPage() {
  const { guest, settings, socket } = useApp();
  const exportRef = useRef<HTMLDivElement | null>(null);
  const [quizSummary, setQuizSummary] = useState<QuizSummary | null>(null);
  const [downloading, setDownloading] = useState(false);

  const [savedCard, setSavedCard] = useState<SavedSouvenirCard | null>(null);
  const [stage, setStage] = useState<CardStage>('SEALED');
  const [craftingStep, setCraftingStep] = useState(0);
  const [justRevealed, setJustRevealed] = useState(false);

  // Customization controls
  const [sticker, setSticker] = useState<string>('🎀');
  const [aspect, setAspect] = useState<CardAspect>('standard');

  // 3D Tilt + Holographic glare state
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const notesPool =
    settings.streamerThankYouNotes && settings.streamerThankYouNotes.length > 0
      ? settings.streamerThankYouNotes
      : [settings.streamerThankYouNote];

  useEffect(() => {
    if (!guest?.id) {
      setSavedCard(null);
      setStage('SEALED');
      return;
    }
    try {
      const raw = localStorage.getItem(getStorageKey(guest.id));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedSouvenirCard>;
        if (parsed?.note) {
          setSavedCard({
            note: parsed.note,
            serialNo: parsed.serialNo || 'MK-2026-0001',
            rarity: parsed.rarity || 'NORMAL',
            createdAt: parsed.createdAt || new Date().toISOString()
          });
          setStage('REVEALED');
          setJustRevealed(false);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    setSavedCard(null);
    setStage('SEALED');
  }, [guest?.id]);

  useEffect(() => {
    if (!guest?.sessionToken) return;
    apiFetch<{ latestQuiz: QuizSummary | null }>('/api/guest/me', {
      guestToken: guest.sessionToken
    })
      .then((data) => setQuizSummary(data.latestQuiz))
      .catch(() => {});
  }, [guest?.sessionToken]);

  function handleCreateCard() {
    if (!guest?.id || stage !== 'SEALED') return;
    setStage('CRAFTING');
    setCraftingStep(0);
    playShake();
    const shakeLoop = setInterval(() => playShake(), 360);

    const t1 = setTimeout(() => setCraftingStep(1), 850);
    const t2 = setTimeout(() => setCraftingStep(2), 1650);
    const t3 = setTimeout(() => {
      clearInterval(shakeLoop);
      const pickedNote =
        notesPool[Math.floor(Math.random() * notesPool.length)] ?? settings.streamerThankYouNote;
      const serialNum = String(Math.floor(1000 + Math.random() * 9000));
      const rarity = rollCardRarity();
      const newCard: SavedSouvenirCard = {
        note: pickedNote,
        serialNo: `MK-2026-${serialNum}`,
        rarity,
        createdAt: new Date().toISOString()
      };

      try {
        localStorage.setItem(getStorageKey(guest.id), JSON.stringify(newCard));
      } catch {
        // ignore
      }

      setSavedCard(newCard);
      setJustRevealed(true);
      setStage('REVEALED');
      playVictory();

      confetti({
        particleCount: rarity === 'SECRET' ? 200 : rarity === 'SSR' ? 160 : rarity === 'SR' ? 120 : 90,
        spread: rarity === 'SECRET' ? 110 : 85,
        origin: { y: 0.6 },
        colors:
          rarity === 'SECRET'
            ? ['#F472B6', '#38BDF8', '#FACC15', '#C084FC', '#FFFFFF']
            : rarity === 'SSR'
              ? ['#FACC15', '#FDE68A', '#F472B6', '#FFFFFF']
              : ['#F472B6', '#FBCFE8', '#C084FC', '#FDE68A', '#FFFFFF']
      });
      if (rarity === 'SECRET') {
        socket?.emit('jackpot:cardSecret');
        setTimeout(() => {
          confetti({
            particleCount: 150,
            spread: 120,
            origin: { y: 0.45 },
            colors: ['#F472B6', '#38BDF8', '#FACC15', '#FFFFFF']
          });
        }, 380);
      }
    }, 2400);

    return () => {
      clearInterval(shakeLoop);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 16;
    const rx = (0.5 - py) * 14;
    setTilt({ rx, ry, gx: Math.round(px * 100), gy: Math.round(py * 100), active: true });
  }

  function handlePointerLeave() {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  }

  async function handleDownload() {
    if (!exportRef.current) return;
    setDownloading(true);
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
    await new Promise((r) => setTimeout(r, 80));
    try {
      const dataUrl = await toPng(exportRef.current, { pixelRatio: 2, cacheBust: true });
      const link = document.createElement('a');
      link.download = `meekormeekor-${aspect}-${guest?.displayName || 'viewer'}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  }

  const craftingMessages = [
    'กำลังแกะซองการ์ดที่ระลึก... 💌',
    'กำลังสุ่มเกรดการ์ด & ข้อความลับ... ✨',
    'กำลังประทับตรา Official Meekor Pass... 💖'
  ];

  const rarityStyle = savedCard ? RARITY_CONFIG[savedCard.rarity] : RARITY_CONFIG.NORMAL;

  const barcodeBars = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1];

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-2xl px-4 pt-8 space-y-6 text-center">
        <div>
          <h1 className="text-3xl font-extrabold text-pink-700">
            🎫 การ์ดที่ระลึกส่งท้ายปี 2026
          </h1>
          <p className="mt-1 text-sm text-meekor-ink/75">
            {stage === 'REVEALED'
              ? 'ขยับเมาส์ดูแสงโฮโลแกรม 3D ตกแต่งสติกเกอร์ แล้วกดเซฟไปอวดได้เลย!'
              : 'ลุ้นสุ่มเกรดการ์ด (Normal / Rare / SR / SSR 5% / SECRET 1%) + ข้อความลับ 1 คน 1 ใบ!'}
          </p>
        </div>

        {!guest ? (
          <div className="glass-card rounded-3xl p-8">
            <p className="text-sm text-meekor-ink/80">ตั้งชื่อเล่นก่อนรับการ์ดที่ระลึกนะ 🐻</p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-sm font-bold text-white shadow-neon-pink"
            >
              ไปตั้งชื่อที่หน้าแรก
            </Link>
          </div>
        ) : stage === 'SEALED' ? (
          <div className="flex justify-center pt-2">
            <div className="glass-card neon-border relative w-full max-w-md overflow-hidden rounded-[2rem] p-8 text-center">
              <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-pink-200/70 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-10 -left-10 h-44 w-44 rounded-full bg-purple-200/60 blur-3xl" />

              <div className="relative z-10 flex flex-col items-center space-y-5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-[11px] font-bold text-pink-600">
                  <Sparkles className="h-3.5 w-3.5" /> VIP PHOTOCARD PACK • 2026
                </span>

                <div className="animate-envelope-float relative flex h-40 w-40 items-center justify-center rounded-[2rem] border-2 border-pink-300 bg-gradient-to-br from-pink-100 via-white to-purple-100 shadow-neon-pink">
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-rose-400 text-white shadow-md">
                      <Gift className="h-9 w-9" />
                    </div>
                    <span className="text-xs font-extrabold tracking-widest text-pink-500">
                      FOR {guest.displayName.slice(0, 12).toUpperCase()}
                    </span>
                  </div>
                  <Heart className="absolute -right-2 -top-2 h-7 w-7 fill-pink-400 text-pink-400 drop-shadow" />
                  <Sparkles className="absolute -bottom-2 -left-2 h-6 w-6 text-amber-400" />
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-2xl font-extrabold text-pink-700">
                    ซองการ์ด VIP ของคุณมาถึงแล้ว 💌
                  </h2>
                  <p className="text-xs leading-relaxed text-meekor-ink/75">
                    ข้างในสุ่มเกรดการ์ดโฮโลแกรม + ข้อความลับจาก MeekorMeekor
                    <br />
                    สำหรับคุณ <strong className="text-pink-600">{guest.displayName}</strong> โดยเฉพาะ!
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCreateCard}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-400 via-rose-400 to-purple-400 px-6 py-4 text-base font-bold text-white shadow-neon-pink transition hover:scale-[1.02] hover:brightness-105 active:scale-95"
                >
                  <Wand2 className="h-5 w-5" />
                  แกะซองสร้างการ์ดของคุณ ✨
                </button>
              </div>
            </div>
          </div>
        ) : stage === 'CRAFTING' ? (
          <div className="flex justify-center pt-4">
            <div className="glass-card neon-border relative flex w-full max-w-md flex-col items-center justify-center overflow-hidden rounded-[2rem] px-8 py-14 text-center">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-pink-100/60 via-white/40 to-purple-100/60 animate-pulse" />
              <div className="relative z-10 flex flex-col items-center space-y-6">
                <div className="animate-card-shake flex h-36 w-36 items-center justify-center rounded-3xl border-2 border-pink-300 bg-gradient-to-br from-pink-400 to-purple-400 text-white shadow-neon-pink">
                  <Sparkles className="h-14 w-14 animate-spin" style={{ animationDuration: '2.5s' }} />
                </div>
                <div className="space-y-2">
                  <p className="text-lg font-extrabold text-pink-700">
                    {craftingMessages[craftingStep]}
                  </p>
                  <div className="mx-auto h-2 w-56 overflow-hidden rounded-full bg-pink-100">
                    <div
                      style={{ width: `${(craftingStep + 1) * 33.3}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-pink-400 to-purple-400 transition-all duration-700"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          savedCard && (
            <div className="space-y-5">
              {savedCard.rarity === 'SECRET' && (
                <div className="mx-auto max-w-md rounded-2xl border-2 border-pink-300 bg-gradient-to-r from-pink-100 via-sky-50 to-amber-100 px-4 py-2.5 text-xs font-extrabold text-pink-700 shadow-neon-pink">
                  🎉 แจ็คพอตแตก! คุณคือผู้โชคดี 1% ที่ได้การ์ด MYTHIC SECRET!! 💎
                </div>
              )}

              {/* Aspect Ratio Switcher: Standard (Discord/X) vs 9:16 (IG Story) */}
              <div className="inline-flex items-center gap-1.5 rounded-2xl border border-pink-200 bg-white/90 p-1.5 shadow-sm">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setAspect('standard');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    aspect === 'standard'
                      ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                      : 'text-meekor-ink/70 hover:bg-pink-50'
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5" /> การ์ดปกติ (Discord / X)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setAspect('story');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    aspect === 'story'
                      ? 'bg-gradient-to-r from-pink-400 to-purple-400 text-white shadow-sm'
                      : 'text-meekor-ink/70 hover:bg-pink-50'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" /> แนวตั้ง IG Story (9:16)
                </button>
              </div>

              {/* 3D Tilt Wrapper + Export Container */}
              <div
                className={`flex justify-center ${justRevealed ? 'animate-card-reveal' : ''}`}
                style={{ perspective: '1100px' }}
              >
                <div
                  ref={exportRef}
                  onPointerMove={handlePointerMove}
                  onPointerLeave={handlePointerLeave}
                  style={{
                    transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                    transition: tilt.active ? 'transform 80ms ease-out' : 'transform 400ms ease-out'
                  }}
                  className={
                    aspect === 'story'
                      ? 'relative flex w-full max-w-[380px] aspect-[9/16] flex-col items-center justify-between overflow-hidden rounded-[2rem] bg-gradient-to-b from-[#FFE5F1] via-[#FFF6FA] to-[#F3E8FF] p-5 shadow-neon-pink'
                      : 'w-full max-w-md'
                  }
                >
                  {aspect === 'story' && (
                    <div className="z-10 flex w-full items-center justify-between px-2 pt-1 text-[11px] font-extrabold text-pink-600">
                      <span>✨ MEEKORMEEKOR 2026</span>
                      <span>{sticker} VIP PASS</span>
                    </div>
                  )}

                  {/* The VIP Collectible Ticket Card */}
                  <div
                    className={`relative w-full overflow-hidden rounded-3xl border-2 bg-gradient-to-br p-6 text-left shadow-neon-pink ${rarityStyle.border} ${rarityStyle.bg}`}
                  >
                    {/* Dynamic Holographic Glare Layer */}
                    <div
                      className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                      style={{
                        opacity: tilt.active ? 1 : savedCard.rarity === 'SECRET' ? 0.65 : 0.45,
                        background:
                          savedCard.rarity === 'SECRET'
                            ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(244,114,182,0.42), rgba(56,189,248,0.28) 32%, rgba(250,204,21,0.26) 55%, transparent 72%)`
                            : `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, ${rarityStyle.holo}, transparent 58%)`
                      }}
                    />

                    {/* Corner Stickers */}
                    <span className="pointer-events-none absolute right-3 top-2.5 text-2xl drop-shadow-sm select-none">
                      {sticker}
                    </span>
                    <span className="pointer-events-none absolute bottom-16 right-4 text-lg opacity-80 select-none">
                      {sticker}
                    </span>

                    {/* Ticket Side Notches */}
                    <div className="pointer-events-none absolute -left-3.5 bottom-[62px] h-7 w-7 rounded-full border-r-2 border-pink-200 bg-[#FFF4F8]" />
                    <div className="pointer-events-none absolute -right-3.5 bottom-[62px] h-7 w-7 rounded-full border-l-2 border-pink-200 bg-[#FFF4F8]" />

                    <div className="relative z-10 space-y-4">
                      {/* Top Header: Pass Badge + Rarity Pill */}
                      <div className="flex flex-wrap items-center gap-2 pr-8">
                        <span className="rounded-full border border-pink-300 bg-white/90 px-3 py-1 text-[10px] font-extrabold tracking-wider text-pink-700 shadow-sm">
                          OFFICIAL MEEKOR PASS • 2026
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black shadow-sm ${rarityStyle.badge}`}
                        >
                          {savedCard.rarity === 'SSR' && <Crown className="h-3 w-3" />}
                          {savedCard.rarity === 'SECRET' && <Gem className="h-3 w-3" />}
                          {rarityStyle.label}
                        </span>
                      </div>

                      {/* Holder Name + Certified Stamp */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-pink-500">
                            ชาวแชท MeekorMeekor
                          </p>
                          <h2 className="mt-0.5 truncate text-3xl font-extrabold text-pink-700">
                            🐾 {guest.displayName}
                          </h2>
                        </div>

                        {/* Circular Certified Stamp */}
                        <div
                          className={`flex h-16 w-16 shrink-0 -rotate-12 flex-col items-center justify-center rounded-full border-2 border-dashed bg-white/60 text-center leading-tight ${rarityStyle.stampColor}`}
                        >
                          <span className="text-[8px] font-black tracking-widest">CERTIFIED</span>
                          <span className="text-[10px] font-black">2026</span>
                          <span className="text-[8px] font-bold">{rarityStyle.rate}</span>
                        </div>
                      </div>

                      {/* Event Title Banner */}
                      <div className="rounded-2xl border border-pink-200/90 bg-white/85 px-3.5 py-2.5 text-xs font-bold text-pink-700 shadow-sm">
                        🎉 ผู้ร่วมงาน {settings.eventTitle}
                      </div>

                      {/* Optional Quiz Summary if played */}
                      {quizSummary && (
                        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-pink-200 bg-white/85 p-3.5 shadow-sm">
                          <div>
                            <p className="text-[10px] text-meekor-ink/60">อันดับ Live Quiz</p>
                            <p className="flex items-center gap-1 text-xl font-black text-amber-500">
                              <Trophy className="h-4 w-4" /> #{quizSummary.rank}
                            </p>
                            <p className="text-[10px] text-meekor-ink/50">
                              จาก {quizSummary.totalPlayers.toLocaleString()} คน
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-meekor-ink/60">คะแนนรวม</p>
                            <p className="text-xl font-black text-pink-500">
                              {quizSummary.score.toLocaleString()}
                            </p>
                            <p className="text-[10px] text-meekor-ink/50">
                              ตอบถูก {quizSummary.correctCount} ข้อ
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Special Message Box */}
                      <div className="flex items-start gap-3 rounded-2xl border border-pink-200 bg-pink-50/90 p-3.5">
                        <img
                          src="/images/brand/meekor-icon.jpg"
                          alt="MeekorMeekor"
                          className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-pink-300"
                        />
                        <div>
                          <p className="text-[11px] font-bold text-pink-600">
                            ข้อความพิเศษจาก MeekorMeekor:
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-meekor-ink">
                            “{savedCard.note}”
                          </p>
                        </div>
                      </div>

                      {/* Ticket Perforation Line */}
                      <div className="border-t-2 border-dashed border-pink-200/90 pt-3">
                        <div className="flex items-end justify-between gap-3">
                          {/* Cute Barcode + Serial */}
                          <div className="space-y-1">
                            <div className="flex h-6 items-end gap-[2px]">
                              {barcodeBars.map((w, i) => (
                                <span
                                  key={i}
                                  style={{ width: `${w * 1.5}px` }}
                                  className="h-full rounded-sm bg-pink-400/75"
                                />
                              ))}
                            </div>
                            <p className="text-[10px] font-bold tracking-widest text-pink-500">
                              #{savedCard.serialNo}
                            </p>
                          </div>

                          {/* Handwritten-style Signature */}
                          <div className="text-right">
                            <p className="font-serif text-base italic font-bold text-pink-600">
                              MeekorMeekor ♥
                            </p>
                            <p className="text-[9px] font-semibold text-pink-400">
                              Kick & TikTok • #MeekorMeekor2026
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {aspect === 'story' && (
                    <div className="z-10 pb-1 text-center text-[11px] font-bold text-pink-500">
                      meekormeekor.com • Year-End 2026 💖
                    </div>
                  )}
                </div>
              </div>

              {/* Corner Sticker Picker */}
              <div className="glass-card mx-auto inline-flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5">
                <span className="mr-1 text-xs font-bold text-pink-600">สติกเกอร์มุมการ์ด:</span>
                {STICKER_PRESETS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    title={s.label}
                    onClick={() => {
                      playClick();
                      setSticker(s.emoji);
                    }}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border text-lg transition ${
                      sticker === s.emoji
                        ? 'scale-110 border-pink-400 bg-pink-100 shadow-sm'
                        : 'border-pink-200 bg-white hover:bg-pink-50'
                    }`}
                  >
                    {s.emoji}
                  </button>
                ))}
              </div>

              {/* Download Button */}
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-400 via-rose-400 to-purple-400 px-8 py-3.5 text-sm font-bold text-white shadow-neon-pink transition hover:brightness-105 active:scale-95 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {downloading
                    ? 'กำลังสร้างรูปการ์ด...'
                    : aspect === 'story'
                      ? 'บันทึกรูปลง IG Story (9:16 PNG)'
                      : 'บันทึกรูปการ์ดของคุณ (PNG)'}
                </button>
                <p className="text-[11px] text-meekor-ink/55">
                  เกรดการ์ดและข้อความถูกบันทึกไว้ให้คุณแล้ว กลับมาเปิดดูเมื่อไหร่ก็จะเป็นใบเดิม ✨
                </p>
              </div>
            </div>
          )
        )}
      </main>
    </div>
  );
}
