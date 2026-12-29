'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Heart, Sparkles, CalendarHeart, Clock, Disc3, Play, Pause, Volume2, VolumeX } from 'lucide-react';
import type { RecapItem } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';
import { playLike } from '@/lib/sfx';

function extractYoutubeId(input?: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes('youtu.be')) {
      return url.pathname.replace('/', '').slice(0, 11) || null;
    }
    if (url.searchParams.get('v')) {
      return url.searchParams.get('v')?.slice(0, 11) || null;
    }
    const shorts = url.pathname.match(/\/(?:shorts|embed)\/([a-zA-Z0-9_-]{11})/);
    if (shorts) return shorts[1];
  } catch {
    const match = trimmed.match(/([a-zA-Z0-9_-]{11})/);
    if (match) return match[1];
  }
  return null;
}

function resolveMediaUrl(url?: string) {
  if (!url) return '/images/relationship/couple-illustration.jpg';
  if (url.startsWith('/api/')) return `${API_URL}${url}`;
  return url;
}

function computeDuration(startIso: string, nowMs: number) {
  const start = new Date(`${startIso}T00:00:00`);
  const diffMs = Math.max(0, nowMs - start.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const totalDays = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const nowDate = new Date(nowMs);
  let years = nowDate.getFullYear() - start.getFullYear();
  let months = nowDate.getMonth() - start.getMonth();
  let days = nowDate.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(nowDate.getFullYear(), nowDate.getMonth(), 0).getDate();
    days += prevMonthLastDay;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (diffMs === 0) {
    years = 0;
    months = 0;
    days = 0;
  }

  const milestones = [100, 200, 300, 365, 500, 730, 1000, 1095, 1500, 2000];
  const nextMilestone =
    milestones.find((m) => m > totalDays) ?? Math.ceil((totalDays + 1) / 365) * 365;
  const prevMilestone =
    [0, ...milestones].filter((m) => m <= totalDays).slice(-1)[0] ?? 0;
  const progressPct = Math.min(
    100,
    Math.max(4, Math.round(((totalDays - prevMilestone) / Math.max(1, nextMilestone - prevMilestone)) * 100))
  );

  const formattedThaiDate = Number.isNaN(start.getTime())
    ? startIso
    : start.toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });

  return {
    totalDays,
    years,
    months,
    days,
    hours,
    minutes,
    seconds,
    nextMilestone,
    daysUntilNext: Math.max(0, nextMilestone - totalDays),
    progressPct,
    formattedThaiDate
  };
}

