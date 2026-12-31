'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Upload,
  Sparkles,
  Camera,
  Palette,
  Clapperboard,
  Check,
  EyeOff,
  Play,
  X,
  ExternalLink,
  Search
} from 'lucide-react';
import type {
  ClipItem,
  DoodleItem,
  GachaFortune,
  GachaRarity,
  GalleryPhoto,
  ModerationStatus
} from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';

function resolveImg(url: string) {
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

function StatusBadge({ status }: { status?: ModerationStatus }) {
  const s = status ?? 'APPROVED';
  if (s === 'PENDING') {
    return (
      <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
        ⏳ รออนุมัติ
      </span>
    );
  }
  if (s === 'HIDDEN') {
    return (
      <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-600">
        👁️ ซ่อนอยู่
      </span>
    );
  }
  return (
    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-700">
      ✅ แสดงอยู่
    </span>
  );
}

function PaginationBar({
  totalItems,
  page,
  perPage,
  onChange
}: {
  totalItems: number;
  page: number;
  perPage: number;
  onChange: (next: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  if (totalPages <= 1) return null;
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * perPage;

  const pages: Array<number | '...'> = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...');
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-pink-100">
      <span className="text-xs text-meekor-ink/60">
        แสดง {(start + 1).toLocaleString()}–
        {Math.min(totalItems, start + perPage).toLocaleString()} จาก {totalItems.toLocaleString()}{' '}
        รายการ (หน้า {safePage} / {totalPages})
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onChange(safePage - 1)}
          className="rounded-full border border-pink-200 bg-white px-3 py-1 text-xs font-semibold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
        >
          ← ก่อนหน้า
        </button>
        {pages.map((p, idx) =>
          p === '...' ? (
            <span key={`d-${idx}`} className="px-1 text-xs text-meekor-ink/40">
              ...
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onChange(p)}
              className={`h-7 min-w-[28px] rounded-full px-2 text-xs font-bold transition ${
                p === safePage
                  ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                  : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
              }`}
            >
              {p}
            </button>
          )
        )}
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onChange(safePage + 1)}
          className="rounded-full border border-pink-200 bg-white px-3 py-1 text-xs font-semibold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
        >
          ถัดไป →
        </button>
      </div>
    </div>
  );
}

