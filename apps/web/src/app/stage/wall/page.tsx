'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Shuffle, Sparkles, RefreshCw, Download, X, Pin } from 'lucide-react';
import type { WallMessage } from '@meekor/shared';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';

const DISPLAY_BATCH_SIZE = 30;

const CARD_STYLES: Record<WallMessage['cardTheme'], string> = {
  pink: 'border-pink-300 bg-pink-50/95 text-meekor-ink',
  purple: 'border-purple-300 bg-purple-50/95 text-meekor-ink',
  midnight: 'border-sky-300 bg-sky-50/95 text-meekor-ink',
  gold: 'border-amber-300 bg-amber-50/95 text-meekor-ink',
  mint: 'border-emerald-300 bg-emerald-50/95 text-meekor-ink'
};

const TILTS = [-3.5, -2, -1, 1, 2, 3.5, -2.5, 2.5];

function sampleCards(all: WallMessage[], maxCount: number): WallMessage[] {
  if (all.length <= maxCount) return all;
  const pinned = all.filter((m) => m.isPinned);
  const rest = all.filter((m) => !m.isPinned);
  // Fisher-Yates shuffle on rest
  const copy = [...rest];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return [...pinned, ...copy].slice(0, maxCount);
}

function exportMessagesToCsv(messages: WallMessage[]) {
  const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const headers = ['ลำดับ', 'ชื่อคนส่ง', 'ข้อความ', 'สีการ์ด', 'ปักหมุด', 'เวลาที่ส่ง'];
  const rows = messages.map((m, idx) => [
    String(idx + 1),
    escapeCell(m.authorName),
    escapeCell(m.content),
    escapeCell(m.cardTheme),
    m.isPinned ? 'ใช่' : 'ไม่',
    escapeCell(new Date(m.createdAt).toLocaleString('th-TH'))
  ]);

  // UTF-8 BOM so Thai characters open cleanly in Excel & Google Sheets
  const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `meekormeekor-wall-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WallStageOBSPage() {
  const { socket } = useApp();
  const [allMessages, setAllMessages] = useState<WallMessage[]>([]);
  const [visibleCards, setVisibleCards] = useState<WallMessage[]>([]);
  const [spotlight, setSpotlight] = useState<WallMessage | null>(null);
  const [shuffling, setShuffling] = useState(false);
  const [hoveredCard, setHoveredCard] = useState<WallMessage | null>(null);
  const readIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    apiFetch<WallMessage[]>('/api/wall')
      .then((list) => {
        setAllMessages(list);
        setVisibleCards(sampleCards(list, DISPLAY_BATCH_SIZE));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (msg: WallMessage) => {
      setAllMessages((prev) => {
        const next = [msg, ...prev];
        setVisibleCards((curr) =>
          curr.length < DISPLAY_BATCH_SIZE ? [msg, ...curr] : [msg, ...curr.slice(0, DISPLAY_BATCH_SIZE - 1)]
        );
        return next;
      });
    };
    const onUpdated = (all: WallMessage[]) => {
      setAllMessages(all);
      setVisibleCards(sampleCards(all, DISPLAY_BATCH_SIZE));
    };
    socket.on('wall:new', onNew);
    socket.on('wall:updated', onUpdated);
    return () => {
      socket.off('wall:new', onNew);
      socket.off('wall:updated', onUpdated);
    };
  }, [socket]);

  // Pick a random card from the ENTIRE pool (e.g. 1,000+ messages), avoiding repeats until all read
  function handleRandomSpotlight() {
    if (allMessages.length === 0 || shuffling) return;
    setShuffling(true);

    let unread = allMessages.filter((m) => !readIdsRef.current.has(m.id));
    if (unread.length === 0) {
      readIdsRef.current.clear();
      unread = allMessages;
    }

    const picked = unread[Math.floor(Math.random() * unread.length)];
    readIdsRef.current.add(picked.id);

    // Quick fun shuffle preview before landing on the picked card
    let ticks = 0;
    const timer = setInterval(() => {
      ticks += 1;
      const temp = allMessages[Math.floor(Math.random() * allMessages.length)];
      setSpotlight(temp);
      if (ticks >= 7) {
        clearInterval(timer);
        setSpotlight(picked);
        setShuffling(false);
      }
    }, 75);
  }

  function handleReshuffleBoard() {
    setVisibleCards(sampleCards(allMessages, DISPLAY_BATCH_SIZE));
  }

  const cardRotations = useMemo(() => {
    const map: Record<string, number> = {};
    visibleCards.forEach((m, idx) => {
      map[m.id] = TILTS[idx % TILTS.length];
    });
    return map;
  }, [visibleCards]);

  return (
    <div className="relative flex min-h-screen flex-col p-6 sm:p-8">
      {/* Top Bar */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-4 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold text-pink-700">
            💌 ข้อความจากคนดูถึงพี่ไมเนอร์
          </h1>
          <p className="text-sm text-meekor-ink/70">
            ทั้งหมด <strong className="text-pink-600">{allMessages.length.toLocaleString()}</strong> การ์ด
            {allMessages.length > DISPLAY_BATCH_SIZE && (
              <span> • กำลังสุ่มแสดงบนบอร์ด {visibleCards.length} ใบ (ชี้เมาส์เพื่ออ่าน หรือกดสุ่มจากทั้งหมด)</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {allMessages.length > DISPLAY_BATCH_SIZE && (
            <button
              type="button"
              onClick={handleReshuffleBoard}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-pink-200 bg-white/90 px-4 py-2.5 text-xs font-bold text-pink-600 shadow-sm transition hover:bg-pink-50"
            >
              <RefreshCw className="h-4 w-4" /> สลับชุดการ์ดบนจอ
            </button>
          )}

          <button
            type="button"
            disabled={allMessages.length === 0}
            onClick={() => exportMessagesToCsv(allMessages)}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700 shadow-sm transition hover:bg-emerald-100 disabled:opacity-40"
          >
            <Download className="h-4 w-4" /> Export Sheet (CSV)
          </button>

          <button
            type="button"
            disabled={allMessages.length === 0 || shuffling}
            onClick={handleRandomSpotlight}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-400 via-rose-400 to-purple-400 px-5 py-2.5 text-sm font-bold text-white shadow-neon-pink transition hover:brightness-105 active:scale-95 disabled:opacity-40"
          >
            <Shuffle className={`h-4 w-4 ${shuffling ? 'animate-spin' : ''}`} />
            {shuffling ? 'กำลังสุ่มการ์ด...' : 'สุ่มการ์ดขึ้นอ่าน'}
          </button>
        </div>
      </header>

      {/* Scattered Full-Screen Card Board */}
      <main className="relative z-10 flex-1">
        {visibleCards.length === 0 ? (
          <div className="glass-card mx-auto mt-16 max-w-lg rounded-3xl p-12 text-center">
            <Sparkles className="mx-auto h-10 w-10 text-pink-400" />
            <p className="mt-3 text-lg font-bold text-pink-700">ยังไม่มีข้อความบนบอร์ด</p>
            <p className="mt-1 text-sm text-meekor-ink/60">
              เมื่อคนดูส่งข้อความเข้ามา การ์ดจะกระจายเต็มหน้าจอตรงนี้แบบ Real-time!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {visibleCards.map((m) => {
              const style = CARD_STYLES[m.cardTheme] ?? CARD_STYLES.pink;
              const deg = cardRotations[m.id] ?? 0;
              const isHovered = hoveredCard?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onMouseEnter={() => setHoveredCard(m)}
                  onMouseLeave={() => setHoveredCard((curr) => (curr?.id === m.id ? null : curr))}
                  onClick={() => setSpotlight(m)}
                  style={{
                    transform: isHovered ? 'rotate(0deg) scale(1.08)' : `rotate(${deg}deg)`
                  }}
                  className={`group relative flex min-h-[135px] flex-col justify-between rounded-2xl border-2 p-4 text-left shadow-sm transition-all duration-200 hover:z-30 hover:shadow-neon-pink ${style}`}
                >
                  {m.isPinned && (
                    <span className="absolute -right-1.5 -top-2 inline-flex items-center gap-0.5 rounded-full bg-pink-500 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                      <Pin className="h-2.5 w-2.5" /> ปักหมุด
                    </span>
                  )}

                  <p
                    className={`whitespace-pre-wrap text-xs leading-relaxed sm:text-sm ${
                      isHovered ? '' : 'line-clamp-4'
                    }`}
                  >
                    “{m.content}”
                  </p>

                  <div className="mt-3 flex items-center justify-between pt-1 text-[11px] font-bold text-pink-600">
                    <span className="truncate">🐾 {m.authorName}</span>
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

      {/* Hover Quick-Read Floating Preview Bar (bottom center) */}
      {hoveredCard && !spotlight && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-30 w-[92%] max-w-2xl -translate-x-1/2">
          <div className="glass-card neon-border rounded-2xl px-6 py-4 text-center shadow-neon-pink">
            <p className="text-base font-bold text-meekor-ink sm:text-lg">
              “{hoveredCard.content}”
            </p>
            <p className="mt-1 text-xs font-bold text-pink-600">— 🐾 {hoveredCard.authorName}</p>
          </div>
        </div>
      )}

      {/* Center Spotlight Modal when Randomizing or Clicking a Card */}
      {spotlight && (
        <div
          onClick={() => !shuffling && setSpotlight(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/35 p-6 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-3xl rounded-[2.2rem] border-2 p-10 text-center shadow-neon-pink transition-all sm:p-14 ${
              CARD_STYLES[spotlight.cardTheme] ?? CARD_STYLES.pink
            } ${shuffling ? 'scale-95 opacity-90' : 'scale-100'}`}
          >
            <button
              type="button"
              onClick={() => setSpotlight(null)}
              className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-pink-600 shadow-sm hover:bg-white"
              title="ปิด"
            >
              <X className="h-5 w-5" />
            </button>

            <Sparkles className="mx-auto h-10 w-10 text-pink-400" />

            <p className="mt-6 whitespace-pre-wrap text-2xl font-bold leading-relaxed text-meekor-ink sm:text-4xl">
              “{spotlight.content}”
            </p>

            <p className="mt-8 text-xl font-extrabold text-pink-600 sm:text-2xl">
              — 🐾 {spotlight.authorName}
            </p>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={shuffling}
                onClick={handleRandomSpotlight}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-400 via-rose-400 to-purple-400 px-6 py-3 text-sm font-bold text-white shadow-neon-pink transition hover:brightness-105 disabled:opacity-50"
              >
                <Shuffle className={`h-4 w-4 ${shuffling ? 'animate-spin' : ''}`} />
                สุ่มการ์ดใบถัดไป
              </button>
              <button
                type="button"
                onClick={() => setSpotlight(null)}
                className="rounded-2xl border border-pink-300 bg-white/90 px-5 py-3 text-sm font-bold text-pink-600 hover:bg-white"
              >
                กลับไปดูบอร์ดทั้งหมด
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
