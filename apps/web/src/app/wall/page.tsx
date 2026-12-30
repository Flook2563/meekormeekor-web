'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Send,
  Pin,
  Heart,
  Flame,
  Clock,
  ChevronDown,
  ChevronUp,
  Search,
  Shuffle,
  UserCheck,
  X,
  Sparkles
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { WallMessage } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { AdminStageButton } from '@/components/AdminStageButton';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { playClick, playLike, playSendSuccess, playTypePop } from '@/lib/sfx';

const THEMES: Record<
  WallMessage['cardTheme'],
  { label: string; cls: string; swatch: string; activeBtn: string; inputBorder: string }
> = {
  pink: {
    label: 'ชมพูสตรอว์เบอร์รี',
    cls: 'border-pink-300 bg-pink-50/90',
    swatch: 'bg-pink-300',
    activeBtn: 'border-pink-400 bg-pink-100 text-pink-800',
    inputBorder: 'border-pink-200 focus:border-pink-400 focus:ring-pink-200'
  },
  purple: {
    label: 'ม่วงลาเวนเดอร์',
    cls: 'border-purple-300 bg-purple-50/90',
    swatch: 'bg-purple-300',
    activeBtn: 'border-purple-400 bg-purple-100 text-purple-800',
    inputBorder: 'border-purple-200 focus:border-purple-400 focus:ring-purple-200'
  },
  midnight: {
    label: 'ฟ้าเบบี้บลู',
    cls: 'border-sky-300 bg-sky-50/90',
    swatch: 'bg-sky-300',
    activeBtn: 'border-sky-400 bg-sky-100 text-sky-800',
    inputBorder: 'border-sky-200 focus:border-sky-400 focus:ring-sky-200'
  },
  gold: {
    label: 'ครีมพีช',
    cls: 'border-amber-300 bg-amber-50/90',
    swatch: 'bg-amber-300',
    activeBtn: 'border-amber-400 bg-amber-100 text-amber-800',
    inputBorder: 'border-amber-200 focus:border-amber-400 focus:ring-amber-200'
  },
  mint: {
    label: 'เขียวมิ้นต์',
    cls: 'border-emerald-300 bg-emerald-50/90',
    swatch: 'bg-emerald-300',
    activeBtn: 'border-emerald-400 bg-emerald-100 text-emerald-800',
    inputBorder: 'border-emerald-200 focus:border-emerald-400 focus:ring-emerald-200'
  },
  peach: {
    label: 'ส้มพีชซากุระ',
    cls: 'border-orange-300 bg-orange-50/90',
    swatch: 'bg-orange-300',
    activeBtn: 'border-orange-400 bg-orange-100 text-orange-800',
    inputBorder: 'border-orange-200 focus:border-orange-400 focus:ring-orange-200'
  },
  lemon: {
    label: 'เหลืองลูกเป็ด 🐥',
    cls: 'border-yellow-300 bg-yellow-50/90',
    swatch: 'bg-yellow-300',
    activeBtn: 'border-yellow-400 bg-yellow-100 text-yellow-800',
    inputBorder: 'border-yellow-200 focus:border-yellow-400 focus:ring-yellow-200'
  },
  rose: {
    label: 'กุหลาบไล่เฉด ✨',
    cls: 'border-rose-300 bg-gradient-to-br from-pink-50 via-rose-50 to-purple-50',
    swatch: 'bg-gradient-to-r from-pink-400 to-purple-400',
    activeBtn: 'border-rose-400 bg-rose-100 text-rose-800',
    inputBorder: 'border-rose-200 focus:border-rose-400 focus:ring-rose-200'
  },
  aurora: {
    label: 'พาสเทลสายรุ้ง 🌈',
    cls: 'border-fuchsia-300 bg-gradient-to-br from-pink-50 via-sky-50 to-emerald-50',
    swatch: 'bg-gradient-to-r from-pink-400 via-sky-300 to-emerald-300',
    activeBtn: 'border-fuchsia-400 bg-fuchsia-100 text-fuchsia-800',
    inputBorder: 'border-fuchsia-200 focus:border-fuchsia-400 focus:ring-fuchsia-200'
  }
};

