'use client';

import { useEffect, useState } from 'react';
import {
  Heart,
  Trophy,
  Clapperboard,
  ExternalLink,
  Play,
  X,
  Plus,
  Send,
  CheckCircle2
} from 'lucide-react';
import type { ClipItem } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';
import { playClick, playLike, playSendSuccess } from '@/lib/sfx';

function resolveImg(url: string) {
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

export default function ClipsOfTheYearPage() {
  const { guest, socket } = useApp();
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [likingIds, setLikingIds] = useState<Record<string, boolean>>({});
  const [activeClipId, setActiveClipId] = useState<string | null>(null);
  const [fallbackThumbs, setFallbackThumbs] = useState<Record<string, string>>({});

  // Client-side oEmbed fallback if a clip has no server-cached thumbnail yet
  useEffect(() => {
    const missing = clips.filter((c) => !c.thumbnailUrl && !fallbackThumbs[c.id]);
    if (missing.length === 0) return;
    let cancelled = false;
    missing.forEach(async (clip) => {
      try {
        const cleanUrl = clip.tiktokUrl.split('?')[0];
        const candidates = [cleanUrl];
        if (clip.videoId && !cleanUrl.includes('/video/')) {
          candidates.push(`https://www.tiktok.com/@tiktok/video/${clip.videoId}`);
        }
        for (const target of candidates) {
          const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(target)}`);
          if (!res.ok) continue;
          const data = (await res.json()) as { thumbnail_url?: string };
          if (!cancelled && data.thumbnail_url) {
            setFallbackThumbs((prev) => ({ ...prev, [clip.id]: data.thumbnail_url! }));
            return;
          }
        }
      } catch {
        // ignore
      }
    });
    return () => {
      cancelled = true;
    };
  }, [clips, fallbackThumbs]);

  // Guest submission form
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

  const activeClip = activeClipId ? clips.find((c) => c.id === activeClipId) ?? null : null;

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
      await apiFetch<ClipItem>('/api/clips', {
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
      setSubmitNotice('ส่งคลิปเข้าคิวแล้ว! รอ Mod/Admin อนุมัติก่อนขึ้นหน้าเว็บนะ ✨');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'ส่งคลิปไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 pt-8 space-y-8">
        <div className="text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-bold text-pink-600">
            <Clapperboard className="h-3.5 w-3.5" /> TikTok Clip Awards 2026
          </span>
          <h1 className="text-3xl font-extrabold text-pink-700">
            🎬 โหวตคลิปแห่งปี 2026
          </h1>
          <p className="text-sm text-meekor-ink/75">
            กดปุ่มเล่นคลิปเพื่อดูแบบ Popup แล้วกดหัวใจโหวตให้คลิปที่ฮาหรือประทับใจที่สุด!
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
                  <span>ส่งในชื่อ: <strong className="text-pink-600">{guest.displayName}</strong></span>
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                    รอ Mod อนุมัติก่อนขึ้นหน้าเว็บ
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
                    {submitting ? 'กำลังส่ง...' : 'ส่งคลิปเข้าคิวอนุมัติ'}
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
          <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {clips.map((clip, idx) => {
              const medals = ['🥇 #1', '🥈 #2', '🥉 #3'];
              const rankLabel = idx < 3 ? medals[idx] : `#${idx + 1}`;
              const isLiked = Boolean(likedIds[clip.id]);

              return (
                <article
                  key={clip.id}
                  className={`glass-card flex flex-col justify-between overflow-hidden rounded-3xl p-4 transition hover:-translate-y-0.5 ${
                    idx === 0 ? 'neon-border ring-2 ring-amber-300/80' : ''
                  }`}
                >
                  {/* Top Rank Header */}
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-black shadow-sm ${
                        idx === 0
                          ? 'bg-gradient-to-r from-amber-200 to-yellow-100 text-amber-900 border border-amber-400'
                          : idx === 1
                            ? 'bg-slate-100 text-slate-700 border border-slate-300'
                            : idx === 2
                              ? 'bg-orange-100 text-orange-800 border border-orange-300'
                              : 'bg-pink-50 text-pink-600 border border-pink-200'
                      }`}
                    >
                      {idx === 0 && <Trophy className="h-3 w-3 text-amber-600" />}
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

                  {/* Compact Playable Preview Card with Thumbnail */}
                  {(() => {
                    const thumbSrc = clip.thumbnailUrl
                      ? resolveImg(clip.thumbnailUrl)
                      : fallbackThumbs[clip.id] || null;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          setActiveClipId(clip.id);
                        }}
                        className="group relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-100 via-rose-50 to-purple-100 text-center transition hover:border-pink-400 hover:shadow-md"
                      >
                        {thumbSrc && (
                          <img
                            src={thumbSrc}
                            alt={clip.title}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        )}
                        <div
                          className={`absolute inset-0 transition ${
                            thumbSrc ? 'bg-black/25 group-hover:bg-black/35' : ''
                          }`}
                        />
                        <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-neon-pink transition group-hover:scale-110">
                          <Play className="h-5 w-5 translate-x-0.5 fill-white" />
                        </span>
                        <span className="relative z-10 rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-pink-600 shadow-sm">
                          ▶ กดเล่นคลิป
                        </span>
                      </button>
                    );
                  })()}

                  {/* Title, Caption & Live Vote Button */}
                  <div className="mt-3 flex flex-1 flex-col justify-between space-y-3">
                    <div>
                      <h2 className="line-clamp-2 text-sm font-bold text-meekor-ink">
                        {clip.title}
                      </h2>
                      {clip.caption && (
                        <p className="mt-1 line-clamp-2 text-xs text-meekor-ink/70">
                          {clip.caption}
                        </p>
                      )}
                      {clip.uploadedBy && (
                        <p className="mt-1.5 text-[11px] text-pink-500/80">
                          อัปโหลดโดย: {clip.uploadedBy}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-pink-100 pt-3">
                      <span className="text-[11px] font-semibold text-pink-500">
                        คะแนนโหวต
                      </span>
                      <button
                        type="button"
                        disabled={!guest}
                        onClick={() => handleLike(clip.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition active:scale-95 ${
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

        {/* Popup TikTok Player Modal */}
        {activeClip && (
          <div
            onClick={() => setActiveClipId(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/50 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-3xl border-2 border-pink-300 bg-white p-5 shadow-neon-pink space-y-4"
            >
              <button
                type="button"
                onClick={() => setActiveClipId(null)}
                className="absolute right-4 top-4 rounded-full bg-pink-100 p-2 text-pink-600 hover:bg-pink-200"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="pr-10">
                <h3 className="text-base font-extrabold text-pink-700">{activeClip.title}</h3>
                {activeClip.caption && (
                  <p className="mt-0.5 text-xs text-meekor-ink/70">{activeClip.caption}</p>
                )}
                {activeClip.uploadedBy && (
                  <p className="mt-0.5 text-[11px] text-pink-500/80">
                    อัปโหลดโดย: {activeClip.uploadedBy}
                  </p>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-pink-200 bg-pink-50">
                {activeClip.videoId ? (
                  <iframe
                    src={`https://www.tiktok.com/embed/v2/${activeClip.videoId}`}
                    title={activeClip.title}
                    allow="encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="h-[500px] w-full bg-white"
                  />
                ) : (
                  <div className="flex h-[220px] flex-col items-center justify-center gap-3 p-6 text-center">
                    <Clapperboard className="h-10 w-10 text-pink-400" />
                    <p className="text-xs text-meekor-ink/70">
                      ลิงก์สั้นไม่สามารถฝังพรีวิวได้ กดปุ่มด้านล่างเพื่อเปิดดูใน TikTok
                    </p>
                    <a
                      href={activeClip.tiktokUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-4 py-2 text-xs font-bold text-white"
                    >
                      เปิดดูคลิปใน TikTok ↗
                    </a>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <a
                  href={activeClip.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-pink-600 hover:underline"
                >
                  เปิดใน TikTok <ExternalLink className="h-3.5 w-3.5" />
                </a>

                <button
                  type="button"
                  disabled={!guest}
                  onClick={() => handleLike(activeClip.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition active:scale-95 ${
                    likedIds[activeClip.id]
                      ? 'border-pink-400 bg-pink-100 text-pink-700'
                      : 'border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${likedIds[activeClip.id] ? 'fill-pink-500 text-pink-500' : ''}`}
                  />
                  โหวตคลิปนี้ ({activeClip.likesCount.toLocaleString()})
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
