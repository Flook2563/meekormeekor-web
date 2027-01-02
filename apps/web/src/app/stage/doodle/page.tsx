'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Palette,
  Shuffle,
  Users,
  X,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RefreshCw,
  CheckCircle2,
  RotateCcw,
  Download,
  ImageDown
} from 'lucide-react';
import type { DoodleItem } from '@meekor/shared';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { playClick, playShutter } from '@/lib/sfx';
import { downloadDoodle } from '@/lib/doodleDownload';

const READ_STORAGE_KEY = 'meekor_stage_doodle_read_ids';

function resolveImg(url: string) {
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

function pickRandomBoard(all: DoodleItem[], maxCount = 16): DoodleItem[] {
  const pool = [...all];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, maxCount);
}

export default function DoodleStagePage() {
  const { socket, onlineUsers, trackRadarEvent } = useApp();
  const [doodles, setDoodles] = useState<DoodleItem[]>([]);
  const [boardDoodles, setBoardDoodles] = useState<DoodleItem[]>([]);
  const [autoRotateBoard, setAutoRotateBoard] = useState(true);
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const [autoSlide, setAutoSlide] = useState(false);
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

  function persistReadIds(next: string[]) {
    setReadIds(next);
    try {
      localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function markAsRead(id: string) {
    setReadIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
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
    () => doodles.filter((d) => readSet.has(d.id)).length,
    [doodles, readSet]
  );

  useEffect(() => {
    apiFetch<DoodleItem[]>('/api/doodles')
      .then((all) => {
        setDoodles(all);
        setBoardDoodles(all.slice(0, 16));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (item: DoodleItem) => {
      setDoodles((prev) => [item, ...prev]);
      setBoardDoodles((prev) => [item, ...prev.filter((d) => d.id !== item.id)].slice(0, 16));
    };
    const onUpdated = (all: DoodleItem[]) => {
      setDoodles(all);
      setBoardDoodles(all.slice(0, 16));
      setSpotlightId(null);
    };
    socket.on('doodle:new', onNew);
    socket.on('doodle:updated', onUpdated);
    return () => {
      socket.off('doodle:new', onNew);
      socket.off('doodle:updated', onUpdated);
    };
  }, [socket]);

  const shuffleBoard = useCallback(() => {
    setDoodles((current) => {
      if (current.length > 0) {
        setBoardDoodles(pickRandomBoard(current, 16));
      }
      return current;
    });
  }, []);

  // Auto-rotate 16-card board every 15s when > 16 drawings exist and toggle is ON
  useEffect(() => {
    if (!autoRotateBoard || doodles.length <= 16 || spotlightId !== null) return;
    const timer = setInterval(() => {
      setBoardDoodles(pickRandomBoard(doodles, 16));
    }, 15_000);
    return () => clearInterval(timer);
  }, [autoRotateBoard, doodles, spotlightId]);

  const spotlightIndex = spotlightId ? doodles.findIndex((d) => d.id === spotlightId) : -1;
  const spotlight = spotlightIndex >= 0 ? doodles[spotlightIndex] : null;

  useEffect(() => {
    if (!autoSlide || doodles.length === 0) return;
    const timer = setInterval(() => {
      setSpotlightId((prevId) => {
        if (!prevId) return doodles[0]?.id ?? null;
        const idx = doodles.findIndex((d) => d.id === prevId);
        const nextIdx = idx >= 0 ? (idx + 1) % doodles.length : 0;
        return doodles[nextIdx]?.id ?? null;
      });
    }, 6000);
    return () => clearInterval(timer);
  }, [autoSlide, doodles]);

  function openSpotlight(item: DoodleItem, source: 'click' | 'random' | 'nav' = 'click') {
    setSpotlightId(item.id);
    markAsRead(item.id);
    if (source !== 'nav') {
      trackRadarEvent(
        'MEDIA',
        source === 'random'
          ? `สุ่มเปิดดูภาพวาดของ "${item.authorName}"`
          : `เปิดดูภาพวาดของ "${item.authorName}"`
      );
    }
  }

  function pickRandomSpotlight() {
    if (doodles.length === 0) return;
    const workingRead = new Set(readIds);
    if (spotlightId) workingRead.add(spotlightId);

    let pool = doodles.filter((d) => !workingRead.has(d.id));
    if (pool.length === 0) {
      pool = doodles.filter((d) => d.id !== spotlightId);
      if (pool.length === 0) pool = doodles;
    }
    const picked = pool[Math.floor(Math.random() * pool.length)];
    workingRead.add(picked.id);
    persistReadIds(Array.from(workingRead));
    playClick();
    setSpotlightId(picked.id);
    trackRadarEvent('MEDIA', `สุ่มเปิดดูภาพวาดของ "${picked.authorName}"`);
  }

  return (
    <div className="min-h-screen overflow-hidden px-6 py-5">
      {/* Top 16:9 Stage Header */}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={BRAND.avatar}
            alt={BRAND.name}
            className="h-12 w-12 rounded-2xl object-cover ring-2 ring-pink-300 shadow-neon-pink"
          />
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-pink-700 neon-text-pink">
              <Palette className="h-6 w-6 text-pink-500" /> {BRAND.name} Live Doodle Gallery
            </h1>
            <p className="text-xs font-semibold text-meekor-ink/70">
              วาดรูปส่งขึ้นจอสดได้ที่หน้าเว็บ <strong>/doodle</strong> • ภาพทั้งหมด{' '}
              <strong className="text-pink-600">{doodles.length.toLocaleString()}</strong> รูป • ดูแล้ว{' '}
              <strong className="text-emerald-600">{readCount.toLocaleString()}</strong> รูป
              {doodles.length > 16 && autoRotateBoard ? ' • สุ่มหมุนกระดานทุก 15 วิ' : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {readCount > 0 && (
            <button
              type="button"
              onClick={resetAllRead}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-pink-200 bg-white px-3.5 py-2 text-xs font-bold text-meekor-ink/70 hover:bg-pink-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> รีเซ็ตดูแล้ว
            </button>
          )}

          <button
            type="button"
            disabled={doodles.length <= 1}
            onClick={shuffleBoard}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-purple-300 bg-purple-50 px-3.5 py-2 text-xs font-bold text-purple-700 hover:bg-purple-100 active:scale-95 disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" /> สุ่มชุดบนกระดาน
          </button>

          <button
            type="button"
            onClick={() => setAutoRotateBoard((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-bold transition ${
              autoRotateBoard
                ? 'border-sky-300 bg-sky-50 text-sky-700'
                : 'border-pink-200 bg-white text-meekor-ink/60'
            }`}
          >
            🔄 หมุนกระดานอัตโนมัติ: {autoRotateBoard ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            disabled={doodles.length === 0}
            onClick={pickRandomSpotlight}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-pink-400 to-rose-400 px-4 py-2 text-xs font-extrabold text-white shadow-neon-pink transition hover:brightness-105 active:scale-95 disabled:opacity-40"
          >
            <Shuffle className="h-4 w-4" /> สุ่มภาพขึ้นจอใหญ่
          </button>

          <button
            type="button"
            disabled={doodles.length === 0}
            onClick={() => {
              setAutoSlide((prev) => {
                const next = !prev;
                if (next && !spotlightId && doodles.length > 0) {
                  setSpotlightId(doodles[0].id);
                }
                return next;
              });
            }}
            className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-bold transition disabled:opacity-40 ${
              autoSlide
                ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                : 'border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
            }`}
          >
            {autoSlide ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            สไลด์โชว์: {autoSlide ? 'ON' : 'OFF'}
          </button>

          <div className="flex items-center gap-1.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700">
            <Users className="h-4 w-4" /> {onlineUsers.toLocaleString()} ออนไลน์
          </div>
        </div>
      </header>

      {/* Main 16:9 Doodle Wall Grid */}
      {boardDoodles.length === 0 ? (
        <div className="glass-card neon-border mx-auto mt-16 max-w-2xl rounded-3xl p-12 text-center space-y-3">
          <p className="text-6xl">🎨🐻</p>
          <h2 className="text-3xl font-extrabold text-pink-700">รอรับผลงานศิลปะจากชาวแชท!</h2>
          <p className="text-base text-meekor-ink/70">
            เข้าหน้า <strong>/doodle</strong> แล้ววาดรูปน่ารักๆ ส่งขึ้นมาโชว์บนจอไลฟ์สดได้เลย!
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {boardDoodles.map((d) => {
            const isRead = readSet.has(d.id);
            return (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                playClick();
                openSpotlight(d, 'click');
              }}
              className={`group relative glass-card flex flex-col overflow-hidden rounded-3xl border-2 border-pink-200/90 bg-white/95 p-3 text-left shadow-sm transition hover:-translate-y-1 hover:border-pink-400 hover:opacity-100 hover:shadow-neon-pink ${
                isRead ? 'opacity-60' : ''
              }`}
            >
              {isRead && (
                <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-0.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                  <CheckCircle2 className="h-2.5 w-2.5" /> ดูแล้ว
                </span>
              )}
              <div className="overflow-hidden rounded-2xl border border-pink-100 bg-white">
                <img
                  src={resolveImg(d.imageUrl)}
                  alt={`วาดโดย ${d.authorName}`}
                  className="aspect-[600/380] w-full object-contain transition duration-300 group-hover:scale-105"
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between px-1">
                <span className="truncate text-sm font-extrabold text-pink-700">
                  🐾 {d.authorName}
                </span>
                <span className="text-[10px] font-bold text-pink-400">คลิกขยาย</span>
              </div>
            </button>
            );
          })}
        </section>
      )}

      {/* Fullscreen Spotlight Overlay */}
      {spotlight && spotlightIndex >= 0 && (
        <div
          onClick={() => {
            setSpotlightId(null);
            setAutoSlide(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/55 p-6 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl rounded-[2rem] border-4 border-pink-300 bg-white p-6 shadow-neon-pink space-y-4"
          >
            <button
              type="button"
              onClick={() => {
                setSpotlightId(null);
                setAutoSlide(false);
              }}
              className="absolute right-5 top-5 rounded-full bg-pink-100 p-2.5 text-pink-600 hover:bg-pink-200"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 pr-12">
              <span className="rounded-full bg-pink-100 px-3.5 py-1 text-xs font-black text-pink-700">
                🎨 ผลงานที่ #{spotlightIndex + 1} / {doodles.length}
              </span>
              <h2 className="text-xl font-extrabold text-meekor-ink">
                วาดโดย: <span className="text-pink-600">🐾 {spotlight.authorName}</span>
              </h2>
            </div>

            <div className="overflow-hidden rounded-3xl border-2 border-pink-100 bg-white p-2">
              <img
                src={resolveImg(spotlight.imageUrl)}
                alt={spotlight.authorName}
                className="max-h-[65vh] w-full rounded-2xl object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openSpotlight(
                      doodles[(spotlightIndex - 1 + doodles.length) % doodles.length],
                      'nav'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-pink-200 bg-white px-4 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50"
                >
                  <ChevronLeft className="h-4 w-4" /> ภาพก่อนหน้า
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openSpotlight(doodles[(spotlightIndex + 1) % doodles.length], 'nav')
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-pink-200 bg-white px-4 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50"
                >
                  ภาพถัดไป <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleRead(spotlight.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    readSet.has(spotlight.id)
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                      : 'border-pink-200 bg-white text-meekor-ink/70 hover:bg-pink-50'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {readSet.has(spotlight.id) ? 'ดูแล้ว ✓' : 'ติ๊กดูแล้ว'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playShutter();
                    downloadDoodle(spotlight.imageUrl, spotlight.authorName, false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-3.5 py-2 text-xs font-bold text-pink-700 hover:bg-pink-50"
                >
                  <Download className="h-3.5 w-3.5" /> โหลดเฉพาะภาพ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playShutter();
                    downloadDoodle(spotlight.imageUrl, spotlight.authorName, true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2 text-xs font-bold text-purple-700 hover:bg-purple-100"
                >
                  <ImageDown className="h-3.5 w-3.5" /> โหลดภาพ + ชื่อคนวาด
                </button>
                <button
                  type="button"
                  onClick={pickRandomSpotlight}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2 text-xs font-extrabold text-white shadow-neon-pink"
                >
                  <Shuffle className="h-4 w-4" /> สุ่มภาพถัดไป (ยังไม่ได้ดู)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