const MESSAGES_PER_PAGE = 18;

export default function MessageWallPage() {
  const { guest, socket } = useApp();
  const [messages, setMessages] = useState<WallMessage[]>([]);
  const [content, setContent] = useState('');
  const [cardTheme, setCardTheme] = useState<WallMessage['cardTheme']>('pink');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [sortBy, setSortBy] = useState<'latest' | 'popular'>('latest');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [randomCard, setRandomCard] = useState<WallMessage | null>(null);
  const [showMessages, setShowMessages] = useState(true);
  const [wallPage, setWallPage] = useState(1);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [likingIds, setLikingIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    apiFetch<WallMessage[]>('/api/wall', { guestToken: guest?.sessionToken })
      .then((all) => {
        setMessages(all);
        const initial: Record<string, boolean> = {};
        for (const m of all) {
          if (m.likedByMe) initial[m.id] = true;
        }
        setLikedIds(initial);
      })
      .catch(() => {});
  }, [guest?.sessionToken]);

  useEffect(() => {
    if (!socket) return;
    const onNew = (msg: WallMessage) => setMessages((prev) => [msg, ...prev]);
    const onUpdated = (all: WallMessage[]) => setMessages(all);
    const onLiked = (payload: { id: string; likesCount: number }) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === payload.id ? { ...m, likesCount: payload.likesCount } : m))
      );
    };
    socket.on('wall:new', onNew);
    socket.on('wall:updated', onUpdated);
    socket.on('wall:liked', onLiked);
    return () => {
      socket.off('wall:new', onNew);
      socket.off('wall:updated', onUpdated);
      socket.off('wall:liked', onLiked);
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

  async function handleLike(id: string) {
    if (!guest || likingIds[id]) return;
    playLike();
    setLikingIds((prev) => ({ ...prev, [id]: true }));
    try {
      const updated = await apiFetch<WallMessage>(`/api/wall/${id}/like`, {
        method: 'POST',
        guestToken: guest.sessionToken
      });
      setLikedIds((prev) => ({ ...prev, [id]: Boolean(updated.likedByMe) }));
    } catch {
      // ignore
    } finally {
      setLikingIds((prev) => ({ ...prev, [id]: false }));
    }
  }

  // Top 3 most-liked message IDs (only if likesCount > 0)
  const topRankMap = useMemo(() => {
    const ranked = [...messages]
      .filter((m) => (m.likesCount ?? 0) > 0)
      .sort((a, b) => {
        const diff = (b.likesCount ?? 0) - (a.likesCount ?? 0);
        if (diff !== 0) return diff;
        return a.createdAt.localeCompare(b.createdAt);
      })
      .slice(0, 3);
    const map: Record<string, 1 | 2 | 3> = {};
    ranked.forEach((m, idx) => {
      map[m.id] = (idx + 1) as 1 | 2 | 3;
    });
    return map;
  }, [messages]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((m) => {
      if (onlyMine && guest) {
        const isMine = m.guestId === guest.id || m.authorName === guest.displayName;
        if (!isMine) return false;
      }
      if (q) {
        return (
          m.authorName.toLowerCase().includes(q) || m.content.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [messages, searchQuery, onlyMine, guest]);

  const displayedMessages = useMemo(() => {
    return [...filteredMessages].sort((a, b) => {
      if (sortBy === 'popular') {
        const diff = (b.likesCount ?? 0) - (a.likesCount ?? 0);
        if (diff !== 0) return diff;
      }
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [filteredMessages, sortBy]);

  function handlePickRandomCard() {
    if (messages.length === 0) return;
    const pool =
      messages.length > 1 && randomCard
        ? messages.filter((m) => m.id !== randomCard.id)
        : messages;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setRandomCard(picked);
    playSendSuccess();
    confetti({
      particleCount: 35,
      spread: 55,
      origin: { y: 0.6 },
      colors: ['#F472B6', '#FBCFE8', '#C084FC', '#FDE68A']
    });
  }

  // Keep randomCard likesCount synced if user likes inside modal
  const activeRandomCard = randomCard
    ? messages.find((m) => m.id === randomCard.id) ?? randomCard
    : null;

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 pt-6 space-y-8">
        <AdminStageButton href="/stage/wall" label="เปิด OBS Stage (Wall)" />
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold text-pink-700">
            💌 อยากบอกอะไรกับพี่ไมเนอร์
          </h1>
          <p className="text-sm text-meekor-ink/75">
            ฝากคำอวยพร ความในใจ หรือความประทับใจตลอดปี 2026 ให้สตรีมเมอร์และชาวแชทได้อ่านกัน
          </p>
        </div>

        {/* Form (Live Theme Preview!) */}
        <section
          className={`mx-auto max-w-2xl rounded-3xl border-2 p-6 shadow-neon-pink transition-all duration-300 ${
            (THEMES[cardTheme] ?? THEMES.pink).cls
          }`}
        >
          {!guest ? (
            <div className="text-center py-4">
              <p className="text-sm text-meekor-ink/80">ตั้งชื่อเล่นก่อนส่งข้อความนะ 💌</p>
              <Link
                href="/"
                className="mt-3 inline-block rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2 text-xs font-bold text-white shadow-sm"
              >
                ไปตั้งชื่อที่หน้าแรก
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-meekor-ink/80">
                <span>
                  ส่งในชื่อ: 🐾 {guest.displayName} •{' '}
                  <span className="text-pink-600">ธีม: {(THEMES[cardTheme] ?? THEMES.pink).label}</span>
                </span>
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
                className={`w-full rounded-2xl border bg-white/85 px-4 py-3 text-sm text-meekor-ink placeholder:text-meekor-ink/35 backdrop-blur-sm transition focus:outline-none focus:ring-2 ${
                  (THEMES[cardTheme] ?? THEMES.pink).inputBorder
                }`}
                required
              />
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(THEMES) as WallMessage['cardTheme'][]).map((key) => {
                    const t = THEMES[key];
                    const selected = cardTheme === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          playClick();
                          setCardTheme(key);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          selected
                            ? `${t.activeBtn} scale-[1.03] shadow-sm`
                            : 'border-white/80 bg-white/80 text-meekor-ink/70 hover:bg-white'
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-full border border-black/10 ${t.swatch}`} />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-medium text-meekor-ink/55">
                    สีการ์ดจะแสดงแบบเดียวกับกล่องนี้ตอนขึ้นบอร์ด ✨
                  </span>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-sm font-bold text-white shadow-neon-pink transition hover:brightness-105 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {submitting ? 'กำลังส่ง...' : 'ส่งการ์ดข้อความ'}
                  </button>
                </div>
              </div>
              {feedback && (
                <p className="text-xs font-semibold text-pink-700">{feedback}</p>
              )}
            </form>
          )}
        </section>

        {/* Sort, Search & Random Bar + Collapsible & Paginated Wall Grid */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="text-base font-bold text-pink-700">
              ข้อความทั้งหมด ({displayedMessages.length.toLocaleString()}
              {displayedMessages.length !== messages.length
                ? ` / ${messages.length.toLocaleString()}`
                : ''}
              )
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              {/* Search input */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pink-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setWallPage(1);
                  }}
                  placeholder="ค้นหาชื่อ หรือคำ..."
                  className="w-40 sm:w-48 rounded-full border border-pink-200 bg-white/95 py-1.5 pl-8 pr-7 text-xs text-meekor-ink placeholder:text-pink-300 focus:border-pink-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setWallPage(1);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-pink-400 hover:text-pink-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Only my messages shortcut */}
              {guest && (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setOnlyMine((v) => !v);
                    setWallPage(1);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    onlyMine
                      ? 'border-pink-400 bg-pink-500 text-white shadow-sm'
                      : 'border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" /> ข้อความของฉัน
                </button>
              )}

              {/* Random pick 1 card */}
              <button
                type="button"
                disabled={messages.length === 0}
                onClick={handlePickRandomCard}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-400 to-purple-400 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-105 active:scale-95 disabled:opacity-40"
              >
                <Shuffle className="h-3.5 w-3.5" /> สุ่มอ่าน 1 ใบ
              </button>

              <div className="inline-flex items-center gap-1 rounded-2xl border border-pink-200 bg-white/90 p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setSortBy('latest');
                    setWallPage(1);
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 text-xs font-bold transition ${
                    sortBy === 'latest'
                      ? 'bg-pink-100 text-pink-700'
                      : 'text-meekor-ink/65 hover:bg-pink-50'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" /> ล่าสุด
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setSortBy('popular');
                    setWallPage(1);
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 text-xs font-bold transition ${
                    sortBy === 'popular'
                      ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                      : 'text-meekor-ink/65 hover:bg-pink-50'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" /> ยอดฮิต
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  playClick();
                  setShowMessages((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white px-3.5 py-1.5 text-xs font-bold text-pink-600 shadow-sm hover:bg-pink-50"
              >
                {showMessages ? (
                  <>
                    ซ่อนข้อความ <ChevronUp className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    เปิดดูข้อความ ({messages.length.toLocaleString()}){' '}
                    <ChevronDown className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>

          {showMessages &&
            (() => {
              const totalPages = Math.max(1, Math.ceil(displayedMessages.length / MESSAGES_PER_PAGE));
              const safePage = Math.min(wallPage, totalPages);
              const startIdx = (safePage - 1) * MESSAGES_PER_PAGE;
              const visibleMessages = displayedMessages.slice(
                startIdx,
                startIdx + MESSAGES_PER_PAGE
              );

              const pages: Array<number | '...'> = [];
              for (let p = 1; p <= totalPages; p++) {
                if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) {
                  pages.push(p);
                } else if (pages[pages.length - 1] !== '...') {
                  pages.push('...');
                }
              }

              return (
                <>
                  {visibleMessages.length === 0 ? (
                    <div className="glass-card rounded-2xl p-8 text-center text-sm text-meekor-ink/60">
                      {onlyMine
                        ? 'คุณยังไม่ได้ส่งข้อความบนบอร์ด ลองเขียนความในใจด้านบนได้เลยนะ 💌'
                        : searchQuery
                          ? `ไม่พบข้อความที่ตรงกับ "${searchQuery}"`
                          : 'ยังไม่มีข้อความบนบอร์ด'}
                    </div>
                  ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {visibleMessages.map((msg) => {
                      const theme = THEMES[msg.cardTheme] ?? THEMES.pink;
                      const isLiked = Boolean(likedIds[msg.id]);
                      const topRank = topRankMap[msg.id];
                      return (
                        <article
                          key={msg.id}
                          className={`relative flex flex-col justify-between rounded-2xl border p-5 shadow-sm transition hover:-translate-y-0.5 ${theme.cls} ${
                            topRank === 1 ? 'ring-2 ring-amber-300 border-amber-300 shadow-md' : ''
                          }`}
                        >
                          {(msg.isPinned || topRank) && (
                            <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
                              {topRank && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black shadow-sm ${
                                    topRank === 1
                                      ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-white'
                                      : topRank === 2
                                        ? 'bg-gradient-to-r from-slate-400 to-slate-500 text-white'
                                        : 'bg-gradient-to-r from-orange-400 to-amber-600 text-white'
                                  }`}
                                >
                                  {topRank === 1 ? '👑 #1 ยอดฮิต' : topRank === 2 ? '🥈 #2 ยอดฮิต' : '🥉 #3 ยอดฮิต'}
                                </span>
                              )}
                              {msg.isPinned && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-pink-500 px-2 py-0.5 text-[10px] font-bold text-white">
                                  <Pin className="h-3 w-3" /> ปักหมุด
                                </span>
                              )}
                            </div>
                          )}
                          <p className="whitespace-pre-wrap text-sm leading-relaxed text-meekor-ink">
                            “{msg.content}”
                          </p>
                          <div className="mt-4 flex items-center justify-between text-xs text-pink-600">
                            <span className="font-bold">🐾 {msg.authorName}</span>
                            <button
                              type="button"
                              disabled={!guest}
                              onClick={() => handleLike(msg.id)}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition active:scale-95 ${
                                isLiked
                                  ? 'border-pink-400 bg-pink-100 text-pink-700'
                                  : 'border-pink-200 bg-white/90 text-pink-600 hover:bg-pink-50'
                              }`}
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${isLiked ? 'fill-pink-500 text-pink-500' : ''}`}
                              />
                              {(msg.likesCount ?? 0).toLocaleString()}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  )}

                  {totalPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <p className="text-xs font-semibold text-meekor-ink/60">
                        แสดง {(startIdx + 1).toLocaleString()}–
                        {Math.min(
                          displayedMessages.length,
                          startIdx + MESSAGES_PER_PAGE
                        ).toLocaleString()}{' '}
                        จาก {displayedMessages.length.toLocaleString()} ข้อความ (หน้า {safePage} /{' '}
                        {totalPages})
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => {
                            playClick();
                            setWallPage(safePage - 1);
                          }}
                          className="rounded-full border border-pink-200 bg-white px-3.5 py-1.5 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                        >
                          ← ก่อนหน้า
                        </button>
                        {pages.map((p, idx) =>
                          p === '...' ? (
                            <span key={`dots-${idx}`} className="px-1 text-xs text-meekor-ink/40">
                              ...
                            </span>
                          ) : (
                            <button
                              key={p}
                              type="button"
                              onClick={() => {
                                playClick();
                                setWallPage(p);
                              }}
                              className={`h-8 min-w-[32px] rounded-full px-2.5 text-xs font-extrabold transition ${
                                p === safePage
                                  ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-neon-pink'
                                  : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                              }`}
                            >
                              {p}
                            </button>
                          )
                        )}
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => {
                            playClick();
                            setWallPage(safePage + 1);
                          }}
                          className="rounded-full border border-pink-200 bg-white px-3.5 py-1.5 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                        >
                          ถัดไป →
                        </button>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
        </section>
      </main>

      {/* Random Pick Spotlight Popup */}
      {activeRandomCard && (
        <div
          onClick={() => setRandomCard(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/45 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-xl rounded-3xl border-2 p-7 sm:p-9 text-center shadow-neon-pink ${
              (THEMES[activeRandomCard.cardTheme] ?? THEMES.pink).cls
            }`}
          >
            <button
              type="button"
              onClick={() => setRandomCard(null)}
              className="absolute right-4 top-4 rounded-full bg-white/85 p-2 text-pink-600 shadow-sm hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-xs font-extrabold text-pink-600 shadow-sm">
              <Sparkles className="h-3.5 w-3.5" /> สุ่มการ์ดความในใจ 1 ใบ
            </span>

            <p className="mt-5 whitespace-pre-wrap text-lg font-bold leading-relaxed text-meekor-ink sm:text-xl">
              “{activeRandomCard.content}”
            </p>

            <div className="mt-6 flex items-center justify-center gap-3">
              <span className="text-sm font-extrabold text-pink-700">
                — 🐾 {activeRandomCard.authorName}
              </span>
              <button
                type="button"
                disabled={!guest}
                onClick={() => handleLike(activeRandomCard.id)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition active:scale-95 ${
                  likedIds[activeRandomCard.id]
                    ? 'border-pink-400 bg-pink-100 text-pink-700'
                    : 'border-pink-200 bg-white/95 text-pink-600 hover:bg-pink-50'
                }`}
              >
                <Heart
                  className={`h-3.5 w-3.5 ${
                    likedIds[activeRandomCard.id] ? 'fill-pink-500 text-pink-500' : ''
                  }`}
                />
                {(activeRandomCard.likesCount ?? 0).toLocaleString()}
              </button>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handlePickRandomCard}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-purple-400 px-5 py-2.5 text-xs font-extrabold text-white shadow-neon-pink transition hover:brightness-105"
              >
                <Shuffle className="h-3.5 w-3.5" /> สุ่มใบถัดไป
              </button>
              <button
                type="button"
                onClick={() => setRandomCard(null)}
                className="rounded-xl border border-pink-200 bg-white/90 px-4 py-2.5 text-xs font-bold text-pink-600 hover:bg-white"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