export default function RelationshipPage() {
  const { settings } = useApp();
  const [timeline, setTimeline] = useState<RecapItem[]>([]);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const youtubeId = useMemo(
    () => extractYoutubeId(settings.coupleSongYoutubeUrl),
    [settings.coupleSongYoutubeUrl]
  );

  useEffect(() => {
    setIsPlaying(settings.coupleSongAutoplay ?? true);
  }, [settings.coupleSongAutoplay, youtubeId]);

  function postYTCommand(func: 'playVideo' | 'pauseVideo' | 'mute' | 'unMute') {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args: [] }),
      '*'
    );
  }

  function handleTogglePlay() {
    const next = !isPlaying;
    setIsPlaying(next);
    postYTCommand(next ? 'playVideo' : 'pauseVideo');
  }

  function handleToggleMute() {
    const next = !isMuted;
    setIsMuted(next);
    postYTCommand(next ? 'mute' : 'unMute');
  }

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    apiFetch<{ wrapped: RecapItem[]; timeline: RecapItem[] }>('/api/recap')
      .then((data) => setTimeline(data.timeline))
      .catch(() => {});
  }, []);

  const firstMet = useMemo(
    () => computeDuration(settings.firstMetDate || '2026-08-12', nowMs),
    [settings.firstMetDate, nowMs]
  );

  const talking = useMemo(
    () => computeDuration(settings.talkingStartDate || '2026-09-14', nowMs),
    [settings.talkingStartDate, nowMs]
  );

  const dating = useMemo(
    () => computeDuration(settings.datingStartDate || '2026-09-27', nowMs),
    [settings.datingStartDate, nowMs]
  );

  async function handleLike(id: string) {
    if (likedIds[id]) return;
    playLike();
    setLikedIds((prev) => ({ ...prev, [id]: true }));
    try {
      const updated = await apiFetch<RecapItem>(`/api/recap/${id}/like`, { method: 'POST' });
      setTimeline((prev) => prev.map((i) => (i.id === id ? updated : i)));
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 pt-8 space-y-10">
        {/* Header */}
        <section className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-bold text-pink-600 shadow-sm">
            <Heart className="h-3.5 w-3.5 fill-pink-500 text-pink-500" /> Our Relationship Story
          </span>
          <h1 className="text-3xl font-extrabold text-pink-700 sm:text-4xl">
            Relationship 💕
          </h1>
          <p className="text-sm text-meekor-ink/70">
            บันทึกวันเวลาและความทรงจำแสนพิเศษของคนสองคน
          </p>
        </section>

        {/* Couple Hero Graphic Card (+ Side Music Player when YouTube song is set) */}
        <section className="glass-card neon-border relative overflow-hidden rounded-[2rem] p-6 sm:p-8">
          <div className="pointer-events-none absolute -left-12 -top-12 h-48 w-48 rounded-full bg-pink-200/70 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-12 -right-12 h-48 w-48 rounded-full bg-amber-100/80 blur-3xl" />

          <div className="relative z-10 flex flex-col items-center gap-6">
            {/* Couple Illustration / Uploaded Image (Centered) */}
            <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl border-4 border-white bg-pink-50 shadow-neon-pink">
              <img
                src={resolveMediaUrl(settings.coupleImageUrl)}
                alt={`${settings.coupleGirlName} & ${settings.coupleBoyName}`}
                className="aspect-[16/9] w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-pink-900/20 via-transparent to-transparent" />
              <div className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-pink-600 shadow-sm backdrop-blur">
                ✨ Minor & Lee
              </div>
              <div className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-pink-600 shadow-sm backdrop-blur">
                🐻 💖 🐥
              </div>
            </div>

            {/* Couple Nameplates */}
            <div className="flex w-full flex-col items-center justify-center gap-4 sm:flex-row sm:gap-8">
              <div className="w-full max-w-[260px] rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-50 to-white px-5 py-4 text-center shadow-sm">
                <span className="inline-block rounded-full bg-pink-100 px-3 py-0.5 text-xs font-bold text-pink-700">
                  {settings.coupleGirlNickname}
                </span>
                <h2 className="mt-2 text-lg font-extrabold text-pink-800">
                  {settings.coupleGirlName}
                </h2>
              </div>

              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-rose-400 text-white shadow-neon-pink animate-pulse">
                <Heart className="h-7 w-7 fill-white" />
              </div>

              <div className="w-full max-w-[260px] rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white px-5 py-4 text-center shadow-sm">
                <span className="inline-block rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-700">
                  {settings.coupleBoyNickname}
                </span>
                <h2 className="mt-2 text-lg font-extrabold text-meekor-ink">
                  {settings.coupleBoyName}
                </h2>
              </div>
            </div>

            {/* Quote + Compact Centered Mini Music Player */}
            <div className="flex flex-col items-center gap-3">
              {settings.coupleQuote && (
                <p className="max-w-xl text-center text-sm font-medium text-pink-700/90">
                  “{settings.coupleQuote}”
                </p>
              )}

              {youtubeId && (
                <>
                  <div className="inline-flex items-center gap-2.5 rounded-full border border-pink-200 bg-white/90 py-1.5 pl-2 pr-2.5 shadow-sm">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-rose-400 text-white shadow-sm ${
                        isPlaying ? 'animate-spin' : ''
                      }`}
                      style={isPlaying ? { animationDuration: '4s' } : undefined}
                    >
                      <Disc3 className="h-4 w-4" />
                    </span>

                    <span className="max-w-[160px] truncate text-xs font-bold text-pink-700">
                      {settings.coupleSongTitle || 'Our Special Song'}
                    </span>

                    <div className="flex items-center gap-1 border-l border-pink-100 pl-2">
                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        title={isPlaying ? 'หยุดเพลง' : 'เล่นเพลง'}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-pink-100 text-pink-600 transition hover:bg-pink-200"
                      >
                        {isPlaying ? (
                          <Pause className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5 translate-x-[1px]" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleMute}
                        title={isMuted ? 'เปิดเสียง' : 'ปิดเสียง'}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-pink-50 text-pink-600 transition hover:bg-pink-100"
                      >
                        {isMuted ? (
                          <VolumeX className="h-3.5 w-3.5" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Hidden background YouTube audio player */}
                  <iframe
                    ref={iframeRef}
                    src={`https://www.youtube.com/embed/${youtubeId}?autoplay=${settings.coupleSongAutoplay ? 1 : 0}&loop=1&playlist=${youtubeId}&enablejsapi=1&rel=0`}
                    title={settings.coupleSongTitle || 'Relationship Song'}
                    allow="autoplay; encrypted-media"
                    className="pointer-events-none fixed -left-[9999px] h-1 w-1 opacity-0"
                  />
                </>
              )}
            </div>
          </div>
        </section>

        {/* Three Live Day Counter Cards */}
        <section className="grid gap-5 md:grid-cols-3">
          {/* 1. First Met Counter */}
          <div className="glass-card relative overflow-hidden rounded-3xl border border-sky-200 p-6">
            <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-sky-200/50 blur-2xl" />
            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-700">
                  <CalendarHeart className="h-3.5 w-3.5" /> วันที่พบกันครั้งแรก
                </span>
                <span className="text-[11px] font-semibold text-meekor-ink/60">
                  {firstMet.formattedThaiDate}
                </span>
              </div>

              <div className="py-2 text-center">
                <p className="text-xs font-semibold text-sky-600">รู้จักกันมาแล้ว</p>
                <p className="mt-1 text-5xl font-black tracking-tight text-sky-700">
                  {firstMet.totalDays.toLocaleString()}{' '}
                  <span className="text-xl font-bold text-sky-500">วัน</span>
                </p>
                <p className="mt-2 text-xs font-medium text-meekor-ink/70">
                  {firstMet.years > 0 ? `${firstMet.years} ปี ` : ''}
                  {firstMet.months} เดือน {firstMet.days} วัน
                </p>
              </div>

              <div className="flex items-center justify-center gap-2 rounded-2xl bg-sky-50/90 px-4 py-2.5 text-xs font-bold text-sky-700">
                <Clock className="h-3.5 w-3.5" />
                <span>
                  {String(firstMet.hours).padStart(2, '0')} ชม. :{' '}
                  {String(firstMet.minutes).padStart(2, '0')} นาที :{' '}
                  {String(firstMet.seconds).padStart(2, '0')} วิ
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-semibold text-sky-600">
                  <span>เป้าหมายถัดไป: {firstMet.nextMilestone} วัน</span>
                  <span>อีก {firstMet.daysUntilNext} วัน</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
                  <div
                    style={{ width: `${firstMet.progressPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-400 transition-all duration-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 2. Talking Counter */}
          <div className="glass-card relative overflow-hidden rounded-3xl border border-purple-200 p-6">
            <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-purple-200/50 blur-2xl" />
            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-bold text-purple-700">
                  <Sparkles className="h-3.5 w-3.5" /> วันที่เริ่มเป็นคนคุย
                </span>
                <span className="text-[11px] font-semibold text-meekor-ink/60">
                  {talking.formattedThaiDate}
                </span>
              </div>

              <div className="py-2 text-center">
                <p className="text-xs font-semibold text-purple-600">คุยกันมาแล้ว</p>
                <p className="mt-1 text-5xl font-black tracking-tight text-purple-700">
                  {talking.totalDays.toLocaleString()}{' '}
                  <span className="text-xl font-bold text-purple-500">วัน</span>
                </p>
                <p className="mt-2 text-xs font-medium text-meekor-ink/70">
                  {talking.years > 0 ? `${talking.years} ปี ` : ''}
                  {talking.months} เดือน {talking.days} วัน
                </p>
              </div>

              <div className="flex items-center justify-center gap-2 rounded-2xl bg-purple-50/90 px-4 py-2.5 text-xs font-bold text-purple-700">
                <Clock className="h-3.5 w-3.5" />
                <span>
                  {String(talking.hours).padStart(2, '0')} ชม. :{' '}
                  {String(talking.minutes).padStart(2, '0')} นาที :{' '}
                  {String(talking.seconds).padStart(2, '0')} วิ
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-semibold text-purple-600">
                  <span>เป้าหมายถัดไป: {talking.nextMilestone} วัน</span>
                  <span>อีก {talking.daysUntilNext} วัน</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-purple-100">
                  <div
                    style={{ width: `${talking.progressPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-purple-400 to-pink-400 transition-all duration-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Dating / Couple Counter */}
          <div className="glass-card neon-border relative overflow-hidden rounded-3xl p-6 sm:p-7">
            <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-pink-200/70 blur-2xl" />
            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-100 px-3 py-1 text-xs font-bold text-pink-700">
                  <Heart className="h-3.5 w-3.5 fill-pink-500 text-pink-500" /> วันที่เป็นแฟนกัน
                </span>
                <span className="text-xs font-semibold text-meekor-ink/60">
                  {dating.formattedThaiDate}
                </span>
              </div>

              <div className="py-2 text-center">
                <p className="text-xs font-semibold text-pink-600">เป็นแฟนกันมาแล้ว</p>
                <p className="mt-1 text-5xl font-black tracking-tight text-pink-600">
                  {dating.totalDays.toLocaleString()}{' '}
                  <span className="text-xl font-bold text-pink-400">วัน</span>
                </p>
                <p className="mt-2 text-xs font-medium text-meekor-ink/70">
                  {dating.years > 0 ? `${dating.years} ปี ` : ''}
                  {dating.months} เดือน {dating.days} วัน
                </p>
              </div>

              <div className="flex items-center justify-center gap-2 rounded-2xl bg-pink-50/90 px-4 py-2.5 text-xs font-bold text-pink-700">
                <Clock className="h-3.5 w-3.5" />
                <span>
                  {String(dating.hours).padStart(2, '0')} ชม. :{' '}
                  {String(dating.minutes).padStart(2, '0')} นาที :{' '}
                  {String(dating.seconds).padStart(2, '0')} วิ
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-semibold text-pink-600">
                  <span>ครบรอบถัดไป: {dating.nextMilestone} วัน</span>
                  <span>อีก {dating.daysUntilNext} วัน</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-pink-100">
                  <div
                    style={{ width: `${dating.progressPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-pink-400 to-rose-400 transition-all duration-500"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Love Memory Timeline */}
        {timeline.length > 0 && (
          <section className="space-y-6">
            <div className="flex items-center gap-2">
              <CalendarHeart className="h-6 w-6 text-pink-500" />
              <h2 className="text-2xl font-bold text-pink-700">Our Memory Timeline</h2>
            </div>

            <div className="relative space-y-5 border-l-2 border-pink-300 pl-6">
              {timeline.map((item) => (
                <article key={item.id} className="glass-card relative rounded-2xl p-5">
                  <span className="absolute -left-[33px] top-6 flex h-4 w-4 items-center justify-center rounded-full bg-pink-400 shadow-sm" />
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-bold text-pink-700">
                        {item.statValue}
                      </span>
                      <h3 className="mt-2 text-lg font-bold text-meekor-ink">{item.title}</h3>
                      <p className="mt-1 text-sm text-meekor-ink/70">{item.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLike(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition ${
                        likedIds[item.id]
                          ? 'border-pink-400 bg-pink-100 text-pink-700'
                          : 'border-pink-200 bg-white text-pink-600 hover:border-pink-400'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${likedIds[item.id] ? 'fill-pink-500 text-pink-500' : ''}`}
                      />
                      {item.likesCount.toLocaleString()}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
