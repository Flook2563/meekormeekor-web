'use client';

import { useState } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, Dices, Crown } from 'lucide-react';
import type { GachaFortune, GachaRarity } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { playReveal, playShake, playVictory } from '@/lib/sfx';

const RARITY_STYLES: Record<
  GachaRarity,
  { badge: string; card: string; label: string }
> = {
  NORMAL: {
    label: 'NORMAL',
    badge: 'bg-pink-100 text-pink-700 border-pink-200',
    card: 'border-pink-300 from-pink-50 via-white to-rose-50'
  },
  RARE: {
    label: 'RARE ✨',
    badge: 'bg-sky-100 text-sky-700 border-sky-300',
    card: 'border-sky-300 from-sky-50 via-white to-purple-50'
  },
  SSR: {
    label: 'SSR 🌟',
    badge: 'bg-purple-100 text-purple-700 border-purple-300',
    card: 'border-purple-400 from-purple-100 via-white to-pink-100'
  },
  SECRET: {
    label: 'SECRET 3% 👑',
    badge: 'bg-amber-200 text-amber-900 border-amber-400',
    card: 'border-amber-400 from-amber-100 via-yellow-50 to-pink-100'
  }
};

export default function LuckyGachaPage() {
  const { guest } = useApp();
  const [drawing, setDrawing] = useState(false);
  const [result, setResult] = useState<GachaFortune | null>(null);
  const [history, setHistory] = useState<GachaFortune[]>([]);
  const [error, setError] = useState('');

  async function handleDraw() {
    if (drawing || !guest) return;
    setDrawing(true);
    setError('');
    playShake();
    const shakeInterval = setInterval(() => playShake(), 220);
    try {
      const [fortune] = await Promise.all([
        apiFetch<GachaFortune>('/api/gacha/draw', {
          method: 'POST',
          guestToken: guest.sessionToken
        }),
        new Promise((r) => setTimeout(r, 1100))
      ]);
      clearInterval(shakeInterval);
      setResult(fortune);
      setHistory((prev) => [fortune, ...prev.slice(0, 7)]);

      if (fortune.rarity === 'SECRET' || fortune.rarity === 'SSR') {
        playVictory();
        confetti({
          particleCount: fortune.rarity === 'SECRET' ? 160 : 90,
          spread: 85,
          origin: { y: 0.6 },
          colors: ['#F472B6', '#FACC15', '#C084FC', '#FFFFFF']
        });
      } else {
        playReveal();
      }
    } catch (err) {
      clearInterval(shakeInterval);
      setError((err as Error).message);
    } finally {
      setDrawing(false);
    }
  }

  const style = result ? RARITY_STYLES[result.rarity] : null;

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-2xl px-4 pt-8 space-y-6 text-center">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-bold text-pink-600">
            <Sparkles className="h-3.5 w-3.5" /> Lucky Gacha 2027
          </span>
          <h1 className="text-3xl font-extrabold text-pink-700">
            🔮 ตู้กาชาเซียมซีลูกหมี
          </h1>
          <p className="text-xs text-meekor-ink/70">
            โอกาสออก: NORMAL 55% • RARE 30% • SSR 12% • SECRET ลูกหมีทองคำ 3%
          </p>
        </div>

        {/* Gacha Machine / Result Card */}
        <section className="glass-card neon-border mx-auto max-w-md rounded-[2rem] p-8 space-y-6">
          {drawing ? (
            <div className="py-10 flex flex-col items-center gap-4">
              <div className="animate-card-shake flex h-28 w-28 items-center justify-center rounded-full border-4 border-pink-300 bg-gradient-to-br from-pink-300 via-white to-purple-300 text-5xl shadow-neon-pink">
                🔮
              </div>
              <p className="text-base font-extrabold text-pink-700">
                กำลังเขย่าตู้กาชาสุ่มดวงปีใหม่... ✨
              </p>
            </div>
          ) : result && style ? (
            <div
              className={`animate-card-reveal rounded-3xl border-2 bg-gradient-to-br p-6 space-y-4 shadow-sm ${style.card}`}
            >
              <div className="flex items-center justify-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-black ${style.badge}`}
                >
                  {result.rarity === 'SECRET' && <Crown className="h-3.5 w-3.5" />}
                  {style.label}
                </span>
              </div>
              <h2 className="text-2xl font-extrabold text-meekor-ink">{result.title}</h2>
              <p className="text-sm leading-relaxed text-meekor-ink/80">“{result.message}”</p>
            </div>
          ) : (
            <div className="py-6 flex flex-col items-center gap-3">
              <div className="animate-envelope-float flex h-28 w-28 items-center justify-center rounded-full border-4 border-pink-200 bg-gradient-to-br from-pink-100 via-white to-purple-100 text-5xl shadow-sm">
                🐻
              </div>
              <p className="text-sm text-meekor-ink/75">
                กดปุ่มด้านล่างเพื่อสุ่มดวงและคำทำนายปีใหม่ของคุณ!
              </p>
            </div>
          )}

          {error && <p className="text-xs font-bold text-rose-500">{error}</p>}

          <button
            type="button"
            disabled={drawing}
            onClick={handleDraw}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-400 via-rose-400 to-purple-400 px-6 py-4 text-base font-bold text-white shadow-neon-pink transition hover:brightness-105 active:scale-95 disabled:opacity-50"
          >
            <Dices className="h-5 w-5" />
            {drawing ? 'กำลังสุ่ม...' : result ? 'สุ่มกาชาอีกรอบ ✨' : 'เขย่าเซียมซีสุ่มดวง 🔮'}
          </button>
        </section>

        {history.length > 1 && (
          <section className="glass-card rounded-2xl p-4 text-left">
            <p className="mb-2 text-xs font-bold text-pink-600">ประวัติการสุ่มรอบนี้:</p>
            <div className="flex flex-wrap gap-1.5">
              {history.map((item, idx) => (
                <span
                  key={`${item.id}-${idx}`}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${RARITY_STYLES[item.rarity].badge}`}
                >
                  [{item.rarity}] {item.title}
                </span>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
