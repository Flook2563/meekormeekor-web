'use client';

import { useEffect, useState } from 'react';
import { Heart, Trophy, Camera, X } from 'lucide-react';
import type { GalleryPhoto } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';
import { playLike } from '@/lib/sfx';

function resolveImg(url: string) {
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

export default function MemeGalleryPage() {
  const { guest, socket } = useApp();
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [zoomPhoto, setZoomPhoto] = useState<GalleryPhoto | null>(null);

  useEffect(() => {
    apiFetch<GalleryPhoto[]>('/api/gallery').then(setPhotos).catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onUpdated = (all: GalleryPhoto[]) => setPhotos(all);
    socket.on('gallery:updated', onUpdated);
    return () => {
      socket.off('gallery:updated', onUpdated);
    };
  }, [socket]);

  async function handleLike(id: string) {
    if (!guest) return;
    playLike();
    setLikedIds((prev) => ({ ...prev, [id]: true }));
    try {
      await apiFetch<GalleryPhoto>(`/api/gallery/${id}/like`, {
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
      <main className="mx-auto max-w-5xl px-4 pt-8 space-y-8">
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-bold text-pink-600">
            <Camera className="h-3.5 w-3.5" /> Memory & Meme Gallery
          </span>
          <h1 className="text-3xl font-extrabold text-pink-700">
            📸 โหวตภาพ & มีมแห่งปี 2026
          </h1>
          <p className="text-sm text-meekor-ink/75">
            กดหัวใจให้ช็อตฮาหรือโมเมนต์ที่ชอบที่สุด! อันดับ Top 3 อัปเดตแบบ Real-time
          </p>
        </div>

        {photos.length === 0 ? (
          <div className="glass-card rounded-3xl p-12 text-center text-sm text-meekor-ink/60">
            ยังไม่มีรูปในแกลเลอรี (Admin สามารถอัปโหลดรูปได้ที่หน้า /admin/fun)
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
                      onClick={() => setZoomPhoto(photo)}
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
