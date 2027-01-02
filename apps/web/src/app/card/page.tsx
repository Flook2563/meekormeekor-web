'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { toPng } from 'html-to-image';
import { QRCodeSVG } from 'qrcode.react';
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
  Gem,
  RotateCw,
  BookOpen,
  X,
  Moon,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { BRAND } from '@/lib/brand';
import { apiFetch } from '@/lib/api';
import { PERSONAS, type PersonaDef } from '@/lib/personaData';
import type { PersonaStatsResponse } from '@meekor/shared';
import { playClick, playDrawDot, playShake, playVictory } from '@/lib/sfx';

type CardRarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'SR' | 'UR' | 'SSR' | 'SECRET';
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
  scratched?: boolean;
  createdAt: string;
}

type CardStage = 'SEALED' | 'CRAFTING' | 'REVEALED';

interface RarityVisualConfig {
  label: string;
  rateText: string;
  rateShort: string;
  desc: string;
  dark?: boolean;
  shimmer?: boolean;
  prismGlow?: boolean;
  doubleFrame?: boolean;
  border: string;
  bg: string;
  badge: string;
  stampColor: string;
  passPill: string;
  titleColor: string;
  subColor: string;
  boxCls: string;
  noteBoxCls: string;
  barcodeColor: string;
  qrColor: string;
  holo: string;
  patternCss: string;
}

const RARITY_ORDER: CardRarity[] = ['COMMON', 'UNCOMMON', 'RARE', 'SR', 'UR', 'SSR', 'SECRET'];

