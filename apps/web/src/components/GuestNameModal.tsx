'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Check, Sparkles } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BRAND } from '@/lib/brand';

const REQUIRE_NAME_ROUTES = ['/wall', '/doodle', '/gallery', '/clips', '/qa', '/card'];

export function GuestNameModal() {
  const pathname = usePathname();
  const { guest, guestHydrated, setGuestName } = useApp();
  const [nameInput, setNameInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const shouldPrompt =
    guestHydrated &&
    !guest &&
    REQUIRE_NAME_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));

  if (!shouldPrompt) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setSaving(true);
    setError('');
    try {
      await setGuestName(nameInput.trim());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/35 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="glass-card neon-border relative w-full max-w-md overflow-hidden rounded-[2rem] p-7 text-center space-y-4"
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-pink-200/70 blur-2xl" />

        <div className="relative z-10 flex flex-col items-center space-y-3">
          <img
            src={BRAND.avatar}
            alt={BRAND.name}
            className="h-16 w-16 rounded-2xl object-cover ring-4 ring-pink-200 shadow-neon-pink"
          />
          <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-3 py-0.5 text-[11px] font-bold text-pink-600">
            <Sparkles className="h-3 w-3" /> {BRAND.name} Community
          </span>
          <h2 className="text-xl font-extrabold text-pink-700">
            ตั้งชื่อเล่นก่อนร่วมสนุกนะ {BRAND.emoji}
          </h2>
          <p className="text-xs text-meekor-ink/70">
            ตั้งชื่อครั้งเดียวเล่นได้ครบทุกกิจกรรม ไม่ต้องสมัครสมาชิก!
          </p>

          <input
            type="text"
            autoFocus
            maxLength={24}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="เช่น ชาวแชทเบอร์ 1, NongChat..."
            className="w-full rounded-xl border border-pink-300 bg-white px-4 py-3 text-center text-sm font-semibold text-meekor-ink placeholder:text-pink-300 focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-200"
            required
          />

          {error && <p className="text-xs font-semibold text-rose-500">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 py-3 text-sm font-bold text-white shadow-neon-pink transition hover:brightness-105 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {saving ? 'กำลังเข้าสู่ระบบ...' : 'เริ่มเล่นได้เลย! ✨'}
          </button>
        </div>
      </form>
    </div>
  );
}
