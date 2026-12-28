'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Send, Pin, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { WallMessage } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { playClick, playSendSuccess, playTypePop } from '@/lib/sfx';

const THEMES: Record<WallMessage['cardTheme'], { label: string; cls: string }> = {
  pink: { label: 'ชมพูสตรอว์เบอร์รี', cls: 'border-pink-300 bg-pink-50/90' },
  purple: { label: 'ม่วงลาเวนเดอร์', cls: 'border-purple-300 bg-purple-50/90' },
  midnight: { label: 'ฟ้าเบบี้บลู', cls: 'border-sky-300 bg-sky-50/90' },
  gold: { label: 'ครีมพีช', cls: 'border-amber-300 bg-amber-50/90' },
  mint: { label: 'เขียวมิ้นต์', cls: 'border-emerald-300 bg-emerald-50/90' }
};

export default function MessageWallPage() {
  const { guest, socket } = useApp();
  const [messages, setMessages] = useState<WallMessage[]>([]);
  const [content, setContent] = useState('');
  const [cardTheme, setCardTheme] = useState<WallMessage['cardTheme']>('pink');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    apiFetch<WallMessage[]>('/api/wall').then(setMessages).catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (msg: WallMessage) => setMessages((prev) => [msg, ...prev]);
    const onUpdated = (all: WallMessage[]) => setMessages(all);
    socket.on('wall:new', onNew);
    socket.on('wall:updated', onUpdated);
    return () => {
      socket.off('wall:new', onNew);
      socket.off('wall:updated', onUpdated);
    };
  }, [socket]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!guest || !content.trim()) return;
    setSubmitting(true);
    setFeedback('');
    try {
      const created = await apiFetch<WallMessage>('/api/wall', {
        method: 'POST',
        guestToken: guest.sessionToken,
        body: JSON.stringify({ content: content.trim(), cardTheme })
      });
      setContent('');
      playSendSuccess();
      confetti({
        particleCount: 45,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#F472B6', '#FBCFE8', '#C084FC', '#FDE68A']
      });
      setFeedback(
        created.status === 'APPROVED'
          ? 'ส่งข้อความขึ้นบอร์ดเรียบร้อยแล้ว! 💖'
          : 'ส่งข้อความแล้ว! รอ Mod/พี่ไมเนอร์กดอนุมัติขึ้นบอร์ดสักครู่นะ ✨'
      );
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 pt-8 space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold text-pink-700">
            💌 อยากบอกอะไรกับพี่ไมเนอร์
          </h1>
          <p className="text-sm text-meekor-ink/75">
            ฝากคำอวยพร ความในใจ หรือความประทับใจตลอดปี 2026 ให้สตรีมเมอร์และชาวลูกหมีได้อ่านกัน
          </p>
        </div>

        {/* Form */}
        <section className="glass-card neon-border mx-auto max-w-2xl rounded-3xl p-6">
          {!guest ? (
            <div className="text-center py-4">
              <p className="text-sm text-meekor-ink/80">ตั้งชื่อเล่นลูกหมีก่อนส่งข้อความนะ 🐻</p>
              <Link
                href="/"
                className="mt-3 inline-block rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2 text-xs font-bold text-white shadow-sm"
              >
                ไปตั้งชื่อที่หน้าแรก
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between text-xs font-medium text-pink-600">
                <span>ส่งในชื่อ: 🐾 {guest.displayName}</span>
                <span>{content.length}/320</span>
              </div>
              <textarea
                rows={3}
                maxLength={320}
                value={content}
                onChange={(e) => {
                  playTypePop();
                  setContent(e.target.value);
                }}
                placeholder="พิมพ์ความในใจหรือคำอวยพรส่งท้ายปีให้พี่ไมเนอร์..."
                className="w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-sm text-meekor-ink placeholder:text-pink-300 focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-200"
                required
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(THEMES) as WallMessage['cardTheme'][]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        playClick();
                        setCardTheme(key);
                      }}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                        cardTheme === key
                          ? 'border-pink-400 bg-pink-100 text-pink-700 shadow-sm'
                          : 'border-pink-200 bg-white text-meekor-ink/65 hover:bg-pink-50'
                      }`}
                    >
                      {THEMES[key].label}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-sm font-bold text-white shadow-neon-pink disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? 'กำลังส่ง...' : 'ส่งการ์ดข้อความ'}
                </button>
              </div>
              {feedback && (
                <p className="text-xs font-semibold text-pink-600">{feedback}</p>
              )}
            </form>
          )}
        </section>

        {/* Wall Grid */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {messages.map((msg) => {
            const theme = THEMES[msg.cardTheme] ?? THEMES.pink;
            return (
              <article
                key={msg.id}
                className={`relative rounded-2xl border p-5 shadow-sm transition hover:-translate-y-0.5 ${theme.cls}`}
              >
                {msg.isPinned && (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-pink-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    <Pin className="h-3 w-3" /> ปักหมุด
                  </span>
                )}
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-meekor-ink">
                  “{msg.content}”
                </p>
                <div className="mt-4 flex items-center justify-between text-xs text-pink-600">
                  <span className="font-bold">🐾 {msg.authorName}</span>
                  <Sparkles className="h-3.5 w-3.5 opacity-60" />
                </div>
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
}
