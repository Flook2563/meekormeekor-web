'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Upload,
  Sparkles,
  Camera,
  Palette,
  Clapperboard
} from 'lucide-react';
import type {
  ClipItem,
  DoodleItem,
  GachaFortune,
  GachaRarity,
  GalleryPhoto
} from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';

function resolveImg(url: string) {
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

export default function AdminFunPage() {
  const { adminToken } = useApp();

  // Gacha
  const [fortunes, setFortunes] = useState<GachaFortune[]>([]);
  const [fRarity, setFRarity] = useState<GachaRarity>('NORMAL');
  const [fTitle, setFTitle] = useState('');
  const [fMsg, setFMsg] = useState('');

  // Gallery
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [pTitle, setPTitle] = useState('');
  const [pCaption, setPCaption] = useState('');
  const [pUploader, setPUploader] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Doodles
  const [doodles, setDoodles] = useState<DoodleItem[]>([]);

  // TikTok Clips
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [cTitle, setCTitle] = useState('');
  const [cCaption, setCCaption] = useState('');
  const [cUploader, setCUploader] = useState('');
  const [cUrl, setCUrl] = useState('');
  const [addingClip, setAddingClip] = useState(false);

  async function loadAll() {
    const [f, p, d, c] = await Promise.all([
      apiFetch<GachaFortune[]>('/api/gacha/fortunes'),
      apiFetch<GalleryPhoto[]>('/api/gallery'),
      apiFetch<DoodleItem[]>('/api/doodles'),
      apiFetch<ClipItem[]>('/api/clips')
    ]);
    setFortunes(f);
    setPhotos(p);
    setDoodles(d);
    setClips(c);
  }

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  async function handleAddFortune(e: React.FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    await apiFetch('/api/admin/gacha/fortunes', {
      method: 'POST',
      adminToken,
      body: JSON.stringify({ rarity: fRarity, title: fTitle, message: fMsg })
    });
    setFTitle('');
    setFMsg('');
    await loadAll();
  }

  async function handleDeleteFortune(id: string) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/gacha/fortunes/${id}`, { method: 'DELETE', adminToken });
    await loadAll();
  }

  async function handleUploadGalleryPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !adminToken) return;
    if (!pTitle.trim()) {
      alert('กรุณาพิมพ์ชื่อภาพก่อนอัปโหลด');
      e.target.value = '';
      return;
    }
    setUploadingPhoto(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
        reader.readAsDataURL(file);
      });
      const up = await apiFetch<{ ok: boolean; url: string }>('/api/admin/upload/image', {
        method: 'POST',
        adminToken,
        body: JSON.stringify({ dataUrl })
      });
      await apiFetch('/api/admin/gallery', {
        method: 'POST',
        adminToken,
        body: JSON.stringify({
          title: pTitle.trim(),
          caption: pCaption.trim(),
          imageUrl: up.url,
          uploadedBy: pUploader.trim() || undefined
        })
      });
      setPTitle('');
      setPCaption('');
      setPUploader('');
      await loadAll();
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  async function handleDeletePhoto(id: string) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/gallery/${id}`, { method: 'DELETE', adminToken });
    await loadAll();
  }

  async function handleDeleteDoodle(id: string) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/doodles/${id}`, { method: 'DELETE', adminToken });
    await loadAll();
  }

  async function handleClearDoodles() {
    if (!adminToken || !confirm('ยืนยันล้างภาพวาดทั้งหมด?')) return;
    await apiFetch('/api/admin/doodles', { method: 'DELETE', adminToken });
    await loadAll();
  }

  async function handleAddClip(e: React.FormEvent) {
    e.preventDefault();
    if (!adminToken || !cTitle.trim() || !cUrl.trim()) return;
    setAddingClip(true);
    try {
      await apiFetch('/api/admin/clips', {
        method: 'POST',
        adminToken,
        body: JSON.stringify({
          title: cTitle.trim(),
          caption: cCaption.trim(),
          tiktokUrl: cUrl.trim(),
          uploadedBy: cUploader.trim() || undefined
        })
      });
      setCTitle('');
      setCCaption('');
      setCUploader('');
      setCUrl('');
      await loadAll();
    } finally {
      setAddingClip(false);
    }
  }

  async function handleDeleteClip(id: string) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/clips/${id}`, { method: 'DELETE', adminToken });
    await loadAll();
  }

  if (!adminToken) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="p-16 text-center">
          <Link
            href="/admin"
            className="rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-sm font-bold text-white"
          >
            ไปหน้า Admin Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 pt-6 space-y-8">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="rounded-xl border border-pink-200 bg-white p-2 text-pink-600 hover:bg-pink-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-pink-700">
              🎉 Fun & Interactive CMS
            </h1>
            <p className="text-xs text-meekor-ink/60">
              จัดการตู้กาชาเซียมซี, แกลเลอรีมีม และกระดานวาดรูป
            </p>
          </div>
        </div>

        {/* 1. TikTok Clips of the Year */}
        <section className="glass-card neon-border rounded-3xl p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-pink-700">
            <Clapperboard className="h-5 w-5 text-pink-500" /> คลิปแห่งปีจาก TikTok ({clips.length})
          </h2>
          <form onSubmit={handleAddClip} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={cTitle}
                onChange={(e) => setCTitle(e.target.value)}
                placeholder="ชื่อคลิป เช่น ช็อตฮาหลุดขำทั้งแชท..."
                className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                required
              />
              <input
                type="text"
                value={cCaption}
                onChange={(e) => setCCaption(e.target.value)}
                placeholder="คำอธิบายสั้นๆ (ไม่ใส่ก็ได้)..."
                className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
              />
              <input
                type="text"
                value={cUploader}
                onChange={(e) => setCUploader(e.target.value)}
                placeholder="ชื่อคนอัปโหลด / เครดิต (ไม่ใส่ก็ได้)..."
                className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="url"
                value={cUrl}
                onChange={(e) => setCUrl(e.target.value)}
                placeholder="วางลิงก์ TikTok เช่น https://www.tiktok.com/@meekormeekor/video/..."
                className="flex-1 rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                required
              />
              <button
                type="submit"
                disabled={addingClip}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-xs font-bold text-white shadow-neon-pink disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {addingClip ? 'กำลังเพิ่ม...' : 'เพิ่มคลิป TikTok'}
              </button>
            </div>
          </form>

          {clips.length > 0 && (
            <div className="space-y-2 pt-2">
              {clips.map((c, idx) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-pink-100 bg-white px-4 py-3"
                >
                  <div className="min-w-0">
                    <span className="mr-2 rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-black text-pink-700">
                      #{idx + 1} • ❤️ {c.likesCount}
                    </span>
                    <span className="text-sm font-bold text-meekor-ink">{c.title}</span>
                    <p className="truncate text-xs text-meekor-ink/60">{c.tiktokUrl}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteClip(c.id)}
                    className="rounded-lg bg-rose-50 p-1.5 text-rose-500 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 2. Memory & Meme Gallery Upload */}
        <section className="glass-card rounded-3xl p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-pink-700">
            <Camera className="h-5 w-5 text-pink-500" /> แกลเลอรีโหวตภาพ & มีมแห่งปี ({photos.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={pTitle}
              onChange={(e) => setPTitle(e.target.value)}
              placeholder="ชื่อภาพ / ช็อตฮา..."
              className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
            />
            <input
              type="text"
              value={pCaption}
              onChange={(e) => setPCaption(e.target.value)}
              placeholder="คำอธิบายสั้นๆ (ไม่ใส่ก็ได้)..."
              className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
            />
            <input
              type="text"
              value={pUploader}
              onChange={(e) => setPUploader(e.target.value)}
              placeholder="ชื่อคนอัปโหลด / เครดิต (ไม่ใส่ก็ได้)..."
              className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-xs font-bold text-white shadow-neon-pink">
            <Upload className="h-4 w-4" />
            {uploadingPhoto ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปเข้าแกลเลอรี'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleUploadGalleryPhoto}
              disabled={uploadingPhoto}
              className="hidden"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-3 pt-2">
            {photos.map((p) => (
              <div key={p.id} className="rounded-2xl border border-pink-200 bg-white p-3 space-y-2">
                <img
                  src={resolveImg(p.imageUrl)}
                  alt={p.title}
                  className="aspect-video w-full rounded-xl object-cover"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-meekor-ink">{p.title}</p>
                    <p className="text-[11px] text-pink-500">❤️ {p.likesCount}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(p.id)}
                    className="rounded-lg bg-rose-50 p-1.5 text-rose-500 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Lucky Gacha Fortunes */}
        <section className="glass-card rounded-3xl p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-pink-700">
            <Sparkles className="h-5 w-5 text-purple-500" /> คำทำนายในตู้กาชาเซียมซี ({fortunes.length})
          </h2>
          <form onSubmit={handleAddFortune} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={fRarity}
                onChange={(e) => setFRarity(e.target.value as GachaRarity)}
                className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
              >
                <option value="NORMAL">NORMAL (55%)</option>
                <option value="RARE">RARE (30%)</option>
                <option value="SSR">SSR (12%)</option>
                <option value="SECRET">SECRET (3%)</option>
              </select>
              <input
                type="text"
                value={fTitle}
                onChange={(e) => setFTitle(e.target.value)}
                placeholder="ชื่อฉายา เช่น ชาวแชทดวงเฮง 🍀"
                className="sm:col-span-2 rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                required
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={fMsg}
                onChange={(e) => setFMsg(e.target.value)}
                placeholder="คำทำนาย / คำอวยพร..."
                className="flex-1 rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                required
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-pink-500 px-4 py-2.5 text-xs font-bold text-white"
              >
                <Plus className="h-4 w-4" /> เพิ่ม
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {fortunes.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-pink-100 bg-white px-4 py-2.5"
              >
                <div>
                  <span className="mr-2 rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-black text-pink-700">
                    {f.rarity}
                  </span>
                  <span className="text-sm font-bold text-meekor-ink">{f.title}</span>
                  <p className="text-xs text-meekor-ink/70">{f.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteFortune(f.id)}
                  className="rounded-lg bg-rose-50 p-1.5 text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Doodle Moderation */}
        <section className="glass-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-pink-700">
              <Palette className="h-5 w-5 text-pink-500" /> ภาพวาดบน Doodle Board ({doodles.length})
            </h2>
            {doodles.length > 0 && (
              <button
                type="button"
                onClick={handleClearDoodles}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" /> ล้างภาพวาดทั้งหมด
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {doodles.map((d) => (
              <div key={d.id} className="rounded-2xl border border-pink-200 bg-white p-2.5">
                <img
                  src={resolveImg(d.imageUrl)}
                  alt={d.authorName}
                  className="aspect-[600/380] w-full rounded-xl border border-pink-100 object-contain"
                />
                <div className="mt-2 flex items-center justify-between">
                  <span className="truncate text-xs font-bold text-pink-600">🐾 {d.authorName}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteDoodle(d.id)}
                    className="rounded-lg bg-rose-50 p-1 text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