const RARITY_CONFIG: Record<CardRarity, RarityVisualConfig> = {
  COMMON: {
    label: '🌸 STRAWBERRY MILK',
    rateText: '38%',
    rateShort: 'COMMON',
    desc: 'ชมพูนมเย็นพาสเทลละมุน พร้อมลายจุด Polka Dot',
    border: 'border-pink-300',
    bg: 'from-[#FFF0F6] via-[#FFFFFF] to-[#FFE4F0]',
    badge: 'border-pink-300 bg-pink-100 text-pink-700',
    stampColor: 'border-pink-300 text-pink-500 bg-white/70',
    passPill: 'border-pink-300 bg-white/90 text-pink-700',
    titleColor: 'text-pink-700',
    subColor: 'text-pink-500',
    boxCls: 'border-pink-200/90 bg-white/85 text-pink-700',
    noteBoxCls: 'border-pink-200 bg-pink-50/90 text-meekor-ink',
    barcodeColor: 'bg-pink-400/75',
    qrColor: '#BE185D',
    holo: 'rgba(244, 114, 182, 0.24)',
    patternCss:
      'radial-gradient(rgba(244, 114, 182, 0.14) 1.5px, transparent 1.5px) 0 0 / 18px 18px'
  },
  UNCOMMON: {
    label: '🍑 PEACH & MINT',
    rateText: '25%',
    rateShort: 'UNCOMMON',
    desc: 'พาสเทลพีช-มิ้นต์สดใส พร้อมลายตารางมินิมอล',
    border: 'border-emerald-300',
    bg: 'from-[#ECFDF5] via-[#FFFBF5] to-[#FFEDD5]',
    badge: 'border-emerald-300 bg-emerald-100 text-emerald-800',
    stampColor: 'border-emerald-400 text-emerald-600 bg-white/75',
    passPill: 'border-emerald-300 bg-white/90 text-emerald-700',
    titleColor: 'text-emerald-800',
    subColor: 'text-emerald-600',
    boxCls: 'border-emerald-200/90 bg-white/85 text-emerald-800',
    noteBoxCls: 'border-orange-200 bg-orange-50/80 text-meekor-ink',
    barcodeColor: 'bg-emerald-500/70',
    qrColor: '#047857',
    holo: 'rgba(52, 211, 153, 0.28)',
    patternCss:
      'linear-gradient(to right, rgba(16, 185, 129, 0.07) 1px, transparent 1px) 0 0 / 22px 22px, linear-gradient(to bottom, rgba(251, 146, 60, 0.07) 1px, transparent 1px) 0 0 / 22px 22px'
  },
  RARE: {
    label: '💜 LAVENDER HOLO',
    rateText: '18%',
    rateShort: 'RARE',
    desc: 'ม่วงลาเวนเดอร์ฟุ้งฝัน พร้อมแสงโฮโลแกรมอ่อนๆ',
    border: 'border-purple-300',
    bg: 'from-[#F3E8FF] via-[#FFFFFF] to-[#FCE7F3]',
    badge: 'border-purple-300 bg-purple-100 text-purple-700',
    stampColor: 'border-purple-400 text-purple-600 bg-white/70',
    passPill: 'border-purple-300 bg-white/90 text-purple-700',
    titleColor: 'text-purple-800',
    subColor: 'text-purple-500',
    boxCls: 'border-purple-200/90 bg-white/85 text-purple-800',
    noteBoxCls: 'border-purple-200 bg-purple-50/85 text-meekor-ink',
    barcodeColor: 'bg-purple-400/80',
    qrColor: '#7E22CE',
    holo: 'rgba(192, 132, 252, 0.36)',
    patternCss:
      'radial-gradient(rgba(168, 85, 247, 0.16) 1.5px, transparent 1.5px) 0 0 / 20px 20px'
  },
  SR: {
    label: '🌈 AURORA PRISM',
    rateText: '10%',
    rateShort: 'SR',
    desc: 'ไล่สีแสงเหนือ ชมพู-ม่วง-ฟ้า พร้อมแถบ Prism เฉียง',
    doubleFrame: true,
    border: 'border-sky-300',
    bg: 'from-[#FFE4F3] via-[#EDE9FE] to-[#CFFAFE]',
    badge: 'border-sky-300 bg-gradient-to-r from-pink-100 via-purple-100 to-sky-100 text-indigo-700',
    stampColor: 'border-sky-400 text-sky-600 bg-white/75',
    passPill: 'border-sky-300 bg-white/90 text-indigo-700',
    titleColor: 'text-indigo-800',
    subColor: 'text-sky-600',
    boxCls: 'border-sky-200/90 bg-white/85 text-indigo-800',
    noteBoxCls: 'border-sky-200 bg-white/80 text-meekor-ink',
    barcodeColor: 'bg-sky-500/75',
    qrColor: '#0369A1',
    holo: 'rgba(56, 189, 248, 0.4)',
    patternCss:
      'repeating-linear-gradient(135deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 8px, transparent 8px, transparent 22px)'
  },
  UR: {
    label: '🌙 MIDNIGHT ROSE',
    rateText: '5%',
    rateShort: 'UR 5%',
    desc: 'การ์ดโทนดาร์กหรู สีม่วงกำมะหยี่ตัดตัวอักษรโรสโกลด์!',
    dark: true,
    shimmer: true,
    doubleFrame: true,
    border: 'border-rose-400/80 ring-2 ring-rose-300/40',
    bg: 'from-[#1F102E] via-[#2D143B] to-[#1A1026]',
    badge: 'border-rose-300/60 bg-gradient-to-r from-rose-500/30 to-amber-400/30 text-rose-100',
    stampColor: 'border-rose-300/80 text-rose-200 bg-white/5',
    passPill: 'border-rose-300/50 bg-white/10 text-rose-100',
    titleColor: 'text-rose-100',
    subColor: 'text-rose-300',
    boxCls: 'border-rose-300/30 bg-white/10 text-rose-100',
    noteBoxCls: 'border-rose-300/35 bg-white/10 text-rose-50',
    barcodeColor: 'bg-rose-300/80',
    qrColor: '#881337',
    holo: 'rgba(251, 113, 133, 0.34)',
    patternCss:
      'radial-gradient(rgba(253, 164, 175, 0.14) 1px, transparent 1px) 0 0 / 20px 20px'
  },
  SSR: {
    label: '👑 ROYAL GOLDEN VIP',
    rateText: '3%',
    rateShort: 'SSR 3%',
    desc: 'พื้นครีมทองหรู กรอบทอง 2 ชั้น พร้อมแสง Shimmer วิ่งผ่าน',
    shimmer: true,
    doubleFrame: true,
    border: 'border-amber-400 ring-2 ring-amber-300/60',
    bg: 'from-[#FEF3C7] via-[#FFFBEB] to-[#FDE68A]',
    badge: 'border-amber-500 bg-gradient-to-r from-amber-300 via-yellow-100 to-amber-300 text-amber-950',
    stampColor: 'border-amber-500 text-amber-700 bg-white/75',
    passPill: 'border-amber-400 bg-white/90 text-amber-800',
    titleColor: 'text-amber-900',
    subColor: 'text-amber-700',
    boxCls: 'border-amber-300 bg-white/85 text-amber-900',
    noteBoxCls: 'border-amber-300 bg-amber-50/90 text-amber-950',
    barcodeColor: 'bg-amber-600/80',
    qrColor: '#B45309',
    holo: 'rgba(250, 204, 21, 0.45)',
    patternCss:
      'repeating-linear-gradient(45deg, rgba(245, 158, 11, 0.08) 0px, rgba(245, 158, 11, 0.08) 2px, transparent 2px, transparent 14px)'
  },
  SECRET: {
    label: '💎 SECRET 1% • MYTHIC',
    rateText: '1%',
    rateShort: 'MYTHIC 1%',
    desc: 'กรอบแสงรุ้งเรืองแสง พื้นคริสตัลกาแล็กซี + ประกาศ Jackpot ทั่วเว็บ!',
    shimmer: true,
    prismGlow: true,
    doubleFrame: true,
    border: 'border-pink-400 ring-4 ring-pink-300/70',
    bg: 'from-[#FFE4F3] via-[#E0F2FE] to-[#FEF3C7]',
    badge:
      'border-pink-400 bg-gradient-to-r from-pink-200 via-sky-100 to-amber-200 text-pink-900',
    stampColor: 'border-pink-500 text-pink-600 bg-white/80',
    passPill: 'border-pink-400 bg-white/95 text-pink-700',
    titleColor: 'text-pink-700',
    subColor: 'text-purple-600',
    boxCls: 'border-pink-300/90 bg-white/90 text-pink-700',
    noteBoxCls: 'border-pink-300 bg-white/85 text-meekor-ink',
    barcodeColor: 'bg-gradient-to-t from-pink-500 to-sky-400',
    qrColor: '#BE185D',
    holo: 'rgba(244, 114, 182, 0.48)',
    patternCss:
      'radial-gradient(rgba(255,255,255,0.65) 1.5px, transparent 1.5px) 0 0 / 22px 22px, radial-gradient(rgba(244,114,182,0.2) 1px, transparent 1px) 11px 11px / 22px 22px'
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

const WATCHING_SINCE_PRESETS = [
  { id: 'none', label: 'ไม่ใส่' },
  { id: 'ตั้งแต่เมือง Luvtown', label: 'ตั้งแต่เมือง Luvtown' },
  { id: 'ตั้งแต่เมือง Runtown', label: 'ตั้งแต่เมือง Runtown' },
  { id: 'สายดูย้อนหลัง TikTok', label: 'สายดูย้อนหลัง TikTok' },
  { id: 'เพิ่งหลงเข้ามาแต่โดนตก!', label: 'เพิ่งหลงเข้ามาแต่โดนตก!' },
  { id: 'custom', label: 'อื่นๆ (พิมพ์เอง)...' }
] as const;

function rollCardRarity(): CardRarity {
  const r = Math.random() * 100;
  if (r < 1) return 'SECRET'; // 1%
  if (r < 4) return 'SSR'; // 3%
  if (r < 9) return 'UR'; // 5%
  if (r < 19) return 'SR'; // 10%
  if (r < 37) return 'RARE'; // 18%
  if (r < 62) return 'UNCOMMON'; // 25%
  return 'COMMON'; // 38%
}

function normalizeSavedRarity(raw?: string): CardRarity {
  if (!raw || raw === 'NORMAL') return 'COMMON';
  if (raw in RARITY_CONFIG) return raw as CardRarity;
  return 'COMMON';
}

function getStorageKey(guestId: string) {
  return `meekor_souvenir_card_${guestId}`;
}

/** Interactive Scratch-Off Metallic Foil Overlay */
function ScratchOffFoil({
  rarity,
  onRevealed
}: {
  rarity: CardRarity;
  onRevealed: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  const revealedRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (rarity === 'SSR' || rarity === 'SECRET') {
      grad.addColorStop(0, '#FDE68A');
      grad.addColorStop(0.5, '#F9A8D4');
      grad.addColorStop(1, '#F59E0B');
    } else if (rarity === 'UR') {
      grad.addColorStop(0, '#FB7185');
      grad.addColorStop(0.5, '#4C1D95');
      grad.addColorStop(1, '#F59E0B');
    } else {
      grad.addColorStop(0, '#FBCFE8');
      grad.addColorStop(0.5, '#F472B6');
      grad.addColorStop(1, '#C084FC');
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let x = -h; x < w + h; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 10, 0);
      ctx.lineTo(x - 16, h);
      ctx.lineTo(x - 26, h);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🪙 ถูขูดเพื่ออ่านข้อความลับ ✨', w / 2, h / 2);
  }, [rarity]);

  function getPt(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
  }

  function scratchAt(x: number, y: number) {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    if (lastRef.current) {
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = 34;
      ctx.lineCap = 'round';
      ctx.moveTo(lastRef.current.x, lastRef.current.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else {
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    lastRef.current = { x, y };
  }

  function checkProgress() {
    if (revealedRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0;
    const step = 16;
    const totalSamples = Math.floor(img.length / step);
    for (let i = 3; i < img.length; i += step) {
      if (img[i] < 128) cleared++;
    }
    if (cleared / Math.max(1, totalSamples) >= 0.42) {
      revealedRef.current = true;
      onRevealed();
    }
  }

  return (
    <div
      className="absolute inset-0 z-20 overflow-hidden rounded-2xl"
      onPointerMove={(e) => e.stopPropagation()}
    >
      <canvas
        ref={canvasRef}
        width={340}
        height={96}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          scratchingRef.current = true;
          lastRef.current = null;
          const pt = getPt(e);
          scratchAt(pt.x, pt.y);
          playDrawDot(8);
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          if (!scratchingRef.current) return;
          const pt = getPt(e);
          scratchAt(pt.x, pt.y);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          scratchingRef.current = false;
          lastRef.current = null;
          checkProgress();
        }}
        onPointerCancel={() => {
          scratchingRef.current = false;
          lastRef.current = null;
        }}
        className="h-full w-full cursor-pointer touch-none"
      />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          revealedRef.current = true;
          onRevealed();
        }}
        className="absolute bottom-1.5 right-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-pink-600 shadow-sm hover:bg-white"
      >
        เปิดเลย
      </button>
    </div>
  );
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
  const [showRatesModal, setShowRatesModal] = useState(false);

  // Customization controls
  const [sticker, setSticker] = useState<string>('🎀');
  const [aspect, setAspect] = useState<CardAspect>('standard');
  const [isFlipped, setIsFlipped] = useState(false);
  const [isScratched, setIsScratched] = useState(false);
  const [watchingPreset, setWatchingPreset] = useState<string>('none');
  const [customWatching, setCustomWatching] = useState<string>('');
  const [myPersona, setMyPersona] = useState<PersonaDef | null>(null);
  const [showPersonaBadge, setShowPersonaBadge] = useState<boolean>(false);
  const [showCustomize, setShowCustomize] = useState<boolean>(false);

  // 3D Tilt + Holographic glare state
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const notesPool =
    settings.streamerThankYouNotes && settings.streamerThankYouNotes.length > 0
      ? settings.streamerThankYouNotes
      : [settings.streamerThankYouNote];

  const activeWatchingTag =
    watchingPreset === 'none'
      ? ''
      : watchingPreset === 'custom'
        ? customWatching.trim()
        : watchingPreset;

  useEffect(() => {
    if (!guest?.id) {
      setSavedCard(null);
      setStage('SEALED');
      setIsScratched(false);
      return;
    }
    try {
      const raw = localStorage.getItem(getStorageKey(guest.id));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedSouvenirCard & { rarity?: string }>;
        if (parsed?.note) {
          const loaded: SavedSouvenirCard = {
            note: parsed.note,
            serialNo: parsed.serialNo || 'MK-2026-0001',
            rarity: normalizeSavedRarity(parsed.rarity),
            scratched: Boolean(parsed.scratched),
            createdAt: parsed.createdAt || new Date().toISOString()
          };
          setSavedCard(loaded);
          setIsScratched(Boolean(loaded.scratched));
          setStage('REVEALED');
          setJustRevealed(false);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    setSavedCard(null);
    setIsScratched(false);
    setStage('SEALED');
  }, [guest?.id]);

  useEffect(() => {
    if (!guest?.sessionToken) return;
    apiFetch<{ latestQuiz: QuizSummary | null }>('/api/guest/me', {
      guestToken: guest.sessionToken
    })
      .then((data) => setQuizSummary(data.latestQuiz))
      .catch(() => {});

    // Load user's earned Chat Persona (from localStorage first, then verify via server)
    let localFound: PersonaDef | null = null;
    try {
      const raw = localStorage.getItem('meekor_persona_saved_result_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { personaId?: string; guestId?: string | null };
        if (!parsed.guestId || parsed.guestId === guest.id) {
          const p = parsed.personaId
            ? PERSONAS[parsed.personaId as keyof typeof PERSONAS]
            : undefined;
          if (p) localFound = p;
        }
      }
    } catch {
      // ignore
    }
    if (localFound) setMyPersona(localFound);

    apiFetch<PersonaStatsResponse>('/api/persona/stats', {
      guestToken: guest.sessionToken
    })
      .then((stats) => {
        if (stats.myPersonaId && stats.myPersonaId in PERSONAS) {
          setMyPersona(PERSONAS[stats.myPersonaId]);
        }
      })
      .catch(() => {});
  }, [guest?.id, guest?.sessionToken]);

  function markScratched() {
    if (isScratched) return;
    setIsScratched(true);
    playVictory();
    confetti({
      particleCount: 45,
      spread: 60,
      origin: { y: 0.65 },
      colors: ['#F472B6', '#FDE68A', '#C084FC', '#FFFFFF']
    });
    if (guest?.id && savedCard) {
      const updated: SavedSouvenirCard = { ...savedCard, scratched: true };
      setSavedCard(updated);
      try {
        localStorage.setItem(getStorageKey(guest.id), JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
  }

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
        scratched: false,
        createdAt: new Date().toISOString()
      };

      try {
        localStorage.setItem(getStorageKey(guest.id), JSON.stringify(newCard));
      } catch {
        // ignore
      }

      setSavedCard(newCard);
      setIsScratched(false);
      setIsFlipped(false);
      setJustRevealed(true);
      setStage('REVEALED');
      playVictory();

      confetti({
        particleCount:
          rarity === 'SECRET'
            ? 200
            : rarity === 'SSR'
              ? 160
              : rarity === 'UR'
                ? 140
                : rarity === 'SR'
                  ? 110
                  : 85,
        spread: rarity === 'SECRET' ? 110 : 85,
        origin: { y: 0.6 },
        colors:
          rarity === 'SECRET'
            ? ['#F472B6', '#38BDF8', '#FACC15', '#C084FC', '#FFFFFF']
            : rarity === 'SSR'
              ? ['#FACC15', '#FDE68A', '#F472B6', '#FFFFFF']
              : rarity === 'UR'
                ? ['#FB7185', '#C084FC', '#FDE68A', '#FFFFFF']
                : ['#F472B6', '#FBCFE8', '#C084FC', '#FDE68A', '#FFFFFF']
      });
      if (guest?.sessionToken) {
        apiFetch('/api/achievements/card-created', {
          method: 'POST',
          guestToken: guest.sessionToken
        }).catch(() => {});
      }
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
    await new Promise((r) => setTimeout(r, 100));
    try {
      const dataUrl = await toPng(exportRef.current, { pixelRatio: 2, cacheBust: true });
      const link = document.createElement('a');
      const side = isFlipped ? 'back' : 'front';
      link.download = `${BRAND.id}-${aspect}-${side}-${guest?.displayName || 'viewer'}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  }

  const craftingMessages = [
    'กำลังแกะซองการ์ดที่ระลึก... 💌',
    'กำลังสุ่มเกรดการ์ด (7 ระดับ) & ข้อความลับ... ✨',
    'กำลังประทับตรา Official Meekor Pass... 💖'
  ];

  const rarityStyle = savedCard ? RARITY_CONFIG[savedCard.rarity] : RARITY_CONFIG.COMMON;
  const barcodeBars = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1];
  const isDark = Boolean(rarityStyle.dark);

  const renderFrontFace = () =>
    savedCard &&
    guest && (
      <div
        className={`relative w-full overflow-hidden rounded-3xl border-2 bg-gradient-to-br p-6 text-left shadow-neon-pink ${
          rarityStyle.border
        } ${rarityStyle.bg} ${rarityStyle.prismGlow ? 'animate-prism-glow' : ''}`}
      >
        {/* Per-Tier Unique Background Pattern */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: rarityStyle.patternCss }}
        />

        {/* Optional Luxury Inner Double Frame for SR / UR / SSR / SECRET */}
        {rarityStyle.doubleFrame && (
          <div
            className={`pointer-events-none absolute inset-2.5 rounded-[1.25rem] border ${
              isDark ? 'border-rose-300/25' : 'border-white/75'
            }`}
          />
        )}

        {/* Animated Shimmer Sweep for UR / SSR / SECRET */}
        {rarityStyle.shimmer && !downloading && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
            <div className="animate-card-shimmer absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          </div>
        )}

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
        <span className="pointer-events-none absolute right-3.5 top-3 text-2xl drop-shadow-sm select-none">
          {sticker}
        </span>
        <span className="pointer-events-none absolute bottom-16 right-4 text-lg opacity-80 select-none">
          {sticker}
        </span>

        {/* Ticket Side Notches */}
        <div
          className={`pointer-events-none absolute -left-3.5 bottom-[62px] h-7 w-7 rounded-full border-r-2 ${
            isDark ? 'border-rose-300/40 bg-[#FFF4F8]' : 'border-pink-200 bg-[#FFF4F8]'
          }`}
        />
        <div
          className={`pointer-events-none absolute -right-3.5 bottom-[62px] h-7 w-7 rounded-full border-l-2 ${
            isDark ? 'border-rose-300/40 bg-[#FFF4F8]' : 'border-pink-200 bg-[#FFF4F8]'
          }`}
        />

        <div className="relative z-10 space-y-4">
          {/* Top Header: Pass Badge + Rarity Pill */}
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <span
              className={`rounded-full border px-3 py-1 text-[10px] font-extrabold tracking-wider shadow-sm ${rarityStyle.passPill}`}
            >
              OFFICIAL MEEKOR PASS • 2026
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black shadow-sm ${rarityStyle.badge}`}
            >
              {savedCard.rarity === 'UR' && <Moon className="h-3 w-3" />}
              {savedCard.rarity === 'SSR' && <Crown className="h-3 w-3" />}
              {savedCard.rarity === 'SECRET' && <Gem className="h-3 w-3" />}
              {rarityStyle.label}
            </span>
          </div>

          {/* Holder Name + Certified Stamp */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className={`text-[11px] font-semibold ${rarityStyle.subColor}`}>
                ชาวแชท {BRAND.name}
              </p>
              <h2 className={`mt-0.5 truncate text-3xl font-extrabold ${rarityStyle.titleColor}`}>
                🐾 {guest.displayName}
              </h2>
              {(activeWatchingTag || (showPersonaBadge && myPersona)) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {activeWatchingTag && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold shadow-sm ${
                        isDark
                          ? 'border-rose-300/40 bg-white/10 text-rose-100'
                          : 'border-pink-200 bg-white/90 text-pink-600'
                      }`}
                    >
                      💘 โดนตก: {activeWatchingTag}
                    </span>
                  )}
                  {showPersonaBadge && myPersona && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold shadow-sm ${
                        isDark
                          ? 'border-amber-300/45 bg-amber-400/15 text-amber-100'
                          : 'border-purple-200 bg-purple-50/95 text-purple-700'
                      }`}
                    >
                      {myPersona.emoji} {myPersona.title}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Circular Certified Stamp */}
            <div
              className={`flex h-16 w-16 shrink-0 -rotate-12 flex-col items-center justify-center rounded-full border-2 border-dashed text-center leading-tight ${rarityStyle.stampColor}`}
            >
              <span className="text-[8px] font-black tracking-widest">CERTIFIED</span>
              <span className="text-[10px] font-black">2026</span>
              <span className="text-[8px] font-bold">{rarityStyle.rateShort}</span>
            </div>
          </div>

          {/* Event Title Banner */}
          <div className={`rounded-2xl border px-3.5 py-2.5 text-xs font-bold shadow-sm ${rarityStyle.boxCls}`}>
            🎉 ผู้ร่วมงาน {settings.eventTitle}
          </div>

          {/* Optional Quiz Summary if played */}
          {quizSummary && (
            <div
              className={`grid grid-cols-2 gap-3 rounded-2xl border p-3.5 shadow-sm ${rarityStyle.boxCls}`}
            >
              <div>
                <p className={`text-[10px] ${isDark ? 'text-rose-200/75' : 'text-meekor-ink/60'}`}>
                  อันดับ Live Quiz
                </p>
                <p className="flex items-center gap-1 text-xl font-black text-amber-500">
                  <Trophy className="h-4 w-4" /> #{quizSummary.rank}
                </p>
                <p className={`text-[10px] ${isDark ? 'text-rose-200/60' : 'text-meekor-ink/50'}`}>
                  จาก {quizSummary.totalPlayers.toLocaleString()} คน
                </p>
              </div>
              <div>
                <p className={`text-[10px] ${isDark ? 'text-rose-200/75' : 'text-meekor-ink/60'}`}>
                  คะแนนรวม
                </p>
                <p className={`text-xl font-black ${isDark ? 'text-rose-200' : 'text-pink-500'}`}>
                  {quizSummary.score.toLocaleString()}
                </p>
                <p className={`text-[10px] ${isDark ? 'text-rose-200/60' : 'text-meekor-ink/50'}`}>
                  ตอบถูก {quizSummary.correctCount} ข้อ
                </p>
              </div>
            </div>
          )}

          {/* Special Message Box with Scratch-Off Foil */}
          <div
            className={`relative flex min-h-[82px] items-start gap-3 overflow-hidden rounded-2xl border p-3.5 ${rarityStyle.noteBoxCls}`}
          >
            <img
              src={BRAND.avatar}
              alt={BRAND.name}
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-pink-300"
            />
            <div className="min-w-0">
              <p className={`text-[11px] font-bold ${rarityStyle.subColor}`}>
                ข้อความพิเศษจาก {BRAND.name}:
              </p>
              <p className="mt-1 text-xs leading-relaxed">“{savedCard.note}”</p>
            </div>

            {!isScratched && !downloading && (
              <ScratchOffFoil rarity={savedCard.rarity} onRevealed={markScratched} />
            )}
          </div>

          {/* Ticket Perforation Line */}
          <div
            className={`border-t-2 border-dashed pt-3 ${
              isDark ? 'border-rose-300/30' : 'border-pink-200/90'
            }`}
          >
            <div className="flex items-end justify-between gap-3">
              <div className="space-y-1">
                <div className="flex h-6 items-end gap-[2px]">
                  {barcodeBars.map((w, i) => (
                    <span
                      key={i}
                      style={{ width: `${w * 1.5}px` }}
                      className={`h-full rounded-sm ${rarityStyle.barcodeColor}`}
                    />
                  ))}
                </div>
                <p className={`text-[10px] font-bold tracking-widest ${rarityStyle.subColor}`}>
                  #{savedCard.serialNo}
                </p>
              </div>

              <div className="text-right">
                <p className={`font-serif text-base italic font-bold ${rarityStyle.titleColor}`}>
                  {BRAND.name} ♥
                </p>
                <p className={`text-[9px] font-semibold opacity-75 ${rarityStyle.subColor}`}>
                  {BRAND.heroBadge} • {BRAND.hashtag}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );

  const renderBackFace = () =>
    savedCard &&
    guest && (
      <div
        className={`relative flex w-full flex-col justify-between overflow-hidden rounded-3xl border-2 bg-gradient-to-br p-6 text-center shadow-neon-pink ${
          rarityStyle.border
        } ${rarityStyle.bg} ${rarityStyle.prismGlow ? 'animate-prism-glow' : ''}`}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: rarityStyle.patternCss }}
        />

        {rarityStyle.doubleFrame && (
          <div
            className={`pointer-events-none absolute inset-2.5 rounded-[1.25rem] border ${
              isDark ? 'border-rose-300/25' : 'border-white/75'
            }`}
          />
        )}

        <div
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            background: `radial-gradient(circle at ${100 - tilt.gx}% ${tilt.gy}%, ${rarityStyle.holo}, transparent 62%)`
          }}
        />

        <div className="relative z-10 flex flex-col items-center space-y-5 py-2">
          <span
            className={`rounded-full border px-3.5 py-1 text-[10px] font-extrabold tracking-widest shadow-sm ${rarityStyle.passPill}`}
          >
            VIP BACK PASS • {BRAND.name.toUpperCase()} 2026
          </span>

          {/* Big Signature */}
          <div className="space-y-1">
            <p className={`font-serif text-4xl italic font-black drop-shadow-sm ${rarityStyle.titleColor}`}>
              {BRAND.name} ♥
            </p>
            <p className={`text-[11px] font-semibold opacity-85 ${rarityStyle.subColor}`}>
              Official Year-End Autograph • 2026
            </p>
          </div>

          {/* QR Code + Collector Stamps */}
          <div className="flex w-full items-center justify-center gap-5">
            <div className="rounded-2xl border-2 border-pink-200 bg-white p-2.5 shadow-sm">
              <QRCodeSVG
                value={BRAND.siteUrl}
                size={96}
                level="M"
                fgColor={rarityStyle.qrColor}
              />
              <p className="mt-1 text-[9px] font-extrabold text-pink-600">{BRAND.domain}</p>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div
                className={`flex h-16 w-16 -rotate-12 flex-col items-center justify-center rounded-full border-2 border-dashed leading-tight ${rarityStyle.stampColor}`}
              >
                <span className="text-[8px] font-black tracking-widest">CERTIFIED</span>
                <span className="text-[11px] font-black">2026</span>
                <span className="text-[8px] font-bold">{rarityStyle.rateShort}</span>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black ${rarityStyle.badge}`}
              >
                {sticker} {rarityStyle.label}
              </span>
            </div>
          </div>

          {/* Holder & Serial Footer */}
          <div
            className={`w-full border-t-2 border-dashed pt-3 flex items-center justify-between text-[11px] font-bold ${
              isDark ? 'border-rose-300/30 text-rose-200' : 'border-pink-200/90 text-pink-600'
            }`}
          >
            <span>Issued to: 🐾 {guest.displayName}</span>
            <span className="tracking-widest">#{savedCard.serialNo}</span>
          </div>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-2xl px-4 pt-8 space-y-6 text-center">
        <div className="space-y-2">
          <h1 className="text-3xl font-extrabold text-pink-700">
            🎫 การ์ดที่ระลึกส่งท้ายปี 2026
          </h1>
          <p className="text-sm text-meekor-ink/75">
            {stage === 'REVEALED'
              ? 'ถูขูดลุ้นข้อความลับ กดพลิกดูด้านหลัง 3D ตกแต่งป้ายและสติกเกอร์ แล้วกดเซฟไปอวดได้เลย!'
              : 'ลุ้นสุ่มการ์ด 7 ระดับ (Common → Uncommon → Rare → SR → UR → SSR → SECRET 1%) + ข้อความลับ 1 คน 1 ใบ!'}
          </p>
          <div>
            <button
              type="button"
              onClick={() => {
                playClick();
                setShowRatesModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white/90 px-3.5 py-1 text-xs font-bold text-pink-600 shadow-sm hover:bg-pink-50"
            >
              <BookOpen className="h-3.5 w-3.5" /> ดูตารางเรทการ์ดทั้งหมด (7 เกรด)
            </button>
          </div>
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
                  <Sparkles className="h-3.5 w-3.5" /> VIP PHOTOCARD PACK • 7 TIERS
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
                    ข้างในสุ่มเกรดการ์ด 7 ระดับ (รวม UR โทนดาร์กหรู, SSR ทอง, และ SECRET 1%)
                    <br />
                    พร้อมแถบขูดข้อความลับสำหรับคุณ <strong className="text-pink-600">{guest.displayName}</strong>!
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
              {savedCard.rarity === 'UR' && (
                <div className="mx-auto max-w-md rounded-2xl border border-rose-300 bg-[#2D143B] px-4 py-2.5 text-xs font-extrabold text-rose-100 shadow-md">
                  🌙 ว้าว! คุณได้การ์ดโทนดาร์กหรู UR Midnight Rose (โอกาสออก 5%)!
                </div>
              )}

              {/* Aspect Ratio Switcher + 3D Flip Button (Centered ABOVE both columns so Card & Panel align cleanly at the top!) */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-2xl border border-pink-200 bg-white/90 p-1.5 shadow-sm">
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setAspect('standard');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      aspect === 'standard'
                        ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                        : 'text-meekor-ink/70 hover:bg-pink-50'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" /> การ์ดปกติ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setAspect('story');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      aspect === 'story'
                        ? 'bg-gradient-to-r from-pink-400 to-purple-400 text-white shadow-sm'
                        : 'text-meekor-ink/70 hover:bg-pink-50'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" /> IG Story (9:16)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setIsFlipped((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-purple-300 bg-purple-50 px-4 py-2.5 text-xs font-bold text-purple-700 shadow-sm transition hover:bg-purple-100 active:scale-95"
                >
                  <RotateCw
                    className={`h-3.5 w-3.5 transition-transform duration-500 ${
                      isFlipped ? 'rotate-180' : ''
                    }`}
                  />
                  {isFlipped ? 'กลับไปด้านหน้า' : 'พลิกดูด้านหลัง 3D'}
                </button>
              </div>

              {/* Centered Hero 3D VIP Card */}
              <div className="flex flex-col items-center space-y-5">
                {/* 3D Tilt + Flip Wrapper + Export Container */}
                  <div
                    className={`flex justify-center ${justRevealed ? 'animate-card-reveal' : ''}`}
                    style={{ perspective: '1200px' }}
                  >
                    <div
                      ref={exportRef}
                      onPointerMove={handlePointerMove}
                      onPointerLeave={handlePointerLeave}
                      style={{
                        transform: downloading
                          ? 'none'
                          : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                        transition: tilt.active ? 'transform 80ms ease-out' : 'transform 400ms ease-out'
                      }}
                      className={
                        aspect === 'story'
                          ? `relative flex w-full max-w-[380px] aspect-[9/16] flex-col items-center justify-between overflow-hidden rounded-[2rem] p-5 shadow-neon-pink ${
                              isDark
                                ? 'bg-gradient-to-b from-[#160B24] via-[#261136] to-[#120A1E]'
                                : 'bg-gradient-to-b from-[#FFE5F1] via-[#FFF6FA] to-[#F3E8FF]'
                            }`
                          : 'w-full max-w-md'
                      }
                    >
                      {aspect === 'story' && (
                        <div
                          className={`z-10 flex w-full items-center justify-between px-2 pt-1 text-[11px] font-extrabold ${
                            isDark ? 'text-rose-200' : 'text-pink-600'
                          }`}
                        >
                          <span>✨ {BRAND.name.toUpperCase()} 2026</span>
                          <span>{sticker} VIP PASS</span>
                        </div>
                      )}

                      {downloading ? (
                        <div className="w-full">{isFlipped ? renderBackFace() : renderFrontFace()}</div>
                      ) : (
                        <div
                          className="relative w-full"
                          style={{
                            transformStyle: 'preserve-3d',
                            transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                            transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)'
                          }}
                        >
                          <div style={{ backfaceVisibility: 'hidden' }}>{renderFrontFace()}</div>
                          <div
                            className="absolute inset-0 flex items-center"
                            style={{
                              backfaceVisibility: 'hidden',
                              transform: 'rotateY(180deg)'
                            }}
                          >
                            {renderBackFace()}
                          </div>
                        </div>
                      )}

                      {aspect === 'story' && (
                        <div
                          className={`z-10 pb-1 text-center text-[11px] font-bold ${
                            isDark ? 'text-rose-200/80' : 'text-pink-500'
                          }`}
                        >
                          {BRAND.domain} • Year-End 2026 💖
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons: Save PNG + Toggle Customize Panel */}
                  <div className="flex flex-col items-center gap-2.5 pt-1">
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleDownload}
                        disabled={downloading}
                        className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-400 via-rose-400 to-purple-400 px-7 py-3.5 text-sm font-bold text-white shadow-neon-pink transition hover:brightness-105 active:scale-95 disabled:opacity-50"
                      >
                        <Download className="h-4 w-4" />
                        {downloading
                          ? 'กำลังสร้างรูปการ์ด...'
                          : isFlipped
                            ? 'บันทึกรูปการ์ดด้านหลัง (PNG)'
                            : aspect === 'story'
                              ? 'บันทึกรูปลง IG Story (9:16 PNG)'
                              : 'บันทึกรูปการ์ดด้านหน้า (PNG)'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          setShowCustomize((v) => !v);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-2xl border px-5 py-3.5 text-sm font-bold shadow-sm transition active:scale-95 ${
                          showCustomize
                            ? 'border-pink-400 bg-pink-100 text-pink-700'
                            : 'border-pink-200 bg-white/95 text-pink-600 hover:bg-pink-50'
                        }`}
                      >
                        <SlidersHorizontal className="h-4 w-4" />
                        <span>ตกแต่งการ์ด</span>
                        {showCustomize ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-meekor-ink/55">
                      เกรดการ์ดและข้อความถูกบันทึกไว้ให้คุณแล้ว กลับมาเปิดดูเมื่อไหร่ก็จะเป็นใบเดิม ✨
                    </p>
                  </div>

                {/* Collapsible Customization Panel (Slides open cleanly below the card) */}
                {showCustomize && (
                <aside className="animate-vn-chat glass-card neon-border w-full max-w-lg rounded-3xl p-5 sm:p-6 text-left space-y-5">
                  <div className="border-b border-pink-100 pb-3">
                    <h2 className="text-sm font-bold text-pink-700">🎨 ตกแต่งการ์ด VIP ของคุณ</h2>
                    <p className="text-[11px] text-meekor-ink/60">
                      เลือกสติกเกอร์ ป้ายโดนตก หรือติดฉายาชาวแชทได้ตามใจชอบ
                    </p>
                  </div>

                  {/* 1. Corner Sticker Picker */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-pink-700">✨ สติกเกอร์มุมการ์ด</p>
                    <div className="flex flex-wrap gap-1.5">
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
                  </div>

                  {/* 2. Watching Since Tag */}
                  <div className="space-y-2 border-t border-pink-100 pt-4">
                    <p className="text-xs font-bold text-pink-700">
                      💘 ป้าย “โดนตกตั้งแต่เมื่อไหร่?”{' '}
                      <span className="font-normal text-meekor-ink/55">(เลือกใส่ได้)</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {WATCHING_SINCE_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            playClick();
                            setWatchingPreset(p.id);
                          }}
                          className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                            watchingPreset === p.id
                              ? 'border-pink-400 bg-pink-500 text-white shadow-sm'
                              : 'border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    {watchingPreset === 'custom' && (
                      <input
                        type="text"
                        maxLength={32}
                        value={customWatching}
                        onChange={(e) => setCustomWatching(e.target.value)}
                        placeholder="พิมพ์เองสั้นๆ เช่น ตั้งแต่คลิปวาตาชูได..."
                        className="w-full rounded-xl border border-pink-200 bg-white px-3.5 py-2 text-xs text-meekor-ink focus:border-pink-400 focus:outline-none"
                      />
                    )}
                  </div>

                  {/* 3. Optional Chat Persona Title Badge (from /persona game) */}
                  <div className="space-y-2 border-t border-pink-100 pt-4">
                    <p className="text-xs font-bold text-purple-700">
                      🎭 ป้ายฉายาชาวแชท{' '}
                      <span className="font-normal text-meekor-ink/55">(จากเกมทายสายชาวแชท)</span>
                    </p>
                    {myPersona ? (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            playClick();
                            setShowPersonaBadge(false);
                          }}
                          className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                            !showPersonaBadge
                              ? 'border-pink-400 bg-pink-500 text-white shadow-sm'
                              : 'border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                          }`}
                        >
                          ไม่ใส่
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playClick();
                            setShowPersonaBadge(true);
                          }}
                          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                            showPersonaBadge
                              ? 'border-purple-400 bg-purple-500 text-white shadow-sm'
                              : 'border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100'
                          }`}
                        >
                          {myPersona.emoji} {myPersona.title}
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-purple-200 bg-purple-50/50 px-3.5 py-2.5 text-[11px] text-meekor-ink/65">
                        <span>ยังไม่มีฉายาชาวแชท</span>
                        <Link
                          href="/persona"
                          className="font-bold text-purple-600 underline hover:text-purple-800"
                        >
                          ไปเล่นทายสายชาวแชท →
                        </Link>
                      </div>
                    )}
                  </div>
                </aside>
                )}
              </div>
            </div>
          )
        )}

        {/* Rarity Drop Rates Modal */}
        {showRatesModal && (
          <div
            onClick={() => setShowRatesModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/50 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-3xl border-2 border-pink-300 bg-white p-6 text-left shadow-neon-pink space-y-4"
            >
              <button
                type="button"
                onClick={() => setShowRatesModal(false)}
                className="absolute right-4 top-4 rounded-full bg-pink-100 p-2 text-pink-600 hover:bg-pink-200"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="pr-8">
                <h2 className="text-lg font-extrabold text-pink-700">
                  📖 ตารางเรทการ์ดทั้งหมด (7 เกรด)
                </h2>
                <p className="text-xs text-meekor-ink/65">
                  แต่ละเกรดมีลายพื้นหลัง กรอบ และเอฟเฟกต์เฉพาะตัว
                </p>
              </div>
              <div className="space-y-2">
                {RARITY_ORDER.map((r) => {
                  const cfg = RARITY_CONFIG[r];
                  return (
                    <div
                      key={r}
                      className={`flex items-center justify-between gap-3 rounded-2xl border bg-gradient-to-r px-3.5 py-2.5 ${cfg.border} ${cfg.bg}`}
                    >
                      <div className="min-w-0">
                        <p className={`text-xs font-extrabold ${cfg.titleColor}`}>{cfg.label}</p>
                        <p
                          className={`text-[10px] ${
                            cfg.dark ? 'text-rose-200/80' : 'text-meekor-ink/65'
                          }`}
                        >
                          {cfg.desc}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-black ${cfg.badge}`}
                      >
                        {cfg.rateText}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