export default function AdminFunPage() {
  const { guest, adminToken, socket } = useApp();

  // Tabs & Pagination / Search state
  const [activeTab, setActiveTab] = useState<'clips' | 'gallery' | 'doodles' | 'gacha'>('clips');
  const [clipSearch, setClipSearch] = useState('');
  const [clipStatusFilter, setClipStatusFilter] = useState<'ALL' | ModerationStatus>('ALL');
  const [clipPage, setClipPage] = useState(1);

  const [photoSearch, setPhotoSearch] = useState('');
  const [photoStatusFilter, setPhotoStatusFilter] = useState<'ALL' | ModerationStatus>('ALL');
  const [photoPage, setPhotoPage] = useState(1);

  const [doodleSearch, setDoodleSearch] = useState('');
  const [doodlePage, setDoodlePage] = useState(1);

  const [fortunePage, setFortunePage] = useState(1);

  // Gacha
  const [fortunes, setFortunes] = useState<GachaFortune[]>([]);
  const [fRarity, setFRarity] = useState<GachaRarity>('NORMAL');
  const [fTitle, setFTitle] = useState('');
  const [fMsg, setFMsg] = useState('');

  // Gallery
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [pTitle, setPTitle] = useState('');
  const [pCaption, setPCaption] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Doodles
  const [doodles, setDoodles] = useState<DoodleItem[]>([]);

  // TikTok Clips
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [cTitle, setCTitle] = useState('');
  const [cCaption, setCCaption] = useState('');
  const [cUrl, setCUrl] = useState('');
  const [addingClip, setAddingClip] = useState(false);
  const [previewClip, setPreviewClip] = useState<ClipItem | null>(null);

  const loadAll = useCallback(async () => {
    if (!adminToken) return;
    const [f, p, d, c] = await Promise.all([
      apiFetch<GachaFortune[]>('/api/gacha/fortunes'),
      apiFetch<GalleryPhoto[]>('/api/admin/gallery', { adminToken }),
      apiFetch<DoodleItem[]>('/api/doodles'),
      apiFetch<ClipItem[]>('/api/admin/clips', { adminToken })
    ]);
    setFortunes(f);
    setPhotos(p);
    setDoodles(d);
    setClips(c);
  }, [adminToken]);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

  useEffect(() => {
    if (!socket || !adminToken) return;
    socket.emit('admin:subscribe', { token: adminToken });
    const onPending = () => {
      loadAll().catch(() => {});
    };
    socket.on('clips:pending', onPending);
    socket.on('gallery:pending', onPending);
    return () => {
      socket.off('clips:pending', onPending);
      socket.off('gallery:pending', onPending);
    };
  }, [socket, adminToken, loadAll]);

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
          uploadedBy: guest?.displayName || 'Admin'
        })
      });
      setPTitle('');
      setPCaption('');
      await loadAll();
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  async function handleSetPhotoStatus(id: string, status: ModerationStatus) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/gallery/${id}`, {
      method: 'PATCH',
      adminToken,
      body: JSON.stringify({ status })
    });
    await loadAll();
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
          uploadedBy: guest?.displayName || 'Admin'
        })
      });
      setCTitle('');
      setCCaption('');
      setCUrl('');
      await loadAll();
    } finally {
      setAddingClip(false);
    }
  }

  async function handleSetClipStatus(id: string, status: ModerationStatus) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/clips/${id}`, {
      method: 'PATCH',
      adminToken,
      body: JSON.stringify({ status })
    });
    await loadAll();
  }

  async function handleDeleteClip(id: string) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/clips/${id}`, { method: 'DELETE', adminToken });
    await loadAll();
  }

  const pendingClipsCount = clips.filter((c) => c.status === 'PENDING').length;
  const pendingPhotosCount = photos.filter((p) => p.status === 'PENDING').length;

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
              อนุมัติคลิป/รูปที่ชาวแชทส่งมา, อัปโหลดตรงจาก Admin, จัดการตู้กาชา และกระดานวาดรูป
            </p>
          </div>
        </div>

        {/* Top 4-Tab Switcher with Red Pending Badges */}
        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-pink-200 bg-white/90 p-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab('clips')}
            className={`relative inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'clips'
                ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                : 'text-meekor-ink/75 hover:bg-pink-50 hover:text-pink-700'
            }`}
          >
            <Clapperboard className="h-3.5 w-3.5" />
            <span>คลิป TikTok ({clips.length})</span>
            {pendingClipsCount > 0 && (
              <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white shadow">
                {pendingClipsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('gallery')}
            className={`relative inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'gallery'
                ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                : 'text-meekor-ink/75 hover:bg-pink-50 hover:text-pink-700'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>แกลเลอรีภาพ ({photos.length})</span>
            {pendingPhotosCount > 0 && (
              <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white shadow">
                {pendingPhotosCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('doodles')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'doodles'
                ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                : 'text-meekor-ink/75 hover:bg-pink-50 hover:text-pink-700'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>กระดานวาดรูป ({doodles.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('gacha')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'gacha'
                ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                : 'text-meekor-ink/75 hover:bg-pink-50 hover:text-pink-700'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>ตู้กาชาเซียมซี ({fortunes.length})</span>
          </button>
        </div>

        {/* 1. TikTok Clips of the Year */}
        {activeTab === 'clips' && (() => {
          const CLIPS_PER_PAGE = 15;
          const q = clipSearch.trim().toLowerCase();
          const filteredClips = clips.filter((c) => {
            const st = c.status ?? 'APPROVED';
            if (clipStatusFilter !== 'ALL' && st !== clipStatusFilter) return false;
            if (!q) return true;
            return (
              c.title.toLowerCase().includes(q) ||
              (c.uploadedBy ?? '').toLowerCase().includes(q) ||
              c.tiktokUrl.toLowerCase().includes(q)
            );
          });
          const totalPages = Math.max(1, Math.ceil(filteredClips.length / CLIPS_PER_PAGE));
          const safePage = Math.min(clipPage, totalPages);
          const visibleClips = filteredClips.slice(
            (safePage - 1) * CLIPS_PER_PAGE,
            safePage * CLIPS_PER_PAGE
          );

          return (
        <section className="glass-card neon-border rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-pink-700">
              <Clapperboard className="h-5 w-5 text-pink-500" /> คลิปแห่งปีจาก TikTok ({filteredClips.length}
              {filteredClips.length !== clips.length ? ` / ${clips.length}` : ''})
            </h2>
            {pendingClipsCount > 0 && (
              <span className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                ⏳ รออนุมัติ {pendingClipsCount} คลิป
              </span>
            )}
          </div>

          <form onSubmit={handleAddClip} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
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
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="url"
                value={cUrl}
                onChange={(e) => setCUrl(e.target.value)}
                placeholder="วางลิงก์ TikTok (Admin เพิ่มตรงขึ้นหน้าเว็บทันที)"
                className="flex-1 rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                required
              />
              <button
                type="submit"
                disabled={addingClip}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-xs font-semibold text-white shadow-neon-pink disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {addingClip ? 'กำลังเพิ่ม...' : 'เพิ่มคลิปตรง (อนุมัติทันที)'}
              </button>
            </div>
          </form>

          {/* Search & Status Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-pink-100 pt-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['ALL', 'ทั้งหมด'],
                  ['PENDING', 'รออนุมัติ'],
                  ['APPROVED', 'แสดงอยู่'],
                  ['HIDDEN', 'ซ่อนอยู่']
                ] as const
              ).map(([st, lbl]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setClipStatusFilter(st);
                    setClipPage(1);
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    clipStatusFilter === st
                      ? 'border-pink-400 bg-pink-500 text-white'
                      : 'border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pink-400" />
              <input
                type="text"
                value={clipSearch}
                onChange={(e) => {
                  setClipSearch(e.target.value);
                  setClipPage(1);
                }}
                placeholder="ค้นหาชื่อคลิป / คนส่ง..."
                className="w-52 rounded-full border border-pink-200 bg-white py-1.5 pl-8 pr-7 text-xs text-meekor-ink placeholder:text-pink-300 focus:border-pink-400 focus:outline-none"
              />
              {clipSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setClipSearch('');
                    setClipPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-pink-400 hover:text-pink-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {visibleClips.length === 0 ? (
            <p className="py-6 text-center text-xs text-meekor-ink/55">ไม่พบคลิปในหมวดนี้</p>
          ) : (
            <div className="space-y-2">
              {visibleClips.map((c) => {
                const status = c.status ?? 'APPROVED';
                return (
                  <div
                    key={c.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                      status === 'PENDING'
                        ? 'border-amber-300 bg-amber-50/70'
                        : 'border-pink-100 bg-white'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={status} />
                        <span className="rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-black text-pink-700">
                          ❤️ {c.likesCount}
                        </span>
                        <span className="text-sm font-bold text-meekor-ink">{c.title}</span>
                      </div>
                      {c.uploadedBy && (
                        <p className="text-[11px] font-semibold text-pink-600">
                          ส่งโดย: {c.uploadedBy}
                        </p>
                      )}
                      <a
                        href={c.tiktokUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-1 truncate text-xs text-meekor-ink/60 hover:text-pink-600 hover:underline"
                      >
                        <span className="truncate">{c.tiktokUrl}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewClip(c)}
                        className="inline-flex items-center gap-1 rounded-lg border border-pink-200 bg-pink-50 px-2.5 py-1.5 text-xs font-bold text-pink-700 hover:bg-pink-100"
                      >
                        <Play className="h-3 w-3" /> พรีวิว
                      </button>
                      {status !== 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => handleSetClipStatus(c.id, 'APPROVED')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
                        >
                          <Check className="h-3.5 w-3.5" /> อนุมัติ
                        </button>
                      )}
                      {status === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => handleSetClipStatus(c.id, 'HIDDEN')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                        >
                          <EyeOff className="h-3.5 w-3.5" /> ซ่อน
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteClip(c.id)}
                        className="rounded-lg bg-rose-50 p-1.5 text-rose-500 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <PaginationBar
            totalItems={filteredClips.length}
            page={safePage}
            perPage={CLIPS_PER_PAGE}
            onChange={setClipPage}
          />
        </section>
          );
        })()}

        {/* 2. Memory & Meme Gallery Upload & Moderation */}
        {activeTab === 'gallery' && (() => {
          const PHOTOS_PER_PAGE = 12;
          const q = photoSearch.trim().toLowerCase();
          const filteredPhotos = photos.filter((p) => {
            const st = p.status ?? 'APPROVED';
            if (photoStatusFilter !== 'ALL' && st !== photoStatusFilter) return false;
            if (!q) return true;
            return (
              p.title.toLowerCase().includes(q) ||
              (p.uploadedBy ?? '').toLowerCase().includes(q)
            );
          });
          const totalPages = Math.max(1, Math.ceil(filteredPhotos.length / PHOTOS_PER_PAGE));
          const safePage = Math.min(photoPage, totalPages);
          const visiblePhotos = filteredPhotos.slice(
            (safePage - 1) * PHOTOS_PER_PAGE,
            safePage * PHOTOS_PER_PAGE
          );

          return (
        <section className="glass-card neon-border rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-pink-700">
              <Camera className="h-5 w-5 text-pink-500" /> แกลเลอรีโหวตภาพ & มีมแห่งปี ({filteredPhotos.length}
              {filteredPhotos.length !== photos.length ? ` / ${photos.length}` : ''})
            </h2>
            {pendingPhotosCount > 0 && (
              <span className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                ⏳ รออนุมัติ {pendingPhotosCount} รูป
              </span>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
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
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-xs font-semibold text-white shadow-neon-pink">
            <Upload className="h-4 w-4" />
            {uploadingPhoto ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปตรงจาก Admin (อนุมัติทันที)'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleUploadGalleryPhoto}
              disabled={uploadingPhoto}
              className="hidden"
            />
          </label>

          {/* Search & Status Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-pink-100 pt-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['ALL', 'ทั้งหมด'],
                  ['PENDING', 'รออนุมัติ'],
                  ['APPROVED', 'แสดงอยู่'],
                  ['HIDDEN', 'ซ่อนอยู่']
                ] as const
              ).map(([st, lbl]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setPhotoStatusFilter(st);
                    setPhotoPage(1);
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    photoStatusFilter === st
                      ? 'border-pink-400 bg-pink-500 text-white'
                      : 'border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pink-400" />
              <input
                type="text"
                value={photoSearch}
                onChange={(e) => {
                  setPhotoSearch(e.target.value);
                  setPhotoPage(1);
                }}
                placeholder="ค้นหาชื่อรูป / คนส่ง..."
                className="w-52 rounded-full border border-pink-200 bg-white py-1.5 pl-8 pr-7 text-xs text-meekor-ink placeholder:text-pink-300 focus:border-pink-400 focus:outline-none"
              />
              {photoSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoSearch('');
                    setPhotoPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-pink-400 hover:text-pink-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {visiblePhotos.length === 0 ? (
            <p className="py-6 text-center text-xs text-meekor-ink/55">ไม่พบรูปภาพในหมวดนี้</p>
          ) : (
          <div className="grid gap-3 sm:grid-cols-3 pt-1">
            {visiblePhotos.map((p) => {
              const status = p.status ?? 'APPROVED';
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-3 space-y-2 ${
                    status === 'PENDING'
                      ? 'border-amber-300 bg-amber-50/70'
                      : 'border-pink-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <StatusBadge status={status} />
                    <span className="text-[11px] font-bold text-pink-500">❤️ {p.likesCount}</span>
                  </div>
                  <img
                    src={resolveImg(p.imageUrl)}
                    alt={p.title}
                    className="aspect-video w-full rounded-xl object-cover bg-pink-50"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-meekor-ink">{p.title}</p>
                    {p.uploadedBy && (
                      <p className="truncate text-[11px] text-pink-500/80">
                        โดย: {p.uploadedBy}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    {status !== 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => handleSetPhotoStatus(p.id, 'APPROVED')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-600"
                      >
                        <Check className="h-3 w-3" /> อนุมัติ
                      </button>
                    )}
                    {status === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => handleSetPhotoStatus(p.id, 'HIDDEN')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                      >
                        <EyeOff className="h-3 w-3" /> ซ่อน
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeletePhoto(p.id)}
                      className="rounded-lg bg-rose-50 p-1.5 text-rose-500 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          )}

          <PaginationBar
            totalItems={filteredPhotos.length}
            page={safePage}
            perPage={PHOTOS_PER_PAGE}
            onChange={setPhotoPage}
          />
        </section>
          );
        })()}

        {/* 3. Lucky Gacha Fortunes */}
        {activeTab === 'gacha' && (() => {
          const FORTUNES_PER_PAGE = 15;
          const totalPages = Math.max(1, Math.ceil(fortunes.length / FORTUNES_PER_PAGE));
          const safePage = Math.min(fortunePage, totalPages);
          const visibleFortunes = fortunes.slice(
            (safePage - 1) * FORTUNES_PER_PAGE,
            safePage * FORTUNES_PER_PAGE
          );

          return (
        <section className="glass-card neon-border rounded-3xl p-6 space-y-4">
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
                className="inline-flex items-center gap-1 rounded-xl bg-pink-500 px-4 py-2.5 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" /> เพิ่ม
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {visibleFortunes.map((f) => (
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

          <PaginationBar
            totalItems={fortunes.length}
            page={safePage}
            perPage={FORTUNES_PER_PAGE}
            onChange={setFortunePage}
          />
        </section>
          );
        })()}

        {/* 4. Doodle Moderation */}
        {activeTab === 'doodles' && (() => {
          const DOODLES_PER_PAGE = 16;
          const q = doodleSearch.trim().toLowerCase();
          const filteredDoodles = q
            ? doodles.filter((d) => d.authorName.toLowerCase().includes(q))
            : doodles;
          const totalPages = Math.max(1, Math.ceil(filteredDoodles.length / DOODLES_PER_PAGE));
          const safePage = Math.min(doodlePage, totalPages);
          const visibleDoodles = filteredDoodles.slice(
            (safePage - 1) * DOODLES_PER_PAGE,
            safePage * DOODLES_PER_PAGE
          );

          return (
        <section className="glass-card neon-border rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-pink-700">
              <Palette className="h-5 w-5 text-pink-500" /> ภาพวาดบน Doodle Board ({filteredDoodles.length}
              {filteredDoodles.length !== doodles.length ? ` / ${doodles.length}` : ''})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pink-400" />
                <input
                  type="text"
                  value={doodleSearch}
                  onChange={(e) => {
                    setDoodleSearch(e.target.value);
                    setDoodlePage(1);
                  }}
                  placeholder="ค้นหาชื่อคนวาด..."
                  className="w-44 rounded-full border border-pink-200 bg-white py-1.5 pl-8 pr-7 text-xs text-meekor-ink placeholder:text-pink-300 focus:border-pink-400 focus:outline-none"
                />
                {doodleSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setDoodleSearch('');
                      setDoodlePage(1);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-pink-400 hover:text-pink-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {doodles.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearDoodles}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" /> ล้างภาพวาดทั้งหมด
                </button>
              )}
            </div>
          </div>

          {visibleDoodles.length === 0 ? (
            <p className="py-6 text-center text-xs text-meekor-ink/55">ไม่พบภาพวาด</p>
          ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {visibleDoodles.map((d) => (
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
          )}

          <PaginationBar
            totalItems={filteredDoodles.length}
            page={safePage}
            perPage={DOODLES_PER_PAGE}
            onChange={setDoodlePage}
          />
        </section>
          );
        })()}

        {/* Clip Preview Modal for Mod Inspection */}
        {previewClip && (
          <div
            onClick={() => setPreviewClip(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/50 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-3xl border-2 border-pink-300 bg-white p-5 shadow-neon-pink space-y-3"
            >
              <button
                type="button"
                onClick={() => setPreviewClip(null)}
                className="absolute right-4 top-4 rounded-full bg-pink-100 p-2 text-pink-600"
              >
                <X className="h-4 w-4" />
              </button>
              <h3 className="pr-8 text-sm font-extrabold text-pink-700">{previewClip.title}</h3>
              {previewClip.videoId ? (
                <iframe
                  src={`https://www.tiktok.com/embed/v2/${previewClip.videoId}`}
                  title={previewClip.title}
                  allow="encrypted-media; picture-in-picture"
                  allowFullScreen
                  className="h-[460px] w-full rounded-2xl border border-pink-200 bg-white"
                />
              ) : (
                <div className="rounded-2xl border border-pink-200 bg-pink-50 p-6 text-center text-xs text-meekor-ink/70">
                  ไม่สามารถฝังพรีวิวได้ กรุณาเปิดลิงก์โดยตรง:{' '}
                  <a
                    href={previewClip.tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-pink-600 underline"
                  >
                    เปิด TikTok ↗
                  </a>
                </div>
              )}
              <div className="flex justify-end gap-2">
                {(previewClip.status ?? 'APPROVED') !== 'APPROVED' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleSetClipStatus(previewClip.id, 'APPROVED');
                      setPreviewClip(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-white"
                  >
                    <Check className="h-3.5 w-3.5" /> อนุมัติขึ้นหน้าเว็บ
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
