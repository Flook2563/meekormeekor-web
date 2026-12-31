'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Shuffle,
  Sparkles,
  RefreshCw,
  X,
  CheckCircle2,
  Heart,
  RotateCcw
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { CoupleWish } from '@meekor/shared';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { playClick, playSendSuccess } from '@/lib/sfx';

const DISPLAY_BATCH_SIZE = 30;
const READ_STORAGE_KEY = 'meekor_stage_relationship_read_ids';

const CARD_COLORS = [
  'border-pink-300 bg-pink-50/95',
  'border-rose-300 bg-rose-50/95',
  'border-purple-200 bg-purple-50/95',
  'border-amber-200 bg-amber-50/95'
];

const TILTS = [-2.5, -1.2, 1.2, 2.5, -1.8, 1.8];

function sampleWishes(all: CoupleWish[], maxCount: number): CoupleWish[] {
  if (all.length <= maxCount) return all;
  const copy = [...all];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, maxCount);
}

export default function RelationshipStageOBSPage() {
  const { socket, settings, trackRadarEvent } = useApp();
  const [allWishes, setAllWishes] = useState<CoupleWish[]>([]);
  const [visibleWishes, setVisibleWishes] = useState<CoupleWish[]>([]);
  const [shipHeartCount, setShipHeartCount] = useState(0);
  const [spotlight, setSpotlight] = useState<CoupleWish | null>(null);
  const [shuffling, setShuffling] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(READ_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setReadIds(parsed.filter((x) => typeof x === 'string'));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    apiFetch<{ shipHeartCount: number; wishes: CoupleWish[] }>('/api/relationship/extras')
      .then((data) => {
        setShipHeartCount(data.shipHeartCount ?? 0);
        const list = data.wishes ?? [];
        setAllWishes(list);
        setVisibleWishes(sampleWishes(list, DISPLAY_BATCH_SIZE));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onHeart = (payload: { shipHeartCount: number }) => {
      setShipHeartCount((prev) => Math.max(prev, payload.shipHeartCount));
    };
    const onWishNew = (wish: CoupleWish) => {
      setAllWishes((prev) => {
        if (prev.some((w) => w.id === wish.id)) return prev;
        const next = [wish, ...prev];
        setVisibleWishes((curr) =>
          curr.length < DISPLAY_BATCH_SIZE
            ? [wish, ...curr]
            : [wish, ...curr.slice(0, DISPLAY_BATCH_SIZE - 1)]
        );
        return next;
      });
    };
    const onWishesUpdated = (list: CoupleWish[]) => {
      setAllWishes(list);
      setVisibleWishes(sampleWishes(list, DISPLAY_BATCH_SIZE));
    };

    socket.on('relationship:heartUpdated', onHeart);
    socket.on('relationship:wishNew', onWishNew);
    socket.on('relationship:wishesUpdated', onWishesUpdated);
    return () => {
      socket.off('relationship:heartUpdated', onHeart);
      socket.off('relationship:wishNew', onWishNew);
      socket.off('relationship:wishesUpdated', onWishesUpdated);
    };
  }, [socket]);

  function persistReadIds(next: string[]) {
    setReadIds(next);
    try {
      localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function markAsRead(id: string) {
    if (readIds.includes(id)) return;
    persistReadIds([...readIds, id]);
  }

  function toggleRead(id: string) {
    playClick();
    if (readIds.includes(id)) {
      persistReadIds(readIds.filter((x) => x !== id));
    } else {
      persistReadIds([...readIds, id]);
    }
  }

  function resetAllRead() {
    playClick();
    persistReadIds([]);
  }

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const readCount = useMemo(
    () => allWishes.filter((w) => readSet.has(w.id)).length,
    [allWishes, readSet]
  );

  function handleRandomSpotlight() {
    if (allWishes.length === 0 || shuffling) return;
    setShuffling(true);

    const workingRead = new Set(readIds);
    if (spotlight) workingRead.add(spotlight.id);

    let unread = allWishes.filter((w) => !workingRead.has(w.id));
    if (unread.length === 0) {
      unread = allWishes.filter((w) => w.id !== spotlight?.id);
      if (unread.length === 0) unread = allWishes;
    }

    const picked = unread[Math.floor(Math.random() * unread.length)];
    workingRead.add(picked.id);
    persistReadIds(Array.from(workingRead));

    let ticks = 0;
    const timer = setInterval(() => {
      ticks += 1;
      setSpotlight(allWishes[Math.floor(Math.random() * allWishes.length)]);
      if (ticks >= 7) {
        clearInterval(timer);
        setSpotlight(picked);
        setShuffling(false);
        trackRadarEvent(
          'WISH_READ',
          `สุ่มเปิดอ่านคำอวยพรของ "${picked.authorName}"`,
          picked.content.slice(0, 90)
        );
        playSendSuccess();
        confetti({
          particleCount: 45,
          spread: 65,
          origin: { y: 0.6 },
          colors: ['#F472B6', '#FBCFE8', '#FDE68A', '#C084FC']
        });
      }
    }, 75);
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-gradient-to-br from-[#FFF4F8] via-[#FCE7F3] to-[#F3E8FF] p-6 sm:p-8">
      {/* Header */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-4 pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-pink-700 sm:text-3xl">
              💕 คำอวยพรให้ {settings.coupleGirlName} & {settings.coupleBoyName}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-300 bg-white/90 px-3.5 py-1 text-xs font-bold text-rose-500 shadow-sm">
              <Heart className="h-3.5 w-3.5 fill-rose-500" />
              🐻❤️🐥 {shipHeartCount.toLocaleString()} ดวง
            </span>
          </div>
          <p className="mt-1 text-sm text-meekor-ink/70">
            ทั้งหมด <strong className="text-pink-600">{allWishes.length.toLocaleString()}</strong> คำอวยพร •
            อ่านแล้ว <strong className="text-emerald-600">{readCount.toLocaleString()}</strong> ใบ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {readCount > 0 && (
            <button
              type="button"
              onClick={resetAllRead}
              className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white/90 px-3.5 py-2 text-xs font-semibold text-meekor-ink/70 shadow-sm hover:bg-pink-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> รีเซ็ตสถานะอ่าน
            </button>
          )}
          {allWishes.length > DISPLAY_BATCH_SIZE && (
            <button
              type="button"
              onClick={() => {
                playClick();
                setVisibleWishes(sampleWishes(allWishes, DISPLAY_BATCH_SIZE));
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white/90 px-4 py-2 text-xs font-semibold text-pink-600 shadow-sm hover:bg-pink-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> สลับชุดการ์ดบนจอ
            </button>
          )}
          <button
            type="button"
            disabled={allWishes.length === 0 || shuffling}
            onClick={handleRandomSpotlight}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-400 via-rose-400 to-pink-500 px-5 py-2.5 text-sm font-semibold text-white shadow-neon-pink transition hover:brightness-105 active:scale-95 disabled:opacity-40"
          >
            <Shuffle className={`h-4 w-4 ${shuffling ? 'animate-spin' : ''}`} />
            {shuffling ? 'กำลังสุ่มคำอวยพร...' : 'สุ่มคำอวยพรขึ้นอ่าน'}
          </button>
        </div>
      </header>

      {/* Scattered Board */}
      <main className="relative z-10 flex-1">
        {visibleWishes.length === 0 ? (
          <div className="glass-card mx-auto mt-16 max-w-lg rounded-3xl p-12 text-center">
            <Sparkles className="mx-auto h-10 w-10 text-pink-400" />
            <p className="mt-3 text-lg font-bold text-pink-700">ยังไม่มีคำอวยพรให้คู่นี้</p>
            <p className="mt-1 text-sm text-meekor-ink/60">
              เมื่อชาวแชทส่งคำอวยพรในหน้า Relationship การ์ดจะเด้งขึ้นมาตรงนี้แบบ Real-time!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {visibleWishes.map((w, idx) => {
              const colorCls = CARD_COLORS[idx % CARD_COLORS.length];
              const deg = TILTS[idx % TILTS.length];
              const isRead = readSet.has(w.id);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setSpotlight(w);
                    trackRadarEvent(
                      'WISH_READ',
                      `เปิดอ่านคำอวยพรของ "${w.authorName}"`,
                      w.content.slice(0, 90)
                    );
                  }}
                  style={{ transform: `rotate(${deg}deg)` }}
                  className={`group relative flex min-h-[130px] flex-col justify-between rounded-2xl border-2 p-4 text-left shadow-sm transition-all duration-200 hover:z-30 hover:scale-105 hover:opacity-100 hover:shadow-neon-pink ${colorCls} ${
                    isRead ? 'opacity-60' : ''
                  }`}
                >
                  {isRead && (
                    <span className="absolute -right-1.5 -top-2 inline-flex items-center gap-0.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                      <CheckCircle2 className="h-2.5 w-2.5" /> อ่านแล้ว
                    </span>
                  )}
                  <p className="line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-meekor-ink sm:text-sm">
                    “{w.content}”
                  </p>
                  <div className="mt-3 flex items-center justify-between pt-1 text-[11px] font-bold text-pink-600">
                    <span className="truncate">🐾 {w.authorName}</span>
                    <span className="text-[10px] opacity-0 transition group-hover:opacity-100">
                      คลิกขยาย
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>

      {/* Spotlight Reader Modal */}
      {spotlight && (
        <div
          onClick={() => !shuffling && setSpotlight(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/35 p-6 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-3xl rounded-[2.2rem] border-2 border-pink-300 bg-gradient-to-br from-pink-50 via-white to-rose-50 p-10 text-center shadow-neon-pink transition-all sm:p-14 ${
              shuffling ? 'scale-95 opacity-90' : 'scale-100'
            }`}
          >
            <button
              type="button"
              onClick={() => setSpotlight(null)}
              className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-pink-600 shadow-sm hover:bg-white"
            >
              <X className="h-5 w-5" />
            </button>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-100 px-3.5 py-1 text-xs font-bold text-pink-700">
              🐻❤️🐥 คำอวยพรให้ลูกหมี & เป็ด
            </span>

            <p className="mt-6 whitespace-pre-wrap text-2xl font-bold leading-relaxed text-meekor-ink sm:text-4xl">
              “{spotlight.content}”
            </p>

            <p className="mt-8 text-xl font-bold text-pink-600 sm:text-2xl">
              — 🐾 {spotlight.authorName}
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={shuffling}
                onClick={() => toggleRead(spotlight.id)}
                className={`inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold shadow-sm transition ${
                  readSet.has(spotlight.id)
                    ? 'border-emerald-400 bg-emerald-500 text-white hover:bg-emerald-600'
                    : 'border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {readSet.has(spotlight.id) ? 'ติ๊กอ่านแล้ว ✅' : 'ติ๊ก ✅ อ่านแล้ว'}
              </button>
              <button
                type="button"
                disabled={shuffling}
                onClick={handleRandomSpotlight}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-400 via-rose-400 to-pink-500 px-6 py-2.5 text-sm font-semibold text-white shadow-neon-pink transition hover:brightness-105 disabled:opacity-50"
              >
                <Shuffle className={`h-4 w-4 ${shuffling ? 'animate-spin' : ''}`} />
                สุ่มใบถัดไป (ยังไม่อ่าน)
              </button>
              <button
                type="button"
                onClick={() => {
                  markAsRead(spotlight.id);
                  setSpotlight(null);
                }}
                className="rounded-full border border-pink-300 bg-white px-5 py-2.5 text-sm font-semibold text-pink-600 hover:bg-pink-50"
              >
                ปิด (ทำเครื่องหมายอ่านแล้ว)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
