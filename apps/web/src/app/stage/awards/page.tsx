'use client';

import { useEffect, useState } from 'react';
import {
  Trophy,
  Camera,
  Clapperboard,
  Heart,
  RefreshCw,
  Eye,
  EyeOff,
  Sparkles,
  Play,
  X,
  ExternalLink
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { ClipItem, GalleryPhoto } from '@meekor/shared';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { playClick, playSendSuccess, playShake, playVictory } from '@/lib/sfx';

type AwardCategory = 'gallery' | 'clips';

function resolveImg(url?: string | null) {
  if (!url) return '';
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

export default function StageAwardsPage() {
  const { socket } = useApp();
  const [category, setCategory] = useState<AwardCategory>('gallery');
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [revealed, setRevealed] = useState<{ 1: boolean; 2: boolean; 3: boolean }>({
    1: false,
    2: false,
    3: false
  });
  const [loading, setLoading] = useState(false);
  const [spotlightPhoto, setSpotlightPhoto] = useState<GalleryPhoto | null>(null);
  const [spotlightClip, setSpotlightClip] = useState<ClipItem | null>(null);

  async function loadAwards() {
    setLoading(true);
    try {
      const [g, c] = await Promise.all([
        apiFetch<GalleryPhoto[]>('/api/gallery'),
        apiFetch<ClipItem[]>('/api/clips')
      ]);
      setPhotos(g);
      setClips(c);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAwards();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onGallery = (all: GalleryPhoto[]) => setPhotos(all);
    const onClips = (all: ClipItem[]) => setClips(all);
    socket.on('gallery:updated', onGallery);
    socket.on('clips:updated', onClips);
    return () => {
      socket.off('gallery:updated', onGallery);
      socket.off('clips:updated', onClips);
    };
  }, [socket]);

  function switchCategory(next: AwardCategory) {
    playClick();
    setCategory(next);
    setRevealed({ 1: false, 2: false, 3: false });
    setSpotlightPhoto(null);
    setSpotlightClip(null);
  }

  function revealRank(rank: 1 | 2 | 3) {
    setRevealed((prev) => ({ ...prev, [rank]: true }));
    if (rank === 1) {
      playShake();
      setTimeout(() => {
        playVictory();
        confetti({
          particleCount: 140,
          spread: 95,
          origin: { y: 0.55 },
          colors: ['#FACC15', '#F472B6', '#FDE047', '#C084FC', '#FFFFFF']
        });
        setTimeout(() => {
          confetti({
            particleCount: 90,
            angle: 60,
            spread: 65,
            origin: { x: 0.15, y: 0.65 },
            colors: ['#FACC15', '#F472B6', '#FDE047']
          });
          confetti({
            particleCount: 90,
            angle: 120,
            spread: 65,
            origin: { x: 0.85, y: 0.65 },
            colors: ['#FACC15', '#F472B6', '#FDE047']
          });
        }, 280);
      }, 160);
    } else {
      playSendSuccess();
      confetti({
        particleCount: rank === 2 ? 70 : 45,
        spread: 70,
        origin: { x: rank === 2 ? 0.25 : 0.75, y: 0.65 },
        colors: ['#F472B6', '#C084FC', '#FDE68A', '#38BDF8']
      });
    }
  }

  function revealAll() {
    setRevealed({ 1: true, 2: true, 3: true });
    playVictory();
    confetti({
      particleCount: 120,
      spread: 100,
      origin: { y: 0.55 },
      colors: ['#FACC15', '#F472B6', '#C084FC', '#FFFFFF']
    });
  }

  function resetReveal() {
    playClick();
    setRevealed({ 1: false, 2: false, 3: false });
  }

  const top3Photos = photos.slice(0, 3);
  const top3Clips = clips.slice(0, 3);

  // Podium display order: #2 (left), #1 (center), #3 (right)
  const podiumSlots: Array<{
    rank: 1 | 2 | 3;
    medal: string;
    label: string;
    cardCls: string;
    badgeCls: string;
    elevated?: boolean;
  }> = [
    {
      rank: 2,
      medal: '🥈',
      label: 'อันดับ #2',
      cardCls: 'border-slate-300 bg-gradient-to-b from-slate-50/95 via-white to-pink-50/70',
      badgeCls: 'bg-gradient-to-r from-slate-400 to-slate-500 text-white'
    },
    {
      rank: 1,
      medal: '👑',
      label: 'ชนะเลิศอันดับ #1',
      cardCls:
        'border-amber-300 bg-gradient-to-b from-amber-50/95 via-white to-pink-50/80 shadow-xl ring-2 ring-amber-200/80',
      badgeCls: 'bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 text-white shadow',
      elevated: true
    },
    {
      rank: 3,
      medal: '🥉',
      label: 'อันดับ #3',
      cardCls: 'border-orange-200 bg-gradient-to-b from-orange-50/90 via-white to-pink-50/70',
      badgeCls: 'bg-gradient-to-r from-orange-400 to-amber-600 text-white'
    }
  ];

  const hasItems = category === 'gallery' ? top3Photos.length > 0 : top3Clips.length > 0;

  return (
    <div className="flex min-h-screen flex-col justify-between bg-gradient-to-br from-[#FFF4F8] via-[#FCE7F3] to-[#F3E8FF] p-6 sm:p-8">
      {/* Header Bar */}
      <header className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-pink-500 text-white shadow-neon-pink">
            <Trophy className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-pink-700 sm:text-3xl">
              🏆 {BRAND.name} Community Awards 2026
            </h1>
            <p className="text-xs font-semibold text-meekor-ink/65">
              ประกาศผลโหวต Top 3 สดจากคะแนนหัวใจชาวแชท
            </p>
          </div>
        </div>

        {/* Category Switcher + Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-2xl border border-pink-200 bg-white/85 p-1 shadow-sm">
            <button
              type="button"
              onClick={() => switchCategory('gallery')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                category === 'gallery'
                  ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm'
                  : 'text-meekor-ink/70 hover:text-pink-600'
              }`}
            >
              <Camera className="h-4 w-4" /> ภาพ & มีมแห่งปี ({photos.length})
            </button>
            <button
              type="button"
              onClick={() => switchCategory('clips')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                category === 'clips'
                  ? 'bg-gradient-to-r from-fuchsia-500 to-pink-500 text-white shadow-sm'
                  : 'text-meekor-ink/70 hover:text-pink-600'
              }`}
            >
              <Clapperboard className="h-4 w-4" /> คลิปแห่งปี TikTok ({clips.length})
            </button>
          </div>

          <button
            type="button"
            onClick={loadAwards}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white/90 px-3.5 py-2.5 text-xs font-bold text-pink-600 shadow-sm hover:bg-pink-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรชผลโหวต
          </button>
        </div>
      </header>

      {/* Main Podium Stage */}
      <main className="mx-auto my-6 flex w-full max-w-7xl flex-1 items-center justify-center">
        {!hasItems ? (
          <div className="glass-card rounded-3xl p-12 text-center">
            <Trophy className="mx-auto h-12 w-12 text-pink-300" />
            <p className="mt-3 text-lg font-bold text-meekor-ink/70">
              ยังไม่มีรายการที่อนุมัติในหมวดนี้
            </p>
          </div>
        ) : (
          <div className="grid w-full items-end gap-6 lg:grid-cols-3">
            {podiumSlots.map((slot) => {
              const idx = slot.rank - 1;
              const photo = category === 'gallery' ? top3Photos[idx] : undefined;
              const clip = category === 'clips' ? top3Clips[idx] : undefined;
              const hasEntry = Boolean(photo || clip);
              const isShown = revealed[slot.rank];

              return (
                <div
                  key={slot.rank}
                  className={`relative flex flex-col overflow-hidden rounded-3xl border-2 p-5 transition-all duration-500 ${
                    slot.cardCls
                  } ${slot.elevated ? 'lg:-translate-y-4 lg:p-6' : ''}`}
                >
                  {/* Rank Header */}
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-black ${slot.badgeCls}`}
                    >
                      <span>{slot.medal}</span>
                      <span>{slot.label}</span>
                    </span>
                    {isShown && (photo || clip) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 text-sm font-black text-rose-600">
                        <Heart className="h-4 w-4 fill-rose-500" />
                        {(photo?.likesCount ?? clip?.likesCount ?? 0).toLocaleString()}
                      </span>
                    )}
                  </div>

                  {/* Body */}
                  {!hasEntry ? (
                    <div className="flex h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-pink-200 bg-white/50 text-center text-xs text-meekor-ink/45">
                      ไม่มีผู้เข้าชิงในอันดับนี้
                    </div>
                  ) : !isShown ? (
                    <button
                      type="button"
                      onClick={() => revealRank(slot.rank)}
                      className="group flex h-80 w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-pink-300/80 bg-gradient-to-br from-pink-100/70 via-white/80 to-purple-100/70 p-6 text-center transition hover:border-pink-400 hover:brightness-105"
                    >
                      <div
                        className={`flex h-20 w-20 items-center justify-center rounded-full text-4xl shadow-md transition group-hover:scale-110 ${
                          slot.rank === 1
                            ? 'bg-gradient-to-br from-amber-300 to-yellow-500'
                            : 'bg-gradient-to-br from-pink-300 to-purple-400'
                        }`}
                      >
                        {slot.medal}
                      </div>
                      <div>
                        <p className="text-lg font-black text-pink-700">
                          ซองประกาศผลอันดับ #{slot.rank}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-meekor-ink/60">
                          คลิกที่การ์ดนี้ หรือกดปุ่มด้านล่างเพื่อเปิดผล!
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-pink-500 px-4 py-1.5 text-xs font-bold text-white shadow-sm">
                        <Sparkles className="h-3.5 w-3.5" /> เปิดอันดับ #{slot.rank}
                      </span>
                    </button>
                  ) : photo ? (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setSpotlightPhoto(photo)}
                        className="group relative block w-full overflow-hidden rounded-2xl border border-pink-200 bg-pink-50/70"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolveImg(photo.imageUrl)}
                          alt={photo.title}
                          className={`w-full object-cover transition duration-300 group-hover:scale-105 ${
                            slot.elevated ? 'h-64 sm:h-72' : 'h-56 sm:h-60'
                          }`}
                        />
                        <span className="absolute bottom-2 right-2 rounded-lg bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white opacity-0 transition group-hover:opacity-100">
                          คลิกขยายเต็มจอ
                        </span>
                      </button>
                      <div>
                        <h2 className="line-clamp-2 text-lg font-extrabold text-meekor-ink">
                          {photo.title}
                        </h2>
                        {photo.caption && (
                          <p className="mt-1 line-clamp-2 text-xs text-meekor-ink/70">
                            {photo.caption}
                          </p>
                        )}
                        {photo.uploadedBy && (
                          <p className="mt-2 text-[11px] font-semibold text-pink-600/80">
                            เสนอโดย: 🐾 {photo.uploadedBy}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : clip ? (
                    <div className="space-y-3">
                      <div
                        className={`relative flex w-full items-center justify-center overflow-hidden rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-900 via-fuchsia-900 to-purple-900 ${
                          slot.elevated ? 'h-64 sm:h-72' : 'h-56 sm:h-60'
                        }`}
                      >
                        {clip.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={clip.thumbnailUrl}
                            alt={clip.title}
                            className="h-full w-full object-cover opacity-80"
                          />
                        ) : (
                          <Clapperboard className="h-16 w-16 text-pink-300/60" />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            playClick();
                            setSpotlightClip(clip);
                          }}
                          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/30 text-white transition hover:bg-black/45"
                        >
                          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-pink-500 to-rose-500 shadow-lg transition hover:scale-110">
                            <Play className="ml-1 h-7 w-7 fill-white text-white" />
                          </span>
                          <span className="rounded-full bg-black/60 px-3.5 py-1 text-xs font-extrabold">
                            กดเปิดเล่นคลิปบนจอ OBS
                          </span>
                        </button>
                      </div>
                      <div>
                        <h2 className="line-clamp-2 text-lg font-extrabold text-meekor-ink">
                          {clip.title}
                        </h2>
                        {clip.caption && (
                          <p className="mt-1 line-clamp-2 text-xs text-meekor-ink/70">
                            {clip.caption}
                          </p>
                        )}
                        {clip.uploadedBy && (
                          <p className="mt-2 text-[11px] font-semibold text-pink-600/80">
                            เสนอโดย: 🐾 {clip.uploadedBy}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Bottom Reveal Control Dock */}
      <footer className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-pink-200 bg-white/85 px-4 py-3 shadow-sm backdrop-blur-md">
        <button
          type="button"
          onClick={() => revealRank(3)}
          disabled={revealed[3]}
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-100 px-4 py-2 text-xs font-extrabold text-orange-700 transition hover:bg-orange-200 disabled:opacity-45"
        >
          🥉 เปิดอันดับ #3
        </button>
        <button
          type="button"
          onClick={() => revealRank(2)}
          disabled={revealed[2]}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-200 px-4 py-2 text-xs font-extrabold text-slate-700 transition hover:bg-slate-300 disabled:opacity-45"
        >
          🥈 เปิดอันดับ #2
        </button>
        <button
          type="button"
          onClick={() => revealRank(1)}
          disabled={revealed[1]}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 px-5 py-2 text-xs font-black text-white shadow-sm transition hover:brightness-105 disabled:opacity-45"
        >
          👑 เปิดอันดับ #1 (แชมป์!)
        </button>

        <span className="mx-1 hidden h-5 w-px bg-pink-200 sm:inline-block" />

        <button
          type="button"
          onClick={revealAll}
          className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-pink-50 px-3.5 py-2 text-xs font-bold text-pink-700 hover:bg-pink-100"
        >
          <Eye className="h-3.5 w-3.5" /> เปิดทั้งหมด
        </button>
        <button
          type="button"
          onClick={resetReveal}
          className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-3.5 py-2 text-xs font-bold text-meekor-ink/70 hover:bg-pink-50"
        >
          <EyeOff className="h-3.5 w-3.5" /> ซ่อนใหม่
        </button>
      </footer>

      {/* Spotlight Photo Modal */}
      {spotlightPhoto && (
        <div
          onClick={() => setSpotlightPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl overflow-hidden rounded-3xl border-2 border-amber-300 bg-white p-4 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setSpotlightPhoto(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-2 text-pink-600 shadow hover:bg-pink-50"
            >
              <X className="h-5 w-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveImg(spotlightPhoto.imageUrl)}
              alt={spotlightPhoto.title}
              className="max-h-[75vh] w-auto rounded-2xl object-contain"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <h3 className="text-lg font-extrabold text-meekor-ink">{spotlightPhoto.title}</h3>
                {spotlightPhoto.caption && (
                  <p className="text-xs text-meekor-ink/70">{spotlightPhoto.caption}</p>
                )}
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3.5 py-1.5 text-sm font-black text-rose-600">
                <Heart className="h-4 w-4 fill-rose-500" />
                {spotlightPhoto.likesCount.toLocaleString()} โหวต
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Spotlight TikTok Clip Player Modal */}
      {spotlightClip && (
        <div
          onClick={() => setSpotlightClip(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-pink-300 bg-white p-5 shadow-2xl space-y-3"
          >
            <button
              type="button"
              onClick={() => setSpotlightClip(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-pink-50 p-2 text-pink-600 hover:bg-pink-100"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="pr-8">
              <h3 className="text-base font-extrabold text-meekor-ink">{spotlightClip.title}</h3>
              {spotlightClip.uploadedBy && (
                <p className="text-xs font-semibold text-pink-600/80">
                  เสนอโดย: 🐾 {spotlightClip.uploadedBy}
                </p>
              )}
            </div>
            {spotlightClip.videoId ? (
              <div className="overflow-hidden rounded-2xl border border-pink-200 bg-black">
                <iframe
                  src={`https://www.tiktok.com/embed/v2/${spotlightClip.videoId}`}
                  title={spotlightClip.title}
                  className="h-[540px] w-full"
                  allow="encrypted-media; fullscreen; autoplay"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-pink-200 bg-pink-50 p-6 text-center">
                <p className="text-sm font-bold text-meekor-ink">ไม่สามารถฝังตัวเล่น TikTok สำหรับลิงก์นี้ได้</p>
                <a
                  href={spotlightClip.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-pink-500 px-4 py-2 text-xs font-bold text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> เปิดดูใน TikTok
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
