'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Shuffle,
  RefreshCw,
  Users,
  X,
  ChevronLeft,
  ChevronRight,
  Trophy,
  MessageSquareText,
  Vote,
  CheckCircle2,
  RotateCcw
} from 'lucide-react';
import type { QAPrompt, QAResponse } from '@meekor/shared';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { playClick } from '@/lib/sfx';

const READ_STORAGE_KEY = 'meekor_stage_qa_read_ids';

const STAGE_CARD_STYLES = [
  'border-pink-200 bg-white/95',
  'border-purple-200 bg-purple-50/90',
  'border-amber-200 bg-amber-50/90',
  'border-sky-200 bg-sky-50/90'
];

function sampleItems<T>(arr: T[], count: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export default function QAStageOBSPage() {
  const { socket, onlineUsers, trackRadarEvent } = useApp();
  const [prompts, setPrompts] = useState<QAPrompt[]>([]);
  const [responses, setResponses] = useState<QAResponse[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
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

  function resetCurrentPromptRead() {
    playClick();
    const currentSet = new Set(currentResponses.map((r) => r.id));
    persistReadIds(readIds.filter((id) => !currentSet.has(id)));
  }

  useEffect(() => {
    Promise.all([
      apiFetch<QAPrompt[]>('/api/qa/prompts'),
      apiFetch<QAResponse[]>('/api/qa/responses')
    ])
      .then(([p, r]) => {
        setPrompts(p);
        setResponses(r);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onUpdated = (nextPrompts: QAPrompt[]) => setPrompts(nextPrompts);
    const onNewResp = (resp: QAResponse) => setResponses((prev) => [resp, ...prev]);
    socket.on('qa:updated', onUpdated);
    socket.on('qa:responseNew', onNewResp);
    return () => {
      socket.off('qa:updated', onUpdated);
      socket.off('qa:responseNew', onNewResp);
    };
  }, [socket]);

  const current = prompts[activeIdx % Math.max(1, prompts.length)] ?? null;
  const totalVotes = (current?.pollCounts ?? []).reduce((a, b) => a + b, 0);
  const maxVotes = Math.max(0, ...(current?.pollCounts ?? [0]));

  const currentResponses = useMemo(() => {
    if (!current) return [];
    return responses.filter((r) => r.promptId === current.id && r.answerText);
  }, [responses, current]);

  const visibleBoardResponses = useMemo(() => {
    if (shuffledIds && shuffledIds.length > 0) {
      const byId = new Map(currentResponses.map((r) => [r.id, r]));
      const picked = shuffledIds.map((id) => byId.get(id)).filter((x): x is QAResponse => Boolean(x));
      if (picked.length > 0) return picked.slice(0, 9);
    }
    return currentResponses.slice(0, 9);
  }, [currentResponses, shuffledIds]);

  const spotlightIndex = spotlightId
    ? currentResponses.findIndex((r) => r.id === spotlightId)
    : -1;
  const spotlight = spotlightIndex >= 0 ? currentResponses[spotlightIndex] : null;

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const currentReadCount = useMemo(
    () => currentResponses.filter((r) => readSet.has(r.id)).length,
    [currentResponses, readSet]
  );

  function openSpotlight(item: QAResponse, source: 'click' | 'nav' = 'click') {
    setSpotlightId(item.id);
    markAsRead(item.id);
    if (source === 'click') {
      trackRadarEvent(
        'WISH_READ',
        `เปิดอ่านคำตอบ Q&A ของ "${item.authorName}"`,
        (item.answerText ?? '').slice(0, 90)
      );
    }
  }

  function handleShuffleBoard() {
    if (currentResponses.length === 0) return;
    const picked = sampleItems(currentResponses, 9);
    setShuffledIds(picked.map((r) => r.id));
  }

  function handleRandomSpotlight() {
    if (currentResponses.length === 0) return;
    const workingRead = new Set(readIds);
    if (spotlightId) workingRead.add(spotlightId);

    let unread = currentResponses.filter((r) => !workingRead.has(r.id));
    if (unread.length === 0) {
      unread = currentResponses.filter((r) => r.id !== spotlightId);
      if (unread.length === 0) unread = currentResponses;
    }
    const picked = unread[Math.floor(Math.random() * unread.length)];
    workingRead.add(picked.id);
    persistReadIds(Array.from(workingRead));
    playClick();
    setSpotlightId(picked.id);
    trackRadarEvent(
      'WISH_READ',
      `สุ่มเปิดอ่านคำตอบ Q&A ของ "${picked.authorName}"`,
      (picked.answerText ?? '').slice(0, 90)
    );
  }

  return (
    <div className="flex min-h-screen flex-col justify-between px-6 py-5">
      {/* Top 16:9 Stage Header */}
      <header className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={BRAND.avatar}
            alt={BRAND.name}
            className="h-12 w-12 rounded-2xl object-cover ring-2 ring-pink-300 shadow-neon-pink"
          />
          <div>
            <h1 className="text-2xl font-extrabold text-pink-700 neon-text-pink">
              🎤 {BRAND.name} Live Q&A & Awards
            </h1>
            <p className="text-xs font-semibold text-meekor-ink/65">
              ส่งคำตอบและโหวตสดได้ที่หน้าเว็บ <strong>/qa</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {prompts.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setActiveIdx(idx);
                setShuffledIds(null);
                setSpotlightId(null);
              }}
              className={`rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                idx === activeIdx
                  ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-neon-pink'
                  : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
              }`}
            >
              หัวข้อ #{idx + 1}
            </button>
          ))}

          {current?.promptType === 'OPEN_TEXT' && currentResponses.length > 0 && (
            <>
              {currentReadCount > 0 && (
                <button
                  type="button"
                  onClick={resetCurrentPromptRead}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-pink-200 bg-white px-3.5 py-2 text-xs font-bold text-meekor-ink/70 hover:bg-pink-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> รีเซ็ตอ่านแล้ว ({currentReadCount})
                </button>
              )}
              <button
                type="button"
                onClick={handleShuffleBoard}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-purple-300 bg-purple-50 px-3.5 py-2 text-xs font-bold text-purple-700 hover:bg-purple-100"
              >
                <RefreshCw className="h-3.5 w-3.5" /> สุ่มชุดคำตอบ
              </button>
              <button
                type="button"
                onClick={handleRandomSpotlight}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-pink-400 to-purple-500 px-4 py-2 text-xs font-extrabold text-white shadow-neon-pink"
              >
                <Shuffle className="h-3.5 w-3.5" /> สุ่มอ่านขึ้นจอใหญ่
              </button>
            </>
          )}

          <div className="flex items-center gap-1.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700">
            <Users className="h-4 w-4" /> {onlineUsers.toLocaleString()}
          </div>
        </div>
      </header>

      {/* Main 16:9 Stage Content */}
      <main className="mx-auto my-auto w-full max-w-7xl py-6 space-y-6">
        {current ? (
          <>
            {/* Question Hero Banner */}
            <div className="glass-card neon-border rounded-[2rem] px-8 py-6 text-center space-y-2">
              <div className="flex items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3 py-0.5 text-xs font-extrabold text-pink-600">
                  {current.promptType === 'POLL' ? (
                    <>
                      <Vote className="h-3.5 w-3.5" /> Community Award Poll
                    </>
                  ) : (
                    <>
                      <MessageSquareText className="h-3.5 w-3.5" /> คำถามปลายเปิด
                    </>
                  )}
                </span>
                <span className="rounded-full bg-purple-100 px-3 py-0.5 text-xs font-black text-purple-700">
                  {(current.promptType === 'POLL'
                    ? totalVotes
                    : currentResponses.length
                  ).toLocaleString()}{' '}
                  {current.promptType === 'POLL' ? 'โหวตทั้งหมด' : 'คำตอบทั้งหมด'}
                </span>
                {current.promptType === 'OPEN_TEXT' && currentResponses.length > 0 && (
                  <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-black text-emerald-700">
                    อ่านแล้ว {currentReadCount.toLocaleString()} / {currentResponses.length.toLocaleString()}
                  </span>
                )}
              </div>
              <h2 className="text-3xl font-extrabold leading-snug text-meekor-ink sm:text-4xl">
                {current.questionText}
              </h2>
            </div>

            {/* Poll Bars OR 3x3 Answer Cards */}
            {current.promptType === 'POLL' ? (
              <div className="mx-auto max-w-4xl space-y-4">
                {current.options.map((opt, idx) => {
                  const count = current.pollCounts?.[idx] ?? 0;
                  const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                  const isLeading = count > 0 && count === maxVotes;
                  return (
                    <div
                      key={idx}
                      className={`relative overflow-hidden rounded-3xl border-2 bg-white/95 p-5 shadow-sm ${
                        isLeading ? 'border-amber-400 ring-2 ring-amber-200' : 'border-pink-200'
                      }`}
                    >
                      <div
                        style={{ width: `${pct}%` }}
                        className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                          isLeading
                            ? 'bg-gradient-to-r from-pink-300/60 to-amber-200/60'
                            : 'bg-gradient-to-r from-pink-200/50 to-purple-200/50'
                        }`}
                      />
                      <div className="relative z-10 flex items-center justify-between gap-4 text-xl font-extrabold text-meekor-ink">
                        <span className="flex items-center gap-2.5">
                          {isLeading && <Trophy className="h-6 w-6 text-amber-500" />}
                          {opt}
                        </span>
                        <span className="rounded-2xl bg-white/90 px-4 py-1 text-lg font-black text-pink-600 shadow-sm">
                          {count.toLocaleString()} โหวต ({pct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : visibleBoardResponses.length === 0 ? (
              <div className="glass-card rounded-3xl p-12 text-center text-lg text-meekor-ink/60">
                รอคำตอบจากชาวแชท... เข้าหน้า <strong>/qa</strong> เพื่อพิมพ์ส่งขึ้นมาเลย!
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleBoardResponses.map((r, idx) => {
                  const isRead = readSet.has(r.id);
                  return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      playClick();
                      openSpotlight(r, 'click');
                    }}
                    className={`group relative flex min-h-[140px] flex-col justify-between rounded-3xl border-2 p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-pink-400 hover:opacity-100 hover:shadow-neon-pink ${
                      STAGE_CARD_STYLES[idx % STAGE_CARD_STYLES.length]
                    } ${isRead ? 'opacity-60' : ''}`}
                  >
                    {isRead && (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-0.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                        <CheckCircle2 className="h-2.5 w-2.5" /> อ่านแล้ว
                      </span>
                    )}
                    <p className="line-clamp-4 whitespace-pre-wrap pr-12 text-base font-bold leading-relaxed text-meekor-ink sm:text-lg">
                      “{r.answerText}”
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-pink-100/80 pt-2.5">
                      <span className="text-sm font-extrabold text-pink-600">
                        🐾 {r.authorName}
                      </span>
                      <span className="text-[11px] font-semibold text-pink-400 opacity-0 transition group-hover:opacity-100">
                        คลิกขยายอ่าน
                      </span>
                    </div>
                  </button>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <p className="text-center text-lg text-meekor-ink/60">ยังไม่มีหัวข้อ Q&A</p>
        )}
      </main>

      {/* Spotlight Fullscreen Modal for Reading Long Answers on Stream */}
      {spotlight && spotlightIndex >= 0 && (
        <div
          onClick={() => setSpotlightId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/55 p-6 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl rounded-[2.5rem] border-4 border-pink-300 bg-white p-8 sm:p-10 shadow-neon-pink space-y-6"
          >
            <button
              type="button"
              onClick={() => setSpotlightId(null)}
              className="absolute right-5 top-5 rounded-full bg-pink-100 p-2.5 text-pink-600 hover:bg-pink-200"
            >
              <X className="h-5 w-5" />
            </button>

            <span className="inline-block rounded-full bg-pink-100 px-4 py-1 text-xs font-black text-pink-700">
              💬 คำตอบที่ #{spotlightIndex + 1} / {currentResponses.length}
            </span>

            <p className="whitespace-pre-wrap text-2xl font-extrabold leading-relaxed text-meekor-ink sm:text-3xl">
              “{spotlight.answerText}”
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-pink-100 pt-4">
              <span className="text-lg font-extrabold text-pink-600">
                🐾 {spotlight.authorName}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openSpotlight(
                      currentResponses[
                        (spotlightIndex - 1 + currentResponses.length) % currentResponses.length
                      ],
                      'nav'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-pink-200 bg-white px-3.5 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50"
                >
                  <ChevronLeft className="h-4 w-4" /> ก่อนหน้า
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openSpotlight(
                      currentResponses[(spotlightIndex + 1) % currentResponses.length],
                      'nav'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-pink-200 bg-white px-3.5 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50"
                >
                  ถัดไป <ChevronRight className="h-4 w-4" />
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
                  {readSet.has(spotlight.id) ? 'อ่านแล้ว ✓' : 'ติ๊กอ่านแล้ว'}
                </button>
                <button
                  type="button"
                  onClick={handleRandomSpotlight}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-4 py-2 text-xs font-extrabold text-white shadow-neon-pink"
                >
                  <Shuffle className="h-4 w-4" /> สุ่มอ่านต่อ (ยังไม่อ่าน)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="mx-auto w-full max-w-7xl text-right text-xs text-meekor-ink/45">
        OBS Stage View • {BRAND.name}
      </footer>
    </div>
  );
}
