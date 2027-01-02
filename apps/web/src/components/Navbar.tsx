'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Sparkles,
  Gamepad2,
  MessageCircleHeart,
  HelpCircle,
  CreditCard,
  Shield,
  Users,
  Home,
  Heart,
  Palette,
  Camera,
  Clapperboard,
  ChevronDown,
  Volume2,
  VolumeX,
  Smile,
  Trophy,
  BookOpen,
  Mic
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { GuestNameModal } from '@/components/GuestNameModal';
import { UserGuideModal } from '@/components/UserGuideModal';
import { isSfxMuted, playClick, setSfxMuted } from '@/lib/sfx';
import { BRAND } from '@/lib/brand';

const PRIMARY_NAV = [
  { href: '/', label: 'หน้าแรก', icon: Home, settingKey: null },
  { href: '/quiz', label: 'Live Quiz', icon: Gamepad2, settingKey: 'quizEnabled' as const },
  { href: '/wall', label: 'Wall', icon: MessageCircleHeart, settingKey: 'wallEnabled' as const },
  { href: '/relationship', label: 'Relationship', icon: Heart, settingKey: 'recapEnabled' as const },
  { href: '/doodle', label: 'วาดรูป', icon: Palette, settingKey: 'doodleEnabled' as const },
  { href: '/voice', label: 'ตู้เทปเสียง', icon: Mic, settingKey: 'voiceEnabled' as const },
  { href: '/games', label: 'เกม', icon: Gamepad2, settingKey: 'gamesEnabled' as const }
];

const MORE_NAV = [
  { href: '/persona', label: 'ทายสายชาวแชท 🎭', icon: Smile, settingKey: 'personaEnabled' as const },
  { href: '/card', label: 'การ์ดที่ระลึก', icon: CreditCard, settingKey: 'cardEnabled' as const },
  { href: '/gallery', label: 'แกลเลอรีมีม', icon: Camera, settingKey: 'galleryEnabled' as const },
  { href: '/clips', label: 'คลิปแห่งปี', icon: Clapperboard, settingKey: 'clipsEnabled' as const },
  { href: '/qa', label: 'Q&A & โหวต', icon: HelpCircle, settingKey: 'qaEnabled' as const }
];

const ALL_MOBILE_NAV = [
  { href: '/', label: 'หน้าแรก', icon: Home, settingKey: null },
  { href: '/quiz', label: 'Quiz', icon: Gamepad2, settingKey: 'quizEnabled' as const },
  { href: '/wall', label: 'Wall', icon: MessageCircleHeart, settingKey: 'wallEnabled' as const },
  { href: '/doodle', label: 'วาดรูป', icon: Palette, settingKey: 'doodleEnabled' as const },
  { href: '/voice', label: 'ตู้เทปเสียง', icon: Mic, settingKey: 'voiceEnabled' as const },
  { href: '/games', label: 'เกม', icon: Gamepad2, settingKey: 'gamesEnabled' as const },
  { href: '/persona', label: 'ทายสายแชท', icon: Smile, settingKey: 'personaEnabled' as const },
  { href: '/gallery', label: 'แกลเลอรี', icon: Camera, settingKey: 'galleryEnabled' as const },
  { href: '/clips', label: 'คลิปแห่งปี', icon: Clapperboard, settingKey: 'clipsEnabled' as const },
  { href: '/qa', label: 'Q&A', icon: HelpCircle, settingKey: 'qaEnabled' as const },
  { href: '/relationship', label: 'Relationship', icon: Heart, settingKey: 'recapEnabled' as const },
  { href: '/card', label: 'การ์ด', icon: CreditCard, settingKey: 'cardEnabled' as const }
];

