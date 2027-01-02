'use client';

import { useEffect, useState } from 'react';
import { Heart, Trophy, Camera, X, Plus, Upload, Send, CheckCircle2 } from 'lucide-react';
import type { GalleryPhoto } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { AdminStageButton } from '@/components/AdminStageButton';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';
import { playClick, playLike, playSendSuccess } from '@/lib/sfx';

function resolveImg(url: string) {
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

export default function MemeGalleryPage() {
  const { guest, settings, socket, trackRadarEvent } = useApp();
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [likingIds, setLikingIds] = useState<Record<string, boolean>>({});
  const [zoomPhoto, setZoomPhoto] = useState<GalleryPhoto | null>(null);

  // Guest submission form
  const [showSubmitForm, setShowSubmitForm] = useState(false);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [submitNotice, setSubmitNotice] = useState('');
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    apiFetch<GalleryPhoto[]>('/api/gallery', { guestToken: guest?.sessionToken })
      .then((all) => {
        setPhotos(all);
        const initial: Record<string, boolean> = {};
        for (const p of all) {
          if (p.likedByMe) initial[p.id] = true;
        }
        setLikedIds(initial);
      })
      .catch(() => {});
  }, [guest?.sessionToken]);

  useEffect(() => {
    if (!socket) return;
    const onUpdated = (all: GalleryPhoto[]) => setPhotos(all);
    socket.on('gallery:updated', onUpdated);
    return () => {
      socket.off('gallery:updated', onUpdated);
    };
  }, [socket]);

  async function handleLike(id: string) {
    if (!guest || likingIds[id]) return;
    playLike();
    setLikingIds((prev) => ({ ...prev, [id]: true }));
    try {
      const updated = await apiFetch<GalleryPhoto>(`/api/gallery/${id}/like`, {
        method: 'POST',
        guestToken: guest.sessionToken
      });
      setLikedIds((prev) => ({ ...prev, [id]: Boolean(updated.likedByMe) }));
      setPhotos((prev) =>
        prev.map((p) => (p.id === id ? { ...p, likesCount: updated.likesCount } : p))
      );
    } catch {
      // ignore
    } finally {
      setLikingIds((prev) => ({ ...prev, [id]: false }));
    }
  }

  function handleSelectFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setSubmitError('');
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setSubmitError('ไฟล์รูปใหญ่เกินไป (จำกัดไม่เกิน 8 MB)');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPreviewDataUrl(String(reader.result));
    reader.onerror = () => setSubmitError('อ่านไฟล์รูปไม่สำเร็จ');
    reader.readAsDataURL(file);
  }

  async function handleSubmitPhoto(e: React.FormEvent) {
    e.preventDefault();
    if (!guest || !title.trim() || !previewDataUrl) return;
    setSubmitting(true);
    setSubmitError('');
    setSubmitNotice('');
    try {
      const created = await apiFetch<GalleryPhoto>('/api/gallery', {
        method: 'POST',
        guestToken: guest.sessionToken,
        body: JSON.stringify({
          title: title.trim(),
          caption: caption.trim(),
          dataUrl: previewDataUrl
        })
      });
      playSendSuccess();
      setTitle('');
      setCaption('');
      setPreviewDataUrl('');
      setSubmitNotice(
        created.status === 'APPROVED'
          ? 'ส่งรูปขึ้นแกลเลอรีเรียบร้อยแล้ว! ✨'
          : 'ส่งรูปเข้าคิวแล้ว! รอ Mod/Admin อนุมัติก่อนขึ้นหน้าเว็บนะ ✨'
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'ส่งรูปไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 pt-6 space-y-8">
        <AdminStageButton href="/stage/awards" label="เปิด OBS Stage (ประกาศรางวัล Top 3)" />
        <div className="text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-bold text-pink-600">
            <Camera className="h-3.5 w-3.5" /> Memory & Meme Gallery
          </span>
          <h1 className="text-3xl font-extrabold text-pink-700">
            📸 โหวตภาพ & มีมแห่งปี 2026
          </h1>
          <p className="text-sm text-meekor-ink/75">
            กดหัวใจให้ช็อตฮาหรือโมเมนต์ที่ชอบที่สุด! อันดับ Top 3 อัปเดตแบบ Real-time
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
              ส่งรูปภาพ / มีมเข้าชิง
            </button>
          </div>
        </div>

        {/* Guest Photo Submission Popup Modal */}
        {showSubmitForm && guest && (
          <div
            onClick={() => setShowSubmitForm(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/50 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border-2 border-pink-300 bg-white p-6 shadow-neon-pink space-y-4"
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
                  📸 ส่งรูปภาพ / มีมเข้าชิง
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-meekor-ink/70">
                  <span>ส่งในชื่อ: <strong className="text-pink-600">{guest.displayName}</strong></span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      settings.galleryAutoApprove
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-amber-200 bg-amber-50 text-amber-700'
                    }`}
                  >
                    {settings.galleryAutoApprove
                      ? '⚡ ส่งแล้วขึ้นหน้าเว็บทันที'
                      : '🛡️ รอ Mod อนุมัติก่อนขึ้นหน้าเว็บ'}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmitPhoto} className="space-y-3">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ชื่อภาพ / ช็อตฮา..."
                  maxLength={120}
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

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-4 py-2 text-xs font-bold text-pink-600 hover:bg-pink-100">
                    <Upload className="h-4 w-4" />
                    {previewDataUrl ? 'เปลี่ยนไฟล์รูปภาพ' : 'เลือกไฟล์รูปภาพ (ไม่เกิน 8 MB)'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleSelectFile}
                      className="hidden"
                    />
                  </label>
                  {previewDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewDataUrl('')}
                      className="text-xs font-semibold text-rose-500 hover:underline"
                    >
                      ลบรูปที่เลือก
                    </button>
                  )}
                </div>

                {previewDataUrl && (
                  <div className="overflow-hidden rounded-2xl border border-pink-200 bg-pink-50 p-2">
                    <img
                      src={previewDataUrl}
                      alt="Preview"
                      className="max-h-52 w-full rounded-xl object-contain"
                    />
                  </div>
                )}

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
                    disabled={submitting || !previewDataUrl}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-xs font-bold text-white shadow-neon-pink disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submitting
                      ? 'กำลังส่ง...'
                      : settings.galleryAutoApprove
                        ? 'ส่งรูปขึ้นแกลเลอรีเลย'
                        : 'ส่งรูปเข้าคิวอนุมัติ'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {photos.length === 0 ? (
          <div className="glass-card rounded-3xl p-12 text-center text-sm text-meekor-ink/60">
            ยังไม่มีรูปในแกลเลอรี (ชาวแชทกดปุ่ม &quot;ส่งรูปภาพ / มีมเข้าชิง&quot; ด้านบนได้เลย!)
          </div>
        ) : (
          <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((photo, idx) => {
              const medals = ['🥇 #1', '🥈 #2', '🥉 #3'];
              const isTop3 = idx < 3;
              return (
                <article
                  key={photo.id}
                  className={`glass-card relative flex flex-col justify-between overflow-hidden rounded-3xl p-4 transition hover:-translate-y-0.5 ${
                    idx === 0 ? 'neon-border' : ''
                  }`}
                >
                  {isTop3 && (
                    <span className="absolute left-6 top-6 z-10 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-black text-pink-600 shadow">
                      {idx === 0 && <Trophy className="h-3.5 w-3.5 text-amber-500" />}
                      {medals[idx]}
                    </span>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => {
                    setZoomPhoto(photo);
                    trackRadarEvent('MEDIA', `เปิดดูรูปแกลเลอรี "${photo.title}"`);
                  }}
                      className="block w-full overflow-hidden rounded-2xl border border-pink-100 bg-pink-50"
                    >
                      <img
                        src={resolveImg(photo.imageUrl)}
                        alt={photo.title}
                        className="aspect-[16/10] w-full object-cover transition duration-300 hover:scale-105"
                      />
                    </button>
                    <h2 className="mt-3 text-base font-bold text-meekor-ink">{photo.title}</h2>
                    {photo.caption && (
                      <p className="mt-1 text-xs text-meekor-ink/70">{photo.caption}</p>
                    )}
                    {photo.uploadedBy && (
                      <p className="mt-1 text-[11px] text-pink-500/80">
                        อัปโหลดโดย: {photo.uploadedBy}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-pink-100 pt-3">
                    <span className="text-xs font-semibold text-pink-500">
                      อันดับ #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleLike(photo.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold transition active:scale-95 ${
                        likedIds[photo.id]
                          ? 'border-pink-400 bg-pink-100 text-pink-700'
                          : 'border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${likedIds[photo.id] ? 'fill-pink-500 text-pink-500' : ''}`}
                      />
                      {photo.likesCount.toLocaleString()}
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {zoomPhoto && (
          <div
            onClick={() => setZoomPhoto(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/45 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-3xl rounded-3xl border-2 border-pink-300 bg-white p-5 shadow-neon-pink"
            >
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                className="absolute right-4 top-4 rounded-full bg-pink-100 p-2 text-pink-600"
              >
                <X className="h-4 w-4" />
              </button>
              <img
                src={resolveImg(zoomPhoto.imageUrl)}
                alt={zoomPhoto.title}
                className="max-h-[70vh] w-full rounded-2xl object-contain bg-pink-50"
              />
              <h3 className="mt-3 text-center text-lg font-extrabold text-pink-700">
                {zoomPhoto.title}
              </h3>
              {zoomPhoto.caption && (
                <p className="mt-1 text-center text-xs text-meekor-ink/70">{zoomPhoto.caption}</p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
