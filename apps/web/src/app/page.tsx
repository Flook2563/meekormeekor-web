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
  Clapperboard
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { ReactionBar } from '@/components/ReactionBar';
import { SocialFooter } from '@/components/SocialFooter';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import type { LiveQuizStatePublic } from '@meekor/shared';

export default function HomePage() {
  const { guest, adminToken, settings, setGuestName, logoutGuest } = useApp();
  const [nameInput, setNameInput] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [liveQuiz, setLiveQuiz] = useState<LiveQuizStatePublic | null>(null);

  useEffect(() => {
    if (guest?.displayName) setNameInput(guest.displayName);
  }, [guest?.displayName]);

  useEffect(() => {
    apiFetch<LiveQuizStatePublic>('/api/quiz/live')
      .then(setLiveQuiz)
      .catch(() => {});
  }, []);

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

  const menus = [
    {
      href: '/quiz',
      enabled: settings.quizEnabled,
      title: 'Live Quiz สไตล์ Kahoot',
      desc: 'ตอบคำถามพร้อมชาวแชททุกคน ตอบไวได้คะแนนเยอะ พร้อมจัดอันดับสด!',
      icon: Gamepad2,
      badge: liveQuiz && liveQuiz.phase !== 'IDLE' ? 'LIVE NOW' : 'เกมสด',
      accent: 'from-pink-400 to-rose-400'
    },
    {
      href: '/wall',
      enabled: settings.wallEnabled,
      title: 'อยากบอกอะไรกับไมเนอร์',
      desc: 'เขียนความในใจ คำอวยพรส่งท้ายปี แปะการ์ดสวยๆ ขึ้นบอร์ดให้สตรีมเมอร์อ่าน',
      icon: MessageCircleHeart,
      badge: 'Message Wall',
      accent: 'from-purple-400 to-pink-400'
    },
    {
      href: '/qa',
      enabled: settings.qaEnabled,
      title: 'Q&A & โหวตที่สุดแห่งปี',
      desc: 'ร่วมตอบคำถามจากไมเนอร์ และโหวต Community Awards ประจำปี 2026',
      icon: HelpCircle,
      badge: 'Polls & Q&A',
      accent: 'from-sky-300 to-indigo-400'
    },
    {
      href: '/relationship',
      enabled: settings.recapEnabled,
      title: 'Relationship 💕',
      desc: 'เรื่องราวความรักของ Minor (ลูกหมี) & Lee (เป็ด) นับวันคุย วันเป็นแฟน และความทรงจำดีๆ',
      icon: Heart,
      badge: 'Our Story',
      accent: 'from-pink-400 to-rose-300'
    },
    {
      href: '/card',
      enabled: settings.cardEnabled,
      title: 'การ์ดที่ระลึกสิ้นปี',
      desc: 'รับการ์ดส่วนตัวพร้อมชื่อ + อันดับ Quiz ของคุณ กดเซฟแชร์ลง X / IG ได้เลย',
      icon: CreditCard,
      badge: 'Souvenir',
      accent: 'from-emerald-300 to-teal-400'
    },
    {
      href: '/doodle',
      enabled: settings.doodleEnabled ?? true,
      title: 'กระดานวาดรูปให้ไมเนอร์ 🎨',
      desc: 'วาดรูปน่ารักๆ ด้วยนิ้วหรือเมาส์ ส่งขึ้นบอร์ดให้สตรีมเมอร์และแชทดูสด!',
      icon: Palette,
      badge: 'Doodle',
      accent: 'from-pink-400 to-amber-300'
    },
    {
      href: '/gacha',
      enabled: settings.gachaEnabled ?? true,
      title: 'ตู้กาชาเซียมซีปีใหม่ 🔮',
      desc: 'เขย่าสุ่มดวงปีใหม่ ลุ้นรับระดับ SSR และ Secret ทองคำ 3%!',
      icon: Sparkles,
      badge: 'Gacha 2027',
      accent: 'from-purple-400 to-fuchsia-400'
    },
    {
      href: '/gallery',
      enabled: settings.galleryEnabled ?? true,
      title: 'แกลเลอรีโหวตภาพแห่งปี 📸',
      desc: 'ดูช็อตฮาและโมเมนต์ประทับใจตลอดปี พร้อมกดหัวใจโหวต Top 3 แบบสดๆ',
      icon: Camera,
      badge: 'Gallery',
      accent: 'from-rose-400 to-sky-400'
    },
    {
      href: '/clips',
      enabled: settings.clipsEnabled ?? true,
      title: 'โหวตคลิปแห่งปี (TikTok) 🎬',
      desc: 'ดูพรีวิวคลิปฮาๆ จาก TikTok ได้ในเว็บเลย พร้อมโหวตจัดอันดับ #1 สดๆ!',
      icon: Clapperboard,
      badge: 'Top Clips',
      accent: 'from-fuchsia-400 to-rose-400'
    }
  ];

  return (
    <div className="min-h-screen pb-16">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 pt-8">
        {/* Live Quiz Banner if active */}
        {liveQuiz && liveQuiz.phase !== 'IDLE' && (
          <Link
            href="/quiz"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/90 px-5 py-3.5 shadow-sm transition hover:bg-emerald-100/80"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-3 w-3 animate-ping rounded-full bg-emerald-500" />
              <div>
                <p className="text-sm font-bold text-emerald-700">
                  🔴 ห้อง Live Quiz เปิดแล้ว! ({liveQuiz.quizTitle})
                </p>
                <p className="text-xs text-emerald-800/80">
                  มีคนดูอยู่ในห้องแล้ว {liveQuiz.playerCount.toLocaleString()} คน • กดเพื่อเข้าร่วมทันที
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-white">
              เข้าห้อง Quiz <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        )}

        {/* Hero Section */}
        <section className="glass-card neon-border relative overflow-hidden rounded-3xl p-6 sm:p-10">
          <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-pink-200/60 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-12 -left-12 h-52 w-52 rounded-full bg-purple-200/50 blur-3xl" />

          <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-pink-200 bg-pink-50 px-3 py-1 text-xs font-semibold text-pink-600">
                <span>✨ พื้นที่ของชาวแชท</span>
                <span>•</span>
                <span>Kick & TikTok : MeekorMeekor</span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-pink-700 sm:text-4xl">
                {settings.eventTitle}
              </h1>
              <p className="text-sm leading-relaxed text-meekor-ink/75 sm:text-base">
                {settings.eventDescription}
              </p>
              <div className="pt-1">
                <ReactionBar />
              </div>
            </div>

            {/* Guest Display Name Box */}
            <div className="w-full max-w-sm rounded-2xl border border-pink-200 bg-pink-50/75 p-5">
              {!guest || editing ? (
                <form onSubmit={handleSaveName} className="space-y-3">
                  <label className="block text-sm font-semibold text-pink-700">
                    🐻 ตั้งชื่อเล่นของคุณ (ไม่ต้องสมัครสมาชิก)
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="เช่น ชาวแชทเบอร์ 1, NongChat..."
                    className="w-full rounded-xl border border-pink-300 bg-white px-4 py-2.5 text-sm text-meekor-ink placeholder:text-pink-300 focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-200"
                    required
                  />
                  {error && <p className="text-xs text-rose-500">{error}</p>}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-4 py-2.5 text-sm font-semibold text-white shadow-neon-pink transition hover:brightness-105 disabled:opacity-50"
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
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-pink-500">
                    ยินดีต้อนรับชาวแชท
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xl font-bold text-meekor-ink">
                      🐾 {guest.displayName}
                    </p>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-pink-200 bg-white px-2.5 py-1.5 text-xs font-medium text-pink-600 hover:border-pink-400 hover:bg-pink-50"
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
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:border-rose-300 hover:bg-rose-100"
                      >
                        <LogOut className="h-3.5 w-3.5" /> ออก
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-meekor-ink/65">
                    พร้อมแล้ว! เลือกกิจกรรมด้านล่างได้เลย (ระบบจำชื่อและคะแนนให้แม้รีเฟรชหน้าเว็บ)
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Feature Cards (hidden when turned OFF in Admin) */}
        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {menus
            .filter((item) => item.enabled)
            .map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="glass-card group relative flex flex-col justify-between rounded-2xl p-5 transition hover:-translate-y-1 hover:border-pink-400 hover:shadow-neon-pink"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${item.accent} text-white shadow-sm`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="rounded-full border border-pink-200 bg-pink-50 px-2.5 py-0.5 text-[11px] font-semibold text-pink-600">
                        {item.badge}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-meekor-ink group-hover:text-pink-600">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-meekor-ink/70">{item.desc}</p>
                  </div>
                  <div className="mt-5 flex items-center gap-1 text-xs font-semibold text-pink-500">
                    <span>เข้าใช้งาน</span>
                    <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
        </section>

        {/* Social / Contact Section */}
        <SocialFooter />

        {/* Streamer / OBS & Admin Quick Links (visible to Admin only) */}
        {adminToken && (
          <section className="mt-10 rounded-2xl border border-pink-200 bg-white/80 p-5 shadow-sm">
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
                  href="/stage/wheel"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                >
                  <Tv className="h-3.5 w-3.5" /> OBS: วงล้อสุ่ม
                </Link>
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-3 py-2 text-xs font-semibold text-meekor-ink hover:bg-pink-50"
                >
                  <Shield className="h-3.5 w-3.5" /> Admin Dashboard
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
