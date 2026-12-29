'use client';

import { useEffect, useState } from 'react';
import { Heart, Trophy, Clapperboard, ExternalLink } from 'lucide-react';
import type { ClipItem } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { playLike } from '@/lib/sfx';

export default function ClipsOfTheYearPage() {
  const { guest, socket } = useApp();
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    apiFetch<ClipItem[]>('/api/clips').then(setClips).catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onUpdated = (all: ClipItem[]) => setClips(all);
    socket.on('clips:updated', onUpdated);
    return () => {
      socket.off('clips:updated', onUpdated);
    };
  }, [socket]);

  async function handleLike(id: string) {
    if (!guest) return;
    playLike();
    setLikedIds((prev) => ({ ...prev, [id]: true }));
    try {
      await apiFetch<ClipItem>(`/api/clips/${id}/like`, {
        method: 'POST',
        guestToken: guest.sessionToken
      });
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 pt-8 space-y-8">
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-bold text-pink-600">
            <Clapperboard className="h-3.5 w-3.5" /> TikTok Clip Awards 2026
          </span>
          <h1 className="text-3xl font-extrabold text-pink-700">
            🎬 โหวตคลิปแห่งปี 2026
          </h1>
          <p className="text-sm text-meekor-ink/75">
            กดดูพรีวิวคลิป TikTok และกดหัวใจโหวตให้คลิปที่ฮาหรือประทับใจที่สุด! อันดับอัปเดตสดทันที
          </p>
        </div>

        {clips.length === 0 ? (
          <div className="glass-card rounded-3xl p-12 text-center text-sm text-meekor-ink/60">
            ยังไม่มีคลิป TikTok ในรายการ (Admin สามารถวางลิงก์ TikTok เพิ่มได้ที่หน้า /admin/fun)
          </div>
        ) : (
          <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {clips.map((clip, idx) => {
              const medals = ['🥇 อันดับ #1', '🥈 อันดับ #2', '🥉 อันดับ #3'];
              const rankLabel = idx < 3 ? medals[idx] : `อันดับ #${idx + 1}`;
              const isLiked = Boolean(likedIds[clip.id]);

              return (
                <article
                  key={clip.id}
                  className={`glass-card flex flex-col justify-between overflow-hidden rounded-3xl p-4 transition ${
                    idx === 0 ? 'neon-border ring-2 ring-amber-300/80' : ''
                  }`}
                >
                  {/* Top Rank Header */}
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black shadow-sm ${
                        idx === 0
                          ? 'bg-gradient-to-r from-amber-200 to-yellow-100 text-amber-900 border border-amber-400'
                          : idx === 1
                            ? 'bg-slate-100 text-slate-700 border border-slate-300'
                            : idx === 2
                              ? 'bg-orange-100 text-orange-800 border border-orange-300'
                              : 'bg-pink-50 text-pink-600 border border-pink-200'
                      }`}
                    >
                      {idx === 0 && <Trophy className="h-3.5 w-3.5 text-amber-600" />}
                      {rankLabel}
                    </span>

                    <a
                      href={clip.tiktokUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-pink-200 bg-white px-2.5 py-1 text-[11px] font-bold text-pink-600 hover:bg-pink-50"
                    >
                      TikTok <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  {/* Embedded TikTok Preview Player */}
                  <div className="overflow-hidden rounded-2xl border border-pink-200 bg-pink-50/70">
                    {clip.videoId ? (
                      <iframe
                        src={`https://www.tiktok.com/embed/v2/${clip.videoId}`}
                        title={clip.title}
                        allow="encrypted-media; picture-in-picture"
                        allowFullScreen
                        className="h-[480px] w-full bg-white"
                      />
                    ) : (
                      <div className="flex h-[240px] flex-col items-center justify-center gap-3 p-6 text-center">
                        <Clapperboard className="h-10 w-10 text-pink-400" />
                        <p className="text-xs text-meekor-ink/70">
                          ลิงก์สั้นไม่สามารถฝังพรีวิวได้ กดปุ่มด้านล่างเพื่อเปิดดูใน TikTok
                        </p>
                        <a
                          href={clip.tiktokUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-4 py-2 text-xs font-bold text-white"
                        >
                          เปิดดูคลิปใน TikTok ↗
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Title, Caption & Live Vote Button */}
                  <div className="mt-4 space-y-3">
                    <div>
                      <h2 className="text-base font-bold text-meekor-ink">{clip.title}</h2>
                      {clip.caption && (
                        <p className="mt-1 text-xs text-meekor-ink/70">{clip.caption}</p>
                      )}
                      {clip.uploadedBy && (
                        <p className="mt-1 text-[11px] text-pink-500/80">
                          อัปโหลดโดย: {clip.uploadedBy}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-pink-100 pt-3">
                      <span className="text-xs font-semibold text-pink-500">
                        คะแนนโหวตทั้งหมด
                      </span>
                      <button
                        type="button"
                        disabled={!guest}
                        onClick={() => handleLike(clip.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold transition active:scale-95 ${
                          isLiked
                            ? 'border-pink-400 bg-pink-100 text-pink-700'
                            : 'border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${isLiked ? 'fill-pink-500 text-pink-500' : ''}`}
                        />
                        {clip.likesCount.toLocaleString()}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}
