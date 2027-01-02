'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Shuffle,
  Play,
  Pause,
  VolumeX,
  CheckCircle2,
  Circle,
  RotateCcw,
  Users,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pin,
  Heart,
  Sparkles,
  Eye,
  Repeat,
  Search,
  Flame
} from 'lucide-react';
import type { VoiceTapeItem } from '@meekor/shared';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';
import { playClick, playReveal, playTick, playVictory } from '@/lib/sfx';
import {
  TAPE_COLOR_MAP,
  VOICE_TAGS,
  buildPageNumbers,
  formatVoiceTime,
  getFilterMeta
} from '@/lib/voiceAudio';

const READ_STORAGE_KEY = 'meekor_stage_voice_read_ids';
const STAGE_PER_PAGE = 12;
const SPEEDS = [0.75, 1, 1.5] as const;

function resolveAudioUrl(url: string) {
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

export default function VoiceStagePage() {
  const { socket, onlineUsers, trackRadarEvent } = useApp();
  const [tapes, setTapes] = useState<VoiceTapeItem[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [statusFilter, setStatusFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [tagFilter, setTagFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'latest' | 'popular'>('latest');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoNext, setAutoNext] = useState(false);
  const [autoNextPending, setAutoNextPending] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bars, setBars] = useState<number[]>(() => Array(32).fill(12));

  // Roulette state
  const [rouletteItem, setRouletteItem] = useState<VoiceTapeItem | null>(null);
  const rouletteActiveRef = useRef(false);
  const autoNextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef(false);
  const rafRef = useRef<number | null>(null);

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

  const persistReadIds = useCallback((next: string[]) => {
    setReadIds(next);
    try {
      localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const markAsRead = useCallback((id: string) => {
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
  }, []);

  const toggleRead = useCallback(
    (id: string) => {
      playClick();
      if (readIds.includes(id)) {
        persistReadIds(readIds.filter((x) => x !== id));
      } else {
        persistReadIds([...readIds, id]);
      }
    },
    [readIds, persistReadIds]
  );

  useEffect(() => {
    apiFetch<VoiceTapeItem[]>('/api/voice')
      .then((list) => {
        setTapes(list);
        if (list.length > 0) setActiveId((prev) => prev ?? list[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (item: VoiceTapeItem) => {
      setTapes((prev) => [item, ...prev.filter((t) => t.id !== item.id)]);
    };
    const onUpdated = (list: VoiceTapeItem[]) => {
      setTapes(list);
    };
    const onLiked = (payload: { id: string; likesCount: number }) => {
      setTapes((prev) =>
        prev.map((t) => (t.id === payload.id ? { ...t, likesCount: payload.likesCount } : t))
      );
    };
    socket.on('voice:new', onNew);
    socket.on('voice:updated', onUpdated);
    socket.on('voice:liked', onLiked);
    return () => {
      socket.off('voice:new', onNew);
      socket.off('voice:updated', onUpdated);
      socket.off('voice:liked', onLiked);
    };
  }, [socket]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const readCount = useMemo(
    () => tapes.filter((t) => readSet.has(t.id)).length,
    [tapes, readSet]
  );

  const filteredTapes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tapes.filter((t) => {
      if (statusFilter === 'unread' && readSet.has(t.id)) return false;
      if (statusFilter === 'read' && !readSet.has(t.id)) return false;
      if (tagFilter !== 'ALL' && t.tag !== tagFilter) return false;
      if (q) {
        const revealed = !t.isMystery || Boolean(revealedIds[t.id]);
        const author = revealed ? t.authorName : 'เทปปริศนา';
        if (
          !t.title.toLowerCase().includes(q) &&
          !author.toLowerCase().includes(q) &&
          !t.tag.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'popular') {
        const diff = (b.likesCount ?? 0) - (a.likesCount ?? 0);
        if (diff !== 0) return diff;
      }
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [tapes, statusFilter, tagFilter, searchQuery, readSet, revealedIds, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredTapes.length / STAGE_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const visibleTapes = filteredTapes.slice(
    (safePage - 1) * STAGE_PER_PAGE,
    safePage * STAGE_PER_PAGE
  );
  const pageNums = useMemo(() => buildPageNumbers(safePage, totalPages), [safePage, totalPages]);

  const activeTape = useMemo(
    () => tapes.find((t) => t.id === activeId) ?? null,
    [tapes, activeId]
  );

  const stopVisualizer = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setBars(Array(32).fill(12));
  }, []);

  const startVisualizer = useCallback(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    try {
      if (!audioCtxRef.current) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      if (!sourceConnectedRef.current) {
        const src = audioCtxRef.current.createMediaElementSource(audioEl);
        const analyser = audioCtxRef.current.createAnalyser();
        analyser.fftSize = 64;
        src.connect(analyser);
        analyser.connect(audioCtxRef.current.destination);
        analyserRef.current = analyser;
        sourceConnectedRef.current = true;
      }
    } catch {
      // Fallback animated bars
    }

    const dataArr = analyserRef.current
      ? new Uint8Array(analyserRef.current.frequencyBinCount)
      : null;

    const tick = () => {
      if (analyserRef.current && dataArr) {
        analyserRef.current.getByteFrequencyData(dataArr);
        const next: number[] = [];
        for (let i = 0; i < 32; i++) {
          const val = dataArr[i % dataArr.length] ?? 0;
          next.push(Math.max(12, Math.min(100, Math.round((val / 255) * 100))));
        }
        setBars(next);
      } else {
        const now = Date.now() / 160;
        setBars(
          Array.from({ length: 32 }, (_, i) =>
            Math.max(16, Math.round(45 + Math.sin(now + i * 0.55) * 35))
          )
        );
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (autoNextTimerRef.current) clearTimeout(autoNextTimerRef.current);
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed, activeId]);

  const cancelAutoNext = useCallback(() => {
    if (autoNextTimerRef.current) {
      clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextPending(false);
  }, []);

  const playTape = useCallback(
    (item: VoiceTapeItem) => {
      cancelAutoNext();
      setActiveId(item.id);
      setCurrentTime(0);
      setDuration(item.durationSec);
      trackRadarEvent('STAGE', 'เปิดฟังม้วนเทปเสียง', `${item.authorName}: ${item.title}`);
      setTimeout(() => {
        const el = audioRef.current;
        if (!el) return;
        el.playbackRate = speed;
        el.currentTime = 0;
        el.play()
          .then(() => {
            setIsPlaying(true);
            startVisualizer();
          })
          .catch(() => {
            setIsPlaying(false);
          });
      }, 60);
    },
    [cancelAutoNext, speed, startVisualizer, trackRadarEvent]
  );

  const togglePlayPause = useCallback(() => {
    cancelAutoNext();
    const el = audioRef.current;
    if (!el || !activeTape) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
      stopVisualizer();
    } else {
      el.playbackRate = speed;
      el.play()
        .then(() => {
          setIsPlaying(true);
          startVisualizer();
        })
        .catch(() => {});
    }
  }, [activeTape, cancelAutoNext, isPlaying, speed, startVisualizer, stopVisualizer]);

  const panicStop = useCallback(() => {
    playClick();
    cancelAutoNext();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTime(0);
    stopVisualizer();
  }, [cancelAutoNext, stopVisualizer]);

  // #3 Cassette Roulette randomizer across ALL unread tapes
  const pickRandomUnread = useCallback(() => {
    if (tapes.length === 0 || rouletteActiveRef.current) return;
    cancelAutoNext();
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      stopVisualizer();
    }

    const unread = tapes.filter((t) => !readSet.has(t.id) && t.id !== activeId);
    const pool =
      unread.length > 0
        ? unread
        : tapes.filter((t) => !readSet.has(t.id)).length > 0
          ? tapes.filter((t) => !readSet.has(t.id))
          : tapes;

    const winner = pool[Math.floor(Math.random() * pool.length)];
    if (!winner) return;

    if (pool.length === 1) {
      playReveal();
      playTape(winner);
      return;
    }

    rouletteActiveRef.current = true;
    const delays = [55, 65, 75, 90, 110, 135, 165, 200, 250];
    let step = 0;

    const runStep = () => {
      if (step < delays.length) {
        const preview = pool[Math.floor(Math.random() * pool.length)];
        setRouletteItem(preview);
        playTick(step >= delays.length - 2);
        const wait = delays[step];
        step += 1;
        setTimeout(runStep, wait);
      } else {
        rouletteActiveRef.current = false;
        setRouletteItem(null);
        playReveal();
        playTape(winner);
      }
    };

    runStep();
  }, [tapes, readSet, activeId, cancelAutoNext, stopVisualizer, playTape]);

  const stepTape = useCallback(
    (dir: -1 | 1) => {
      const list = filteredTapes.length > 0 ? filteredTapes : tapes;
      if (list.length === 0) return;
      const idx = list.findIndex((t) => t.id === activeId);
      const nextIdx = idx === -1 ? 0 : (idx + dir + list.length) % list.length;
      playTape(list[nextIdx]);
    },
    [filteredTapes, tapes, activeId, playTape]
  );

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key.toLowerCase() === 'r') {
        pickRandomUnread();
      } else if (e.key.toLowerCase() === 'm') {
        panicStop();
      } else if (e.key.toLowerCase() === 'c' && activeId) {
        toggleRead(activeId);
      } else if (e.key === 'ArrowRight') {
        stepTape(1);
      } else if (e.key === 'ArrowLeft') {
        stepTape(-1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlayPause, pickRandomUnread, panicStop, toggleRead, stepTape, activeId]);

  const shownTape = rouletteItem ?? activeTape;
  const activeColor = shownTape
    ? (TAPE_COLOR_MAP[shownTape.tapeColor] ?? TAPE_COLOR_MAP.pink)
    : TAPE_COLOR_MAP.pink;
  const activeFilterMeta = shownTape ? getFilterMeta(shownTape.voiceFilter) : null;
  const reelDuration = rouletteItem ? '0.45s' : speed === 1.5 ? '1.1s' : speed === 0.75 ? '3.0s' : '1.9s';
  const isShownRevealed = shownTape ? !shownTape.isMystery || Boolean(revealedIds[shownTape.id]) : true;

  function handleRevealOwner(id: string) {
    playVictory();
    setRevealedIds((prev) => ({ ...prev, [id]: true }));
  }

  return (
    <div
      className="min-h-screen text-pink-50 p-4 sm:p-6"
      style={{
        background:
          'radial-gradient(circle at 18% 12%, #4a1959 0%, #231030 52%, #13091d 100%)'
      }}
    >
      <audio
        ref={audioRef}
        src={activeTape ? resolveAudioUrl(activeTape.audioUrl) : undefined}
        crossOrigin="anonymous"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || activeTape?.durationSec || 0)}
        onEnded={() => {
          setIsPlaying(false);
          stopVisualizer();
          if (activeTape) {
            markAsRead(activeTape.id);
            if (autoNext) {
              const nextUnread = tapes.filter(
                (t) => t.id !== activeTape.id && !readSet.has(t.id)
              );
              const nextCandidate = nextUnread[0] ?? null;
              if (nextCandidate) {
                setAutoNextPending(true);
                autoNextTimerRef.current = setTimeout(() => {
                  setAutoNextPending(false);
                  playTape(nextCandidate);
                }, 1800);
              }
            }
          }
        }}
        className="hidden"
      />

      <div className="mx-auto max-w-7xl space-y-5">
        {/* Top Stage Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-pink-400/25 bg-white/10 px-5 py-3.5 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-purple-500 shadow-lg">
              <Disc3 className="h-6 w-6 text-white animate-spin" style={{ animationDuration: '6s' }} />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                📼 ตู้เทปคาสเซ็ตต์ฝากเสียง — OBS Stage
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-pink-200/80">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-emerald-300" />
                  ออนไลน์ {onlineUsers.toLocaleString()}
                </span>
                <span>•</span>
                <span>
                  ฟังแล้ว <strong className="text-emerald-300">{readCount}</strong> / {tapes.length} ม้วน
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={pickRandomUnread}
              disabled={tapes.length === 0 || Boolean(rouletteItem)}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-purple-500 px-4 py-2.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
            >
              <Shuffle className={`h-4 w-4 ${rouletteItem ? 'animate-spin' : ''}`} />
              <span>{rouletteItem ? 'กำลังสุ่มเทป...' : 'สุ่มม้วนที่ยังไม่ฟัง (R)'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClick();
                if (autoNext) cancelAutoNext();
                setAutoNext((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-extrabold transition ${
                autoNext
                  ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-100'
                  : 'border-white/20 bg-white/10 text-pink-100 hover:bg-white/20'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
              <span>Auto-Next: {autoNext ? 'เปิด' : 'ปิด'}</span>
            </button>

            <button
              type="button"
              onClick={panicStop}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-rose-400/50 bg-rose-500/25 px-3.5 py-2.5 text-xs font-extrabold text-rose-100 transition hover:bg-rose-500/40"
            >
              <VolumeX className="h-4 w-4" />
              <span>หยุดด่วน (M)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClick();
                persistReadIds([]);
              }}
              title="รีเซ็ตสถานะฟังแล้วทั้งหมด"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-3 py-2.5 text-xs font-bold text-pink-100 transition hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>รีเซ็ตติ๊ก</span>
            </button>
          </div>
        </header>

        {/* Spotlight Cassette Deck */}
        <section
          className={`rounded-3xl border bg-white/10 p-5 sm:p-6 backdrop-blur-md shadow-2xl transition-all ${
            rouletteItem
              ? 'border-amber-300/80 ring-2 ring-amber-400/50 scale-[1.005]'
              : 'border-pink-400/30'
          }`}
        >
          {!shownTape ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-5xl">📼</p>
              <p className="text-lg font-bold text-white">ยังไม่มีม้วนเทปในตู้</p>
              <p className="text-sm text-pink-200/70">
                รอชาวแชทส่งเสียงเข้ามาที่หน้า /voice แล้วม้วนเทปจะเด้งขึ้นมาอัตโนมัติ!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
              {/* Visual Cassette Deck */}
              <div className="lg:col-span-5">
                <div
                  className={`rounded-3xl bg-gradient-to-br ${activeColor.gradient} p-4 shadow-xl transition-all`}
                >
                  <div className="rounded-2xl bg-white/95 p-4 text-slate-900 space-y-3">
                    <div className="flex items-center justify-between text-xs font-extrabold text-pink-600">
                      <span>
                        {rouletteItem
                          ? '🎲 ROULETTE SPINNING...'
                          : shownTape.isMystery
                            ? '🎭 MYSTERY TAPE'
                            : 'SIDE A • LIVE DECK'}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 ${activeColor.badge}`}>
                        #{shownTape.tag}
                      </span>
                    </div>
                    <div className="truncate border-b-2 border-dashed border-pink-200 pb-2 text-base font-black text-slate-800">
                      {shownTape.title}
                    </div>
                    <div className="flex items-center justify-center gap-7 rounded-2xl bg-slate-900 py-4 px-5 shadow-inner">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-white/85 ${
                          isPlaying || rouletteItem ? 'animate-spin' : ''
                        }`}
                        style={{ animationDuration: reelDuration }}
                      >
                        <div className="h-3.5 w-3.5 rounded-full bg-pink-400" />
                      </div>
                      <div className="text-center font-mono">
                        <div className="text-xs font-black text-pink-300">
                          {rouletteItem
                            ? '🎲 PICKING...'
                            : autoNextPending
                              ? '⏭ NEXT TAPE...'
                              : isPlaying
                                ? '▶ PLAYING'
                                : '❚❚ PAUSED'}
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5">
                          {formatVoiceTime(currentTime)} /{' '}
                          {formatVoiceTime(duration || shownTape.durationSec)}
                        </div>
                      </div>
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-white/85 ${
                          isPlaying || rouletteItem ? 'animate-spin' : ''
                        }`}
                        style={{ animationDuration: reelDuration }}
                      >
                        <div className="h-3.5 w-3.5 rounded-full bg-pink-400" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                      <span>
                        จาก: {isShownRevealed ? shownTape.authorName : '🎭 เทปปริศนา (???)'}
                      </span>
                      <span>
                        {activeFilterMeta?.emoji} {activeFilterMeta?.label}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Visualizer + Deck Controls */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {shownTape.isMystery && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/25 px-2.5 py-0.5 text-xs font-bold text-amber-200 border border-amber-300/40">
                          🎭 เทปปริศนา
                        </span>
                      )}
                      {shownTape.isPinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/25 px-2.5 py-0.5 text-xs font-bold text-amber-200 border border-amber-300/30">
                          <Pin className="h-3 w-3" /> ปักหมุด
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-pink-500/30 px-2.5 py-0.5 text-xs font-bold text-pink-100">
                        #{shownTape.tag}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/30 px-2.5 py-0.5 text-xs font-bold text-purple-100">
                        <Sparkles className="h-3 w-3" />
                        {activeFilterMeta?.emoji} {activeFilterMeta?.label}
                      </span>
                    </div>
                    <h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">
                      {shownTape.title}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-pink-200/85">
                      <span>
                        ส่งโดย{' '}
                        <strong className="text-white">
                          {isShownRevealed ? shownTape.authorName : '??? (ยังไม่เฉลยชื่อ)'}
                        </strong>
                      </span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
                        {(shownTape.likesCount ?? 0).toLocaleString()}
                      </span>
                      {!rouletteItem && shownTape.isMystery && !isShownRevealed && (
                        <button
                          type="button"
                          onClick={() => handleRevealOwner(shownTape.id)}
                          className="ml-1 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-400 px-3 py-1 text-xs font-black text-slate-950 shadow hover:brightness-105"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>เฉลยเจ้าของเทป!</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {!rouletteItem && (
                    <button
                      type="button"
                      onClick={() => toggleRead(shownTape.id)}
                      className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-extrabold shadow transition ${
                        readSet.has(shownTape.id)
                          ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                          : 'border border-white/25 bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      {readSet.has(shownTape.id) ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          <span>ฟังแล้ว</span>
                        </>
                      ) : (
                        <>
                          <Circle className="h-4 w-4" />
                          <span>ติ๊กว่าฟังแล้ว (C)</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Live Audio Visualizer */}
                <div className="flex h-24 items-end justify-center gap-1.5 rounded-2xl border border-white/15 bg-black/40 px-4 py-3">
                  {bars.map((h, idx) => (
                    <div
                      key={idx}
                      className="w-2 rounded-full bg-gradient-to-t from-pink-500 via-fuchsia-400 to-cyan-300 transition-all duration-75"
                      style={{ height: `${isPlaying ? h : 12}%` }}
                    />
                  ))}
                </div>

                {/* Progress Scrubber */}
                <div className="space-y-1">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, duration || shownTape.durationSec)}
                    step={0.1}
                    value={Math.min(currentTime, duration || shownTape.durationSec)}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      if (audioRef.current) audioRef.current.currentTime = next;
                      setCurrentTime(next);
                    }}
                    className="w-full accent-pink-500 cursor-pointer"
                  />
                  <div className="flex justify-between font-mono text-xs text-pink-200/75">
                    <span>{formatVoiceTime(currentTime)}</span>
                    <span>{formatVoiceTime(duration || shownTape.durationSec)}</span>
                  </div>
                </div>

                {/* Playback Transport & Speed */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stepTape(-1)}
                      className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
                      title="ม้วนก่อนหน้า (←)"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      className="inline-flex items-center gap-2 rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-lg hover:bg-pink-600"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="h-4 w-4" />
                          <span>พักเทป (Space)</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" />
                          <span>เล่นเทป (Space)</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => stepTape(1)}
                      className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
                      title="ม้วนถัดไป (→)"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 rounded-2xl border border-white/15 bg-black/25 p-1.5">
                    <span className="px-2 text-xs font-bold text-pink-200/80">สปีด:</span>
                    {SPEEDS.map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => {
                          playClick();
                          setSpeed(sp);
                        }}
                        className={`rounded-xl px-3 py-1 font-mono text-xs font-extrabold transition ${
                          speed === sp
                            ? 'bg-purple-500 text-white shadow'
                            : 'text-pink-100/80 hover:bg-white/10'
                        }`}
                      >
                        {sp}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Shelf Filter, Search & Sort Bar */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', `ทั้งหมด (${tapes.length})`],
                  ['unread', `ยังไม่ฟัง (${tapes.length - readCount})`],
                  ['read', `ฟังแล้ว (${readCount})`]
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(key);
                    setPage(1);
                  }}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    statusFilter === key
                      ? 'bg-pink-500 text-white shadow'
                      : 'border border-white/15 bg-white/10 text-pink-100 hover:bg-white/20'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pink-300" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="ค้นหาชื่อเทป / คนส่ง..."
                  className="w-48 rounded-xl border border-white/20 bg-white/10 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-pink-200/60 focus:border-pink-400 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setSortBy((s) => (s === 'latest' ? 'popular' : 'latest'));
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  sortBy === 'popular'
                    ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-white shadow'
                    : 'border border-white/20 bg-white/10 text-pink-100 hover:bg-white/20'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{sortBy === 'popular' ? 'เรียง: ยอดฮิต' : 'เรียง: ล่าสุด'}</span>
              </button>
            </div>
          </div>

          {/* Tag Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTagFilter('ALL');
                setPage(1);
              }}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                tagFilter === 'ALL'
                  ? 'bg-purple-500 text-white'
                  : 'bg-white/10 text-pink-200 hover:bg-white/20'
              }`}
            >
              ทุกแท็ก
            </button>
            {VOICE_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTagFilter(t);
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  tagFilter === t
                    ? 'bg-purple-500 text-white'
                    : 'bg-white/10 text-pink-200 hover:bg-white/20'
                }`}
              >
                #{t}
              </button>
            ))}
          </div>

          {/* Cassette Shelf Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleTapes.map((item) => {
              const col = TAPE_COLOR_MAP[item.tapeColor] ?? TAPE_COLOR_MAP.pink;
              const fMeta = getFilterMeta(item.voiceFilter);
              const isSelected = item.id === activeId;
              const isRead = readSet.has(item.id);
              const isRev = !item.isMystery || Boolean(revealedIds[item.id]);
              return (
                <div
                  key={item.id}
                  onClick={() => playTape(item)}
                  className={`group cursor-pointer overflow-hidden rounded-2xl border transition ${
                    isSelected
                      ? 'border-pink-400 bg-white/20 ring-2 ring-pink-400 shadow-lg'
                      : 'border-white/15 bg-white/10 hover:bg-white/15'
                  } ${isRead ? 'opacity-65' : ''}`}
                >
                  <div className={`h-2 w-full bg-gradient-to-r ${col.gradient}`} />
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-white">{item.title}</p>
                        <p className="truncate text-xs text-pink-200/80">
                          {isRev ? item.authorName : '🎭 เทปปริศนา'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleRead(item.id);
                        }}
                        title={isRead ? 'ฟังแล้ว (คลิกเพื่อยกเลิก)' : 'ติ๊กว่าฟังแล้ว'}
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold transition ${
                          isRead
                            ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/40'
                            : 'bg-white/10 text-pink-200 hover:bg-white/20'
                        }`}
                      >
                        {isRead ? '✓ ฟังแล้ว' : '○ ยังไม่ฟัง'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-pink-200/75 pt-1">
                      <span>
                        #{item.tag} • {fMeta.emoji} {fMeta.shortLabel}
                      </span>
                      <span className="inline-flex items-center gap-2 font-mono">
                        <span className="inline-flex items-center gap-0.5 text-rose-300">
                          <Heart className="h-3 w-3 fill-rose-400" />
                          {item.likesCount ?? 0}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <Clock className="h-3 w-3" />
                          {formatVoiceTime(item.durationSec)}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Stage Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-xs backdrop-blur-md">
              <span className="text-pink-200/80">
                หน้า <strong className="text-white">{safePage}</strong> / {totalPages} (แสดง{' '}
                {filteredTapes.length} ม้วน)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    playClick();
                    setPage(safePage - 1);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 font-bold text-white hover:bg-white/20 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> ก่อนหน้า
                </button>
                {pageNums.map((p, idx) =>
                  p === '...' ? (
                    <span key={`dots-${idx}`} className="px-1.5 text-pink-200/50">
                      ...
                    </span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        playClick();
                        setPage(p);
                      }}
                      className={`h-8 min-w-[32px] rounded-xl px-2 font-bold transition ${
                        p === safePage
                          ? 'bg-pink-500 text-white shadow'
                          : 'border border-white/15 bg-white/10 text-pink-100 hover:bg-white/20'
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
                    setPage(safePage + 1);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 font-bold text-white hover:bg-white/20 disabled:opacity-40"
                >
                  ถัดไป <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