export function Navbar() {
  const pathname = usePathname();
  const { guest, onlineUsers, settings, achievements, openAchievementModal } = useApp();
  const [moreOpen, setMoreOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMuted(isSfxMuted());
  }, []);

  function handleToggleSfx() {
    const next = !muted;
    setMuted(next);
    setSfxMuted(next);
    if (!next) playClick();
  }

  const visiblePrimary = PRIMARY_NAV.filter((i) => !i.settingKey || settings[i.settingKey] !== false);
  const visibleMore = MORE_NAV.filter((i) => settings[i.settingKey] !== false);
  const visibleMobile = ALL_MOBILE_NAV.filter((i) => !i.settingKey || settings[i.settingKey] !== false);

  const isMoreActive = visibleMore.some((item) => item.href === pathname);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <>
      <GuestNameModal />
      <header className="sticky top-0 z-40 border-b border-pink-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3">
        {/* Brand */}
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <img
            src={BRAND.avatar}
            alt={BRAND.name}
            className="h-9 w-9 shrink-0 rounded-xl object-cover ring-2 ring-pink-300 shadow-sm"
          />
          <div className="whitespace-nowrap">
            <p className="text-sm font-bold leading-tight text-pink-700">{BRAND.name}</p>
            <p className="hidden text-[11px] text-pink-500/80 sm:block">{BRAND.subtitle}</p>
          </div>
        </Link>

        {/* Desktop Nav (Clean & Spacious with Dropdown) */}
        <nav className="hidden items-center gap-1 xl:flex">
          {visiblePrimary.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[13px] font-medium transition ${
                  active
                    ? 'border border-pink-300 bg-pink-100 text-pink-700 shadow-sm'
                    : 'text-meekor-ink/75 hover:bg-pink-50 hover:text-pink-700'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </Link>
            );
          })}

          {/* Dropdown for Extra Activities */}
          {visibleMore.length > 0 && (
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[13px] font-medium transition ${
                  isMoreActive || moreOpen
                    ? 'border border-pink-300 bg-pink-100 text-pink-700 shadow-sm'
                    : 'text-meekor-ink/75 hover:bg-pink-50 hover:text-pink-700'
                }`}
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                กิจกรรม
                <ChevronDown
                  className={`h-3.5 w-3.5 transition ${moreOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {moreOpen && (
                <div className="absolute right-0 top-full mt-2 w-52 rounded-2xl border border-pink-200 bg-white/95 p-2 shadow-neon-pink backdrop-blur-md">
                  {visibleMore.map(({ href, label, icon: Icon }) => {
                    const active = pathname === href;
                    return (
                      <Link
                        key={href}
                        href={href}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                          active
                            ? 'bg-pink-100 text-pink-700 font-bold'
                            : 'text-meekor-ink/80 hover:bg-pink-50 hover:text-pink-700'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0 text-pink-500" />
                        {label}
                      </Link>
                    );
                  })}
                  <div className="my-1 border-t border-pink-100" />
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setMoreOpen(false);
                      openAchievementModal();
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-amber-800 transition hover:bg-amber-50"
                  >
                    <span className="flex items-center gap-2.5">
                      <Trophy className="h-4 w-4 shrink-0 text-amber-500" />
                      สมุดความสำเร็จ
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      {achievements?.unlockedCount ?? 0}/{achievements?.totalCount ?? 16}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setMoreOpen(false);
                      setGuideOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-pink-700 transition hover:bg-pink-50"
                  >
                    <BookOpen className="h-4 w-4 shrink-0 text-pink-500" />
                    คู่มือใช้งานเว็บ
                  </button>
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              playClick();
              setGuideOpen(true);
            }}
            title="คู่มือการใช้งานเว็บ"
            aria-label="คู่มือการใช้งานเว็บ"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-pink-200 bg-white text-pink-500 transition hover:border-pink-400 hover:bg-pink-50 hover:text-pink-700"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleSfx}
            title={muted ? 'เปิดเสียงเอฟเฟกต์' : 'ปิดเสียงเอฟเฟกต์'}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition ${
              muted
                ? 'border-pink-200 bg-pink-50/50 text-meekor-ink/40'
                : 'border-pink-200 bg-white text-pink-500 hover:border-pink-400 hover:bg-pink-50'
            }`}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            <Users className="h-3.5 w-3.5" />
            <span>{onlineUsers.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick();
              openAchievementModal();
            }}
            title="สมุดสะสมความสำเร็จ 2026"
            className="flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-300 bg-gradient-to-r from-amber-50 to-pink-50 px-2.5 py-1 text-xs font-bold text-amber-800 transition hover:border-amber-400 hover:brightness-95"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            <span>
              {achievements?.unlockedCount ?? 0}/{achievements?.totalCount ?? 16}
            </span>
          </button>

          {guest && (
            <Link
              href="/"
              className="hidden sm:flex items-center gap-1.5 whitespace-nowrap rounded-full border border-pink-200 bg-pink-50 px-3 py-1 text-xs font-semibold text-pink-700"
            >
              <span>🐾</span>
              <span className="max-w-[100px] truncate">{guest.displayName}</span>
            </Link>
          )}

          <Link
            href="/admin"
            title="Admin Dashboard"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-pink-200 bg-white text-pink-500 transition hover:border-pink-400 hover:bg-pink-50 hover:text-pink-700"
          >
            <Shield className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Tablet / Half-Screen / Mobile clean horizontal scroll bar */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-pink-100 px-3 py-2 xl:hidden">
        {visibleMobile.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                active
                  ? 'border border-pink-300 bg-pink-100 text-pink-700'
                  : 'text-meekor-ink/70 hover:bg-pink-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              {label}
            </Link>
          );
        })}
      </div>
      </header>
      <div className="pointer-events-none fixed bottom-2 right-3 z-20 hidden select-none text-[11px] font-medium text-meekor-ink/35 sm:block">
        Created by BOTFlook
      </div>
      <UserGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
}
