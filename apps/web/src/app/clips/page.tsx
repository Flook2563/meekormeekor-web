'use client';

import { useEffect, useState } from 'react';
import {
  Heart,
  Trophy,
  Clapperboard,
  ExternalLink,
  X,
  Plus,
  Send,
  CheckCircle2
} from 'lucide-react';
import type { ClipItem } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { AdminStageButton } from '@/components/AdminStageButton';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { playClick, playLike, playSendSuccess } from '@/lib/sfx';

const CLIPS_PER_PAGE = 9;

export default function ClipsOfTheYearPage() {
  const { guest, settings, socket, trackRadarEvent } = useApp();
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [page, setPage] = useState(1);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [likingIds, setLikingIds] = useState<Record<string, boolean>>({});

  // Guest submission popup form
  const [showSubmitForm, setShowSubmitForm] = useState(false);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitNotice, setSubmitNotice] = useState('');
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    apiFetch<ClipItem[]>('/api/clips', { guestToken: guest?.sessionToken })
      .then((all) => {
        setClips(all);
        const initial: Record<string, boolean> = {};
        for (const c of all) {
          if (c.likedByMe) initial[c.id] = true;
        }
        setLikedIds(initial);
      })
      .catch(() => {});
  }, [guest?.sessionToken]);

  useEffect(() => {
    if (!socket) return;
    const onUpdated = (all: ClipItem[]) => setClips(all);
    socket.on('clips:updated', onUpdated);
    return () => {
      socket.off('clips:updated', onUpdated);
    };
  }, [socket]);

  async function handleLike(id: string) {
    if (!guest || likingIds[id]) return;
    playLike();
    setLikingIds((prev) => ({ ...prev, [id]: true }));
    try {
      const updated = await apiFetch<ClipItem>(`/api/clips/${id}/like`, {
        method: 'POST',
        guestToken: guest.sessionToken
      });
      setLikedIds((prev) => ({ ...prev, [id]: Boolean(updated.likedByMe) }));
      setClips((prev) =>
        prev.map((c) => (c.id === id ? { ...c, likesCount: updated.likesCount } : c))
      );
    } catch {
      // ignore
    } finally {
      setLikingIds((prev) => ({ ...prev, [id]: false }));
    }
  }

  async function handleSubmitClip(e: React.FormEvent) {
    e.preventDefault();
    if (!guest || !title.trim() || !tiktokUrl.trim()) return;
    setSubmitting(true);
    setSubmitError('');
    setSubmitNotice('');
    try {
      const created = await apiFetch<ClipItem>('/api/clips', {
        method: 'POST',
        guestToken: guest.sessionToken,
        body: JSON.stringify({
          title: title.trim(),
          caption: caption.trim(),
          tiktokUrl: tiktokUrl.trim()
        })
      });
      playSendSuccess();
      setTitle('');
      setCaption('');
      setTiktokUrl('');
      setSubmitNotice(
        created.status === 'APPROVED'
          ? 'เสนอคลิปขึ้นหน้าโหวตเรียบร้อยแล้ว! ✨'
          : 'ส่งคลิปเข้าคิวแล้ว! รอ Mod/Admin อนุมัติก่อนขึ้นหน้าเว็บนะ ✨'
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'ส่งคลิปไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(clips.length / CLIPS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * CLIPS_PER_PAGE;
  const visibleClips = clips.slice(startIndex, startIndex + CLIPS_PER_PAGE);

  function goToPage(next: number) {
    playClick();
    setPage(Math.min(Math.max(1, next), totalPages));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 pt-6 space-y-8">
        <AdminStageButton href="/stage/awards" label="เปิด OBS Stage (ประกาศรางวัล Top 3)" />
        <div className="text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-bold text-pink-600">
            <Clapperboard className="h-3.5 w-3.5" /> TikTok Clip Awards 2026
          </span>
          <h1 className="text-3xl font-extrabold text-pink-700">
            🎬 โหวตคลิปแห่งปี 2026
          </h1>
          <p className="text-sm text-meekor-ink/75">
            กดดูพรีวิวคลิป TikTok และกดหัวใจโหวตให้คลิปที่ฮาหรือประทับใจที่สุด! อันดับอัปเดตสดทันที
          </p>

          <div className="pt-1">
            <button
              type="button"
              disabled={!guest}
              onClick={() => {
                playClick();
                setShowSubmitForm(true);
                setSubmitError('');
                setSubmitNotice('');
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2 text-xs font-bold text-white shadow-neon-pink transition hover:brightness-105 active:scale-95 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              เสนอคลิป TikTok เข้าชิง
            </button>
          </div>
        </div>

        {/* Guest Clip Submission Popup Modal */}
        {showSubmitForm && guest && (
          <div
            onClick={() => setShowSubmitForm(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/50 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg rounded-3xl border-2 border-pink-300 bg-white p-6 shadow-neon-pink space-y-4"
            >
              <button
                type="button"
                onClick={() => setShowSubmitForm(false)}
                className="absolute right-4 top-4 rounded-full bg-pink-100 p-2 text-pink-600 hover:bg-pink-200"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="space-y-1 pr-8">
                <h2 className="text-base font-extrabold text-pink-700">
                  🎬 เสนอคลิป TikTok เข้าชิง
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-meekor-ink/70">
                  <span>
                    ส่งในชื่อ: <strong className="text-pink-600">{guest.displayName}</strong>
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      settings.clipsAutoApprove
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-amber-200 bg-amber-50 text-amber-700'
                    }`}
                  >
                    {settings.clipsAutoApprove
                      ? '⚡ ส่งแล้วขึ้นหน้าโหวตทันที'
                      : '🛡️ รอ Mod อนุมัติก่อนขึ้นหน้าเว็บ'}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmitClip} className="space-y-3">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ชื่อคลิป เช่น ช็อตหลุดขำทั้งแชท..."
                  maxLength={120}
                  required
                  className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink focus:border-pink-400 focus:outline-none"
                />
                <input
                  type="url"
                  value={tiktokUrl}
                  onChange={(e) => setTiktokUrl(e.target.value)}
                  placeholder="วางลิงก์ TikTok เช่น https://www.tiktok.com/@.../video/..."
                  required
                  className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink focus:border-pink-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="คำอธิบายสั้นๆ (ไม่ใส่ก็ได้)..."
                  maxLength={240}
                  className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink focus:border-pink-400 focus:outline-none"
                />

                {submitError && (
                  <p className="text-xs font-semibold text-rose-600">{submitError}</p>
                )}
                {submitNotice && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0" /> {submitNotice}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowSubmitForm(false)}
                    className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-xs font-bold text-pink-600 hover:bg-pink-50"
                  >
                    ปิด
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-xs font-bold text-white shadow-neon-pink disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submitting
                      ? 'กำลังส่ง...'
                      : settings.clipsAutoApprove
                        ? 'ส่งคลิปขึ้นหน้าโหวตเลย'
                        : 'ส่งคลิปเข้าคิวอนุมัติ'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {clips.length === 0 ? (
          <div className="glass-card rounded-3xl p-12 text-center text-sm text-meekor-ink/60">
            ยังไม่มีคลิป TikTok ในรายการ (ชาวแชทกดปุ่ม &quot;เสนอคลิป TikTok เข้าชิง&quot; ด้านบนได้เลย!)
          </div>
        ) : (
          <>
            <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {visibleClips.map((clip, i) => {
                const idx = startIndex + i;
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

                    {/* Embedded TikTok Preview Player (Lazy-loaded) */}
                    <div className="overflow-hidden rounded-2xl border border-pink-200 bg-pink-50/70">
                      {clip.videoId ? (
                        <iframe
                          src={`https://www.tiktok.com/embed/v2/${clip.videoId}`}
                          title={clip.title}
                          loading="lazy"
                          allow="encrypted-media; picture-in-picture"
                          allowFullScreen
                          className="h-[460px] w-full bg-white"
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
                            onClick={() => trackRadarEvent('MEDIA', `เปิดดูคลิป TikTok "${clip.title}"`)}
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
                          disabled={!guest || Boolean(likingIds[clip.id])}
                          onClick={() => {
                            trackRadarEvent('MEDIA', `กดหัวใจโหวตคลิป "${clip.title}"`);
                            handleLike(clip.id);
                          }}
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

            {/* Pagination Bar (only shows when > 9 clips) */}
            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => goToPage(safePage - 1)}
                  className="rounded-full border border-pink-200 bg-white px-4 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                >
                  ← ก่อนหน้า
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => goToPage(p)}
                    className={`h-9 min-w-[36px] rounded-full px-3 text-xs font-extrabold transition ${
                      p === safePage
                        ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-neon-pink'
                        : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => goToPage(safePage + 1)}
                  className="rounded-full border border-pink-200 bg-white px-4 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                >
                  ถัดไป →
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
