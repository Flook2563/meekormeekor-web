'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Gamepad2,
  MessageCircleHeart,
  HelpCircle,
  Sparkles,
  CreditCard,
  Tv,
  Shield,
  ArrowRight,
  Edit3,
  Check,
  Heart,
  LogOut,
  Palette,
  Camera,
  Clapperboard,
  Users,
  Trophy,
  Flame,
  ChevronDown,
  ChevronUp,
  Smile,
  Mic
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { ReactionBar } from '@/components/ReactionBar';
import { SocialFooter } from '@/components/SocialFooter';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { GAMES_CATALOG } from '@/components/games/gamesCatalog';
import type { ClipItem, GalleryPhoto, LiveQuizStatePublic } from '@meekor/shared';

interface PublicStats {
  totalGuests: number;
  totalWallMessages: number;
  totalDoodles: number;
  totalGallery: number;
  totalClips: number;
  onlineUsers: number;
  topPhoto: GalleryPhoto | null;
  topClip: ClipItem | null;
  quizLive: {
    phase: LiveQuizStatePublic['phase'];
    quizTitle: string;
    playerCount: number;
  };
}

function resolveImg(url?: string | null) {
  if (!url) return '';
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

export default function HomePage() {
  const { guest, adminToken, settings, socket, setGuestName, logoutGuest } = useApp();
  const [nameInput, setNameInput] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [liveQuiz, setLiveQuiz] = useState<LiveQuizStatePublic | null>(null);
  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const [showAdminBar, setShowAdminBar] = useState(false);

  useEffect(() => {
    if (guest?.displayName) setNameInput(guest.displayName);
  }, [guest?.displayName]);

  useEffect(() => {
    apiFetch<LiveQuizStatePublic>('/api/quiz/live')
      .then(setLiveQuiz)
      .catch(() => {});
    apiFetch<PublicStats>('/api/stats/public')
      .then(setPublicStats)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    socket.emit('quiz:subscribe');
    const onState = (state: LiveQuizStatePublic) => setLiveQuiz(state);
    const onStats = (stats: { playerCount: number; answeredCount: number }) => {
      setLiveQuiz((prev) =>
        prev
          ? { ...prev, playerCount: stats.playerCount, answeredCount: stats.answeredCount }
          : prev
      );
    };
    socket.on('quiz:state', onState);
    socket.on('quiz:stats', onStats);
    return () => {
      socket.off('quiz:state', onState);
      socket.off('quiz:stats', onStats);
    };
  }, [socket]);

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setSaving(true);
    setError('');
    try {
      await setGuestName(nameInput.trim());
      setEditing(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  // Zone 1: กิจกรรมหลักของงาน (Live Quiz, Wall, Q&A, กระดานวาดรูป)
  const mainActivities = [
    {
      href: '/quiz',
      enabled: settings.quizEnabled,
      title: 'Live Quiz สไตล์ Kahoot',
      desc: 'ตอบคำถามพร้อมชาวแชททุกคน ตอบไวได้คะแนนเยอะ จัดอันดับสด!',
      icon: Gamepad2,
      badge: liveQuiz && liveQuiz.phase !== 'IDLE' ? 'LIVE NOW' : 'เกมสด',
      accent: 'from-pink-400 to-rose-400'
    },
    {
      href: '/wall',
      enabled: settings.wallEnabled,
      title: BRAND.wallTitle,
      desc: 'เขียนความในใจ คำอวยพรส่งท้ายปี แปะการ์ดสวยๆ ขึ้นบอร์ด',
      icon: MessageCircleHeart,
      badge: 'Wall',
      accent: 'from-purple-400 to-pink-400'
    },
    {
      href: '/qa',
      enabled: settings.qaEnabled,
      title: 'Q&A & โหวตที่สุดแห่งปี',
      desc: BRAND.qaDesc,
      icon: HelpCircle,
      badge: 'Q&A',
      accent: 'from-sky-300 to-indigo-400'
    },
    {
      href: '/doodle',
      enabled: settings.doodleEnabled ?? true,
      title: BRAND.doodleTitle,
      desc: 'วาดรูปน่ารักๆ ด้วยนิ้วหรือเมาส์ ส่งขึ้นบอร์ดให้แชทดูสด!',
      icon: Palette,
      badge: 'Doodle',
      accent: 'from-pink-400 to-amber-300'
    },
    {
      href: '/voice',
      enabled: settings.voiceEnabled ?? true,
      title: 'ตู้เทปคาสเซ็ตต์ฝากเสียง 📼',
      desc: 'อัดข้อความเสียง ร้องเพลง ใส่ฟิลเตอร์เปลี่ยนเสียง ส่งขึ้นชั้นวางให้สุ่มเปิดบนสตรีม!',
      icon: Mic,
      badge: 'Voice',
      accent: 'from-fuchsia-400 to-purple-500'
    }
  ].filter((item) => item.enabled);

  // Zone 2: มุมความทรงจำ & โหวตแห่งปี 2026 (Relationship, การ์ดที่ระลึก, แกลเลอรี, คลิป, ทายสายชาวแชท)
  const memoryActivities = [
    {
      href: '/relationship',
      enabled: settings.recapEnabled,
      title: 'Relationship 💕',
      desc: 'เรื่องราวของ Minor (ลูกหมี) & Lee (เป็ด) นับวันพบกัน-คบกัน',
      icon: Heart,
      badge: 'Our Story',
      accent: 'from-pink-400 to-rose-300'
    },
    {
      href: '/card',
      enabled: settings.cardEnabled,
      title: 'การ์ดที่ระลึกสิ้นปี',
      desc: 'รับการ์ด VIP โฮโลแกรม 7 เกรด + ขูดข้อความลับ เซฟแชร์ได้เลย',
      icon: CreditCard,
      badge: 'Souvenir',
      accent: 'from-emerald-300 to-teal-400'
    },
    {
      href: '/gallery',
      enabled: settings.galleryEnabled ?? true,
      title: 'แกลเลอรีโหวตภาพแห่งปี 📸',
      desc: 'ดูช็อตฮาและโมเมนต์ประทับใจตลอดปี กดหัวใจโหวต Top 3 สดๆ',
      icon: Camera,
      badge: 'Gallery',
      accent: 'from-rose-400 to-sky-400'
    },
    {
      href: '/clips',
      enabled: settings.clipsEnabled ?? true,
      title: 'โหวตคลิปแห่งปี (TikTok) 🎬',
      desc: 'ดูพรีวิวคลิปฮาๆ จาก TikTok ได้ในเว็บ พร้อมโหวตอันดับ #1 สดๆ!',
      icon: Clapperboard,
      badge: 'Top Clips',
      accent: 'from-fuchsia-400 to-rose-400'
    },
    {
      href: '/persona',
      enabled: settings.personaEnabled ?? true,
      title: 'คุณคือชาวแชทสายไหน? 🎭',
      desc: 'จำลอง 1 คืนในไลฟ์ MeekorMeekor ลุ้นค้นหาฉายาชาวแชทของคุณ พร้อมการ์ด PNG!',
      icon: Smile,
      badge: 'Persona',
      accent: 'from-pink-400 to-purple-400'
    }
  ].filter((item) => item.enabled);

  const showTopPhoto = (settings.galleryEnabled ?? true) && Boolean(publicStats?.topPhoto);
  const showTopClip = (settings.clipsEnabled ?? true) && Boolean(publicStats?.topClip);

  return (
    <div className="min-h-screen pb-16">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 pt-6 space-y-7">
        {/* Live Quiz Banner if active */}
        {liveQuiz && liveQuiz.phase !== 'IDLE' && (
          <Link
            href="/quiz"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-rose-300 bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-500 px-5 py-3.5 text-white shadow-neon-pink transition hover:brightness-105"
          >
            <div className="flex items-center gap-3.5">
              <span className="relative flex h-3.5 w-3.5 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-80" />
                <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-white" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
                    LIVE QUIZ NOW
                  </span>
                  <p className="text-sm font-extrabold sm:text-base">
                    กำลังเปิดห้อง Live Quiz! — {liveQuiz.quizTitle}
                  </p>
                </div>
                <p className="mt-0.5 text-xs text-white/90">
                  มีชาวแชทอยู่ในห้องแล้ว{' '}
                  <strong className="font-extrabold">{liveQuiz.playerCount.toLocaleString()}</strong> คน •
                  กดเข้าร่วมเล่นสดพร้อมกันเลย!
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-pink-600 shadow-sm">
              เข้าร่วมทันที <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        )}

        {/* Compact Hero Section + Integrated Single-Line Stats Strip */}
        <section className="glass-card neon-border relative overflow-hidden rounded-3xl p-5 sm:p-7">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-pink-200/55 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-12 -left-12 h-48 w-48 rounded-full bg-purple-200/45 blur-3xl" />

          <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-2.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-pink-200 bg-pink-50 px-3 py-0.5 text-xs font-semibold text-pink-600">
                <span>✨ พื้นที่ของชาวแชท</span>
                <span>•</span>
                <span>{BRAND.heroBadge}</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-pink-700 sm:text-3xl">
                {settings.eventTitle}
              </h1>
              <p className="text-sm leading-relaxed text-meekor-ink/75">
                {settings.eventDescription}
              </p>
              <div className="pt-0.5">
                <ReactionBar />
              </div>
            </div>

            {/* Guest Display Name Box */}
            <div className="w-full max-w-sm rounded-2xl border border-pink-200 bg-pink-50/75 p-4">
              {!guest || editing ? (
                <form onSubmit={handleSaveName} className="space-y-2.5">
                  <label className="block text-sm font-semibold text-pink-700">
                    🐻 ตั้งชื่อเล่นของคุณ (ไม่ต้องสมัครสมาชิก)
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="เช่น ชาวแชทเบอร์ 1, NongChat..."
                    className="w-full rounded-xl border border-pink-300 bg-white px-4 py-2 text-sm text-meekor-ink placeholder:text-pink-300 focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-200"
                    required
                  />
                  {error && <p className="text-xs text-rose-500">{error}</p>}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-4 py-2 text-sm font-semibold text-white shadow-neon-pink transition hover:brightness-105 disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      {saving ? 'กำลังบันทึก...' : 'เข้าสู่เว็บเลย! ✨'}
                    </button>
                    {guest && (
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="rounded-xl border border-pink-200 bg-white px-3 py-2 text-xs text-pink-600 hover:bg-pink-50"
                      >
                        ยกเลิก
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-pink-500">
                    ยินดีต้อนรับชาวแชท
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-lg font-bold text-meekor-ink">
                      🐾 {guest.displayName}
                    </p>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-pink-200 bg-white px-2.5 py-1 text-xs font-medium text-pink-600 hover:border-pink-400 hover:bg-pink-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> เปลี่ยนชื่อ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          logoutGuest();
                          setNameInput('');
                          setEditing(false);
                        }}
                        title="ออกจากระบบ (ล้าง Session เริ่มเป็นคนใหม่)"
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-600 hover:border-rose-300 hover:bg-rose-100"
                      >
                        <LogOut className="h-3.5 w-3.5" /> ออก
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-meekor-ink/65">
                    เลือกกิจกรรมด้านล่างได้เลย (ระบบจำชื่อและคะแนนให้แม้รีเฟรชหน้าเว็บ)
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Integrated Live Community Stats Strip */}
          {publicStats && (
            <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-pink-200/75 bg-white/80 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-pink-500" />
                <span className="text-meekor-ink/65">ชาวแชทเข้าร่วม</span>
                <strong className="text-sm font-extrabold text-pink-700">
                  {publicStats.totalGuests.toLocaleString()}
                </strong>
              </div>
              <span className="hidden h-4 w-px bg-pink-200 sm:inline-block" />
              <Link
                href="/wall"
                className="flex items-center gap-2 transition hover:text-purple-700"
              >
                <MessageCircleHeart className="h-4 w-4 text-purple-500" />
                <span className="text-meekor-ink/65">ข้อความ Wall</span>
                <strong className="text-sm font-extrabold text-purple-700">
                  {publicStats.totalWallMessages.toLocaleString()}
                </strong>
              </Link>
              <span className="hidden h-4 w-px bg-pink-200 sm:inline-block" />
              <Link
                href="/doodle"
                className="flex items-center gap-2 transition hover:text-amber-700"
              >
                <Palette className="h-4 w-4 text-amber-500" />
                <span className="text-meekor-ink/65">ภาพวาด</span>
                <strong className="text-sm font-extrabold text-amber-700">
                  {publicStats.totalDoodles.toLocaleString()}
                </strong>
              </Link>
              <span className="hidden h-4 w-px bg-pink-200 sm:inline-block" />
              <Link
                href="/clips"
                className="flex items-center gap-2 transition hover:text-rose-700"
              >
                <Clapperboard className="h-4 w-4 text-rose-500" />
                <span className="text-meekor-ink/65">ภาพ & คลิปเข้าชิง</span>
                <strong className="text-sm font-extrabold text-rose-700">
                  {(publicStats.totalGallery + publicStats.totalClips).toLocaleString()}
                </strong>
              </Link>
            </div>
          )}
        </section>

        {/* Zone 1: Main Activities */}
        {mainActivities.length > 0 && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h2 className="text-sm font-extrabold text-pink-700">🌟 กิจกรรมหลักของงาน</h2>
              <span className="text-xs text-meekor-ink/55">เล่นสดพร้อมพี่ไมเนอร์และชาวแชท</span>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {mainActivities.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="glass-card group relative flex flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-1 hover:border-pink-400 hover:shadow-neon-pink"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${item.accent} text-white shadow-sm`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="rounded-full border border-pink-200 bg-pink-50 px-2.5 py-0.5 text-[11px] font-semibold text-pink-600">
                          {item.badge}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-meekor-ink group-hover:text-pink-600">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-meekor-ink/70">{item.desc}</p>
                    </div>
                    <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-pink-500">
                      <span>เข้าใช้งาน</span>
                      <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Zone 2: Memories & Awards */}
        {memoryActivities.length > 0 && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h2 className="text-sm font-extrabold text-pink-700">
                🎀 มุมความทรงจำ & โหวตแห่งปี 2026
              </h2>
              <span className="text-xs text-meekor-ink/55">
                เรื่องราวความรัก • การ์ดที่ระลึก • โหวตภาพ & คลิป
              </span>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {memoryActivities.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="glass-card group relative flex flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-1 hover:border-pink-400 hover:shadow-neon-pink"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${item.accent} text-white shadow-sm`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="rounded-full border border-pink-200 bg-pink-50 px-2.5 py-0.5 text-[11px] font-semibold text-pink-600">
                          {item.badge}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-meekor-ink group-hover:text-pink-600">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-meekor-ink/70">{item.desc}</p>
                    </div>
                    <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-pink-500">
                      <span>เข้าใช้งาน</span>
                      <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Zone 3: หมวดหมู่เกมอาเขต (แยกเกม + หน้ารวม Hall of Fame) */}
        {(settings.gamesEnabled ?? true) && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <span className="text-base">🎮</span>
                <h2 className="text-sm font-extrabold text-pink-700">
                  หมวดหมู่เกมอาเขต (แข่งสะสมคะแนน)
                </h2>
              </div>
              <Link
                href="/games"
                className="inline-flex items-center gap-1 text-xs font-bold text-pink-600 hover:text-pink-700"
              >
                <span>ดูหน้ารวมเกม & Hall of Fame</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {GAMES_CATALOG.map((game) => (
                <Link
                  key={game.id}
                  href={game.href}
                  className="glass-card group relative overflow-hidden rounded-2xl p-4 transition duration-200 hover:-translate-y-1 hover:border-pink-400/70 hover:shadow-neon-pink"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${game.accent} text-lg text-white shadow-sm`}
                    >
                      {game.emoji}
                    </div>
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                      {game.badge}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-pink-700 transition group-hover:text-pink-600">
                    {game.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-meekor-ink/70 line-clamp-2">
                    {game.desc}
                  </p>
                  <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-pink-500">
                    เข้าเล่นเลย{' '}
                    <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                  </div>
                </Link>
              ))}

              <Link
                href="/games"
                className="glass-card group relative overflow-hidden rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/80 via-white/90 to-pink-50/80 p-4 transition duration-200 hover:-translate-y-1 hover:border-amber-400 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-sm">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-amber-300 bg-amber-100/80 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                    Hall of Fame
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-bold text-amber-800 transition group-hover:text-pink-600">
                  หน้ารวมเกม & ตารางอันดับรวม
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-meekor-ink/70">
                  ดูคะแนนรวมทุกเกม สถิติ Top 20 ของช่อง และเลือกเกมทั้งหมดได้จากที่นี่
                </p>
                <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                  ดูตารางอันดับ{' '}
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                </div>
              </Link>
            </div>
          </section>
        )}

        {/* Current #1 Leaders Preview (below menus for cleaner hierarchy) */}
        {publicStats && (showTopPhoto || showTopClip) && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h2 className="text-sm font-extrabold text-amber-700">
                🏆 ผู้นำโหวตอันดับ #1 ปัจจุบัน
              </h2>
              <span className="text-xs text-meekor-ink/55">อัปเดตสดจากคะแนนหัวใจชาวแชท</span>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              {showTopPhoto && publicStats.topPhoto && (
                <Link
                  href="/gallery"
                  className="glass-card group flex items-center gap-4 rounded-2xl border border-amber-200/90 bg-gradient-to-r from-amber-50/80 via-white/90 to-pink-50/80 p-3.5 transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
                >
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-amber-200 bg-pink-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveImg(publicStats.topPhoto.imageUrl)}
                      alt={publicStats.topPhoto.title}
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                    <span className="absolute left-1 top-1 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-white shadow">
                      #1
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-700">
                      <Trophy className="h-3.5 w-3.5 text-amber-500" />
                      ภาพ & มีมอันดับ #1 ปัจจุบัน
                    </div>
                    <p className="mt-0.5 truncate text-sm font-bold text-meekor-ink group-hover:text-pink-600">
                      {publicStats.topPhoto.title}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 font-bold text-rose-500">
                        <Heart className="h-3.5 w-3.5 fill-rose-500" />
                        {publicStats.topPhoto.likesCount.toLocaleString()} โหวต
                      </span>
                      <span className="font-semibold text-pink-500 transition group-hover:translate-x-0.5">
                        ไปโหวตเลย →
                      </span>
                    </div>
                  </div>
                </Link>
              )}

              {showTopClip && publicStats.topClip && (
                <Link
                  href="/clips"
                  className="glass-card group flex items-center gap-4 rounded-2xl border border-pink-200/90 bg-gradient-to-r from-fuchsia-50/80 via-white/90 to-rose-50/80 p-3.5 transition hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md"
                >
                  <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-pink-200 bg-gradient-to-br from-pink-400 to-fuchsia-500 text-white">
                    {publicStats.topClip.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={publicStats.topClip.thumbnailUrl}
                        alt={publicStats.topClip.title}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    ) : (
                      <Clapperboard className="h-7 w-7" />
                    )}
                    <span className="absolute left-1 top-1 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-white shadow">
                      #1
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-fuchsia-700">
                      <Flame className="h-3.5 w-3.5 text-rose-500" />
                      คลิป TikTok อันดับ #1 ปัจจุบัน
                    </div>
                    <p className="mt-0.5 truncate text-sm font-bold text-meekor-ink group-hover:text-pink-600">
                      {publicStats.topClip.title}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 font-bold text-rose-500">
                        <Heart className="h-3.5 w-3.5 fill-rose-500" />
                        {publicStats.topClip.likesCount.toLocaleString()} โหวต
                      </span>
                      <span className="font-semibold text-pink-500 transition group-hover:translate-x-0.5">
                        ไปดู & โหวต →
                      </span>
                    </div>
                  </div>
                </Link>
              )}
            </div>
          </section>
        )}

        {/* Social / Contact Section */}
        <SocialFooter />

        {/* Streamer / OBS & Admin Collapsible Quick Links (visible to Admin only) */}
        {adminToken && (
          <section className="space-y-2.5">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowAdminBar((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-pink-300 bg-white/90 px-4 py-1.5 text-xs font-bold text-pink-600 shadow-sm transition hover:bg-pink-50"
              >
                <Tv className="h-3.5 w-3.5" />
                <span>แถบลัด OBS & Admin</span>
                {showAdminBar ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {showAdminBar && (
              <div className="rounded-2xl border border-pink-200 bg-white/85 p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-pink-700">
                      สำหรับสตรีมเมอร์ & ทีมงาน (OBS / Admin)
                    </h3>
                    <p className="text-xs text-meekor-ink/60">
                      หน้าจอ 16:9 สำหรับเปิดขึ้นสตรีม และหน้าควบคุมระบบทั้งหมด
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href="/stage/quiz"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-pink-300 bg-pink-50 px-3 py-2 text-xs font-semibold text-pink-700 hover:bg-pink-100"
                    >
                      <Tv className="h-3.5 w-3.5" /> OBS: Quiz Stage
                    </Link>
                    <Link
                      href="/stage/wall"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-purple-300 bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-700 hover:bg-purple-100"
                    >
                      <Tv className="h-3.5 w-3.5" /> OBS: Message Wall
                    </Link>
                    <Link
                      href="/stage/qa"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                    >
                      <Tv className="h-3.5 w-3.5" /> OBS: Q&A & Polls
                    </Link>
                    <Link
                      href="/stage/doodle"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Tv className="h-3.5 w-3.5" /> OBS: กระดานวาดรูป
                    </Link>
                    <Link
                      href="/stage/voice"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-300 bg-fuchsia-50 px-3 py-2 text-xs font-semibold text-fuchsia-700 hover:bg-fuchsia-100"
                    >
                      <Tv className="h-3.5 w-3.5" /> OBS: ตู้เทปฝากเสียง 📼
                    </Link>
                    <Link
                      href="/stage/wheel"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                    >
                      <Tv className="h-3.5 w-3.5" /> OBS: วงล้อสุ่ม
                    </Link>
                    <Link
                      href="/stage/awards"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-pink-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:from-amber-100 hover:to-pink-100"
                    >
                      <Trophy className="h-3.5 w-3.5" /> OBS: ประกาศรางวัล Top 3
                    </Link>
                    <Link
                      href="/admin"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-3 py-2 text-xs font-semibold text-meekor-ink hover:bg-pink-50"
                    >
                      <Shield className="h-3.5 w-3.5" /> Admin Dashboard
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
