'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Heart,
  Upload,
  Music,
  RotateCcw,
  CalendarHeart,
  MessageCircleHeart,
  Search,
  X
} from 'lucide-react';
import type { CoupleWish, RecapItem } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';

function resolveMediaUrl(url: string) {
  if (!url) return '/images/relationship/couple-illustration.jpg';
  if (url.startsWith('/api/')) return `${API_URL}${url}`;
  return url;
}

export default function AdminRelationshipPage() {
  const { adminToken, adminRole, settings, refreshSettings } = useApp();
  const [timeline, setTimeline] = useState<RecapItem[]>([]);
  const [wishes, setWishes] = useState<CoupleWish[]>([]);
  const [shipHeartCount, setShipHeartCount] = useState(0);
  const [activeTab, setActiveTab] = useState<'profile' | 'timeline' | 'wishes'>('profile');
  const [wishSearch, setWishSearch] = useState('');
  const [wishPage, setWishPage] = useState(1);
  const WISHES_PER_PAGE = 20;

  // Couple settings state
  const [girlName, setGirlName] = useState(settings.coupleGirlName);
  const [girlNick, setGirlNick] = useState(settings.coupleGirlNickname);
  const [boyName, setBoyName] = useState(settings.coupleBoyName);
  const [boyNick, setBoyNick] = useState(settings.coupleBoyNickname);
  const [firstMetDate, setFirstMetDate] = useState(settings.firstMetDate || '2026-08-12');
  const [talkingDate, setTalkingDate] = useState(settings.talkingStartDate);
  const [datingDate, setDatingDate] = useState(settings.datingStartDate);
  const [quote, setQuote] = useState(settings.coupleQuote);
  const [coupleImageUrl, setCoupleImageUrl] = useState(
    settings.coupleImageUrl || '/images/relationship/couple-illustration.jpg'
  );
  const [songYoutubeUrl, setSongYoutubeUrl] = useState(settings.coupleSongYoutubeUrl || '');
  const [songTitle, setSongTitle] = useState(settings.coupleSongTitle || 'Our Special Song 🎵');
  const [songAutoplay, setSongAutoplay] = useState(settings.coupleSongAutoplay ?? true);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [savingCouple, setSavingCouple] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  // New Timeline item
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [statValue, setStatValue] = useState('');

  useEffect(() => {
    setGirlName(settings.coupleGirlName);
    setGirlNick(settings.coupleGirlNickname);
    setBoyName(settings.coupleBoyName);
    setBoyNick(settings.coupleBoyNickname);
    setFirstMetDate(settings.firstMetDate || '2026-08-12');
    setTalkingDate(settings.talkingStartDate);
    setDatingDate(settings.datingStartDate);
    setQuote(settings.coupleQuote);
    setCoupleImageUrl(settings.coupleImageUrl || '/images/relationship/couple-illustration.jpg');
    setSongYoutubeUrl(settings.coupleSongYoutubeUrl || '');
    setSongTitle(settings.coupleSongTitle || 'Our Special Song 🎵');
    setSongAutoplay(settings.coupleSongAutoplay ?? true);
  }, [settings]);

  async function loadTimeline() {
    const [data, extras] = await Promise.all([
      apiFetch<{ wrapped: RecapItem[]; timeline: RecapItem[] }>('/api/recap'),
      apiFetch<{ shipHeartCount: number; wishes: CoupleWish[] }>('/api/relationship/extras')
    ]);
    setTimeline(data.timeline);
    setShipHeartCount(extras.shipHeartCount ?? 0);
    setWishes(extras.wishes ?? []);
  }

  async function handleDeleteWish(id: string) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/relationship/wishes/${id}`, { method: 'DELETE', adminToken });
    setWishes((prev) => prev.filter((w) => w.id !== id));
  }

  useEffect(() => {
    loadTimeline().catch(() => {});
  }, []);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !adminToken) return;
    setUploadError('');

    if (file.size > 8 * 1024 * 1024) {
      setUploadError('ไฟล์ใหญ่เกิน 8 MB กรุณาเลือกรูปที่เล็กลง');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
        reader.readAsDataURL(file);
      });

      const res = await apiFetch<{ ok: boolean; url: string }>('/api/admin/upload/image', {
        method: 'POST',
        adminToken,
        body: JSON.stringify({ dataUrl })
      });

      setCoupleImageUrl(res.url);
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        adminToken,
        body: JSON.stringify({ coupleImageUrl: res.url })
      });
      await refreshSettings();
      setSavedMsg('อัปโหลดและเปลี่ยนรูปคู่รักเรียบร้อยแล้ว! 💖');
    } catch (err) {
      setUploadError((err as Error).message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleResetImage() {
    if (!adminToken) return;
    const def = '/images/relationship/couple-illustration.jpg';
    setCoupleImageUrl(def);
    await apiFetch('/api/admin/settings', {
      method: 'PATCH',
      adminToken,
      body: JSON.stringify({ coupleImageUrl: def })
    });
    await refreshSettings();
    setSavedMsg('กลับไปใช้รูปตัวละครเริ่มต้นแล้ว');
  }

  async function handleSaveCouple(e: React.FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setSavingCouple(true);
    setSavedMsg('');
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        adminToken,
        body: JSON.stringify({
          coupleGirlName: girlName,
          coupleGirlNickname: girlNick,
          coupleBoyName: boyName,
          coupleBoyNickname: boyNick,
          firstMetDate,
          talkingStartDate: talkingDate,
          datingStartDate: datingDate,
          coupleQuote: quote,
          coupleImageUrl,
          coupleSongYoutubeUrl: songYoutubeUrl.trim(),
          coupleSongTitle: songTitle.trim() || 'Our Special Song 🎵',
          coupleSongAutoplay: songAutoplay
        })
      });
      await refreshSettings();
      setSavedMsg('บันทึกข้อมูล Relationship & เพลงประกอบเรียบร้อยแล้ว! 💕');
    } finally {
      setSavingCouple(false);
    }
  }

  async function handleAddTimeline(e: React.FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    await apiFetch('/api/admin/recap', {
      method: 'POST',
      adminToken,
      body: JSON.stringify({
        section: 'TIMELINE',
        title,
        subtitle,
        statValue,
        orderIndex: timeline.length
      })
    });
    setTitle('');
    setSubtitle('');
    setStatValue('');
    await loadTimeline();
  }

  async function handleDelete(id: string) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/recap/${id}`, { method: 'DELETE', adminToken });
    await loadTimeline();
  }

  if (!adminToken || adminRole !== 'superadmin') {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="mx-auto max-w-md px-4 pt-16 text-center">
          <div className="glass-card neon-border rounded-3xl p-8 space-y-4">
            <p className="text-4xl">🔒</p>
            <h1 className="text-xl font-extrabold text-pink-700">
              {adminToken ? 'สิทธิ์ไม่เพียงพอ (Super Admin เท่านั้น)' : 'กรุณาล็อกอิน Super Admin'}
            </h1>
            <p className="text-xs text-meekor-ink/70">
              หน้าตั้งค่า Relationship สามารถเข้าถึงและแก้ไขได้เฉพาะรหัส Super Admin เท่านั้น
            </p>
            <Link
              href="/admin"
              className="inline-block rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-sm font-bold text-white"
            >
              กลับไปหน้า Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 pt-6 space-y-8">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="rounded-xl border border-pink-200 bg-white p-2 text-pink-600 hover:bg-pink-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-pink-700">
              💕 Relationship & Memory Timeline CMS
            </h1>
            <p className="text-xs text-meekor-ink/60">
              ตั้งค่าชื่อคู่รัก วันที่สำคัญ อัปโหลดรูปภาพ ลิงก์เพลง YouTube และไทม์ไลน์ความทรงจำ
            </p>
          </div>
        </div>

        {/* Top Tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-pink-200 bg-white/90 p-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === 'profile'
                  ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                  : 'text-meekor-ink/70 hover:bg-pink-50 hover:text-pink-700'
              }`}
            >
              <Heart className="h-3.5 w-3.5" /> ข้อมูลคู่รัก & เพลง
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('timeline')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === 'timeline'
                  ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                  : 'text-meekor-ink/70 hover:bg-pink-50 hover:text-pink-700'
              }`}
            >
              <CalendarHeart className="h-3.5 w-3.5" /> Memory Timeline ({timeline.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('wishes')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === 'wishes'
                  ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                  : 'text-meekor-ink/70 hover:bg-pink-50 hover:text-pink-700'
              }`}
            >
              <MessageCircleHeart className="h-3.5 w-3.5" /> คำอวยพรให้คู่นี้ ({wishes.length})
            </button>
          </div>

          <span className="rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1.5 text-xs font-bold text-pink-700">
            🐻❤️🐥 หัวใจสะสม: {shipHeartCount.toLocaleString()} ดวง
          </span>
        </div>

        {activeTab === 'profile' && (
        <>
        {/* Couple Image Upload Card */}
        <section className="glass-card neon-border rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-pink-700">
              <Upload className="h-4 w-4" /> รูปภาพคู่รัก (อัปโหลดรูปเองได้)
            </h2>
            <button
              type="button"
              onClick={handleResetImage}
              className="inline-flex items-center gap-1 rounded-xl border border-pink-200 bg-white px-3 py-1.5 text-xs font-semibold text-pink-600 hover:bg-pink-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> ใช้รูปการ์ตูนเริ่มต้น
            </button>
          </div>

          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <img
              src={resolveMediaUrl(coupleImageUrl)}
              alt="Couple Preview"
              className="h-36 w-64 rounded-2xl border-2 border-pink-200 object-cover shadow-sm"
            />
            <div className="space-y-2.5">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-xs font-bold text-white shadow-neon-pink transition hover:brightness-105">
                <Upload className="h-4 w-4" />
                {uploading ? 'กำลังอัปโหลด...' : 'เลือกไฟล์รูปภาพ (JPG / PNG / WebP)'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
              <p className="text-xs text-meekor-ink/60">
                แนะนำรูปแนวนอน (16:9) ขนาดไม่เกิน 8 MB — อัปโหลดแล้วแสดงผลทันทีบนหน้า `/relationship`
              </p>
              {uploadError && <p className="text-xs font-semibold text-rose-500">{uploadError}</p>}
            </div>
          </div>
        </section>

        {/* Couple Profile, Dates & YouTube Music Form */}
        <form onSubmit={handleSaveCouple} className="glass-card neon-border rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-pink-700">
              <Heart className="h-4 w-4 fill-pink-500 text-pink-500" /> ข้อมูลคู่รัก, วันที่สำคัญ & เพลงประกอบ
            </h2>
            {savedMsg && <span className="text-xs font-bold text-emerald-600">{savedMsg}</span>}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-pink-600">ชื่อฝ่ายหญิง</label>
              <input
                type="text"
                value={girlName}
                onChange={(e) => setGirlName(e.target.value)}
                className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-pink-600">ชื่อเล่น / ฉายาฝ่ายหญิง</label>
              <input
                type="text"
                value={girlNick}
                onChange={(e) => setGirlNick(e.target.value)}
                className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-pink-600">ชื่อฝ่ายชาย</label>
              <input
                type="text"
                value={boyName}
                onChange={(e) => setBoyName(e.target.value)}
                className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-pink-600">ชื่อเล่น / ฉายาฝ่ายชาย</label>
              <input
                type="text"
                value={boyNick}
                onChange={(e) => setBoyNick(e.target.value)}
                className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                required
              />
            </div>
            <div className="sm:col-span-2 grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-sky-600">
                  วันที่พบกันครั้งแรก
                </label>
                <input
                  type="date"
                  value={firstMetDate}
                  onChange={(e) => setFirstMetDate(e.target.value)}
                  className="w-full rounded-xl border border-sky-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-purple-600">
                  วันที่เริ่มเป็นคนคุย
                </label>
                <input
                  type="date"
                  value={talkingDate}
                  onChange={(e) => setTalkingDate(e.target.value)}
                  className="w-full rounded-xl border border-purple-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-pink-600">
                  วันที่เป็นแฟนกัน (Anniversary)
                </label>
                <input
                  type="date"
                  value={datingDate}
                  onChange={(e) => setDatingDate(e.target.value)}
                  className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                  required
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-pink-600">ข้อความหวานๆ ประจำหน้า</label>
            <input
              type="text"
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
            />
          </div>

          {/* YouTube Song Settings */}
          <div className="rounded-2xl border border-pink-200 bg-pink-50/70 p-4 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-pink-700">
              <Music className="h-4 w-4" /> เพลงประกอบหน้า Relationship (YouTube)
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-pink-600">
                  ลิงก์เพลง YouTube (เว้นว่างถ้าไม่ใช้)
                </label>
                <input
                  type="text"
                  value={songYoutubeUrl}
                  onChange={(e) => setSongYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... หรือ https://youtu.be/..."
                  className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-pink-600">
                  ชื่อเพลงที่แสดงบนกล่องเครื่องเล่น
                </label>
                <input
                  type="text"
                  value={songTitle}
                  onChange={(e) => setSongTitle(e.target.value)}
                  placeholder="เช่น เพลงของเราสองคน 🎵"
                  className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                />
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-meekor-ink">
              <input
                type="checkbox"
                checked={songAutoplay}
                onChange={(e) => setSongAutoplay(e.target.checked)}
                className="h-4 w-4 accent-pink-500"
              />
              เล่นเพลงอัตโนมัติเมื่อเปิดหน้า Relationship (วนลูป)
            </label>
          </div>

          <button
            type="submit"
            disabled={savingCouple}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-xs font-bold text-white shadow-neon-pink disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {savingCouple ? 'กำลังบันทึก...' : 'บันทึกข้อมูล Relationship'}
          </button>
        </form>
        </>
        )}

        {activeTab === 'timeline' && (
        <>
        {/* Add Timeline Milestone */}
        <form onSubmit={handleAddTimeline} className="glass-card rounded-3xl p-6 space-y-3">
          <h2 className="text-base font-bold text-pink-700">เพิ่มเหตุการณ์ใน Memory Timeline</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={statValue}
              onChange={(e) => setStatValue(e.target.value)}
              placeholder="วันที่ / ช่วงเวลา เช่น 15 มิ.ย."
              className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
              required
            />
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ชื่อเหตุการณ์..."
              className="sm:col-span-2 rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
              required
            />
          </div>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="รายละเอียดความทรงจำ..."
            className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-pink-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-pink-600"
          >
            <Plus className="h-4 w-4" /> เพิ่มเหตุการณ์
          </button>
        </form>

        {/* Existing Timeline List */}
        <section className="space-y-2.5">
          <h2 className="text-base font-bold text-pink-700">Memory Timeline ({timeline.length})</h2>
          {timeline.map((item) => (
            <div key={item.id} className="glass-card flex items-center justify-between rounded-2xl p-4">
              <div>
                <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-bold text-pink-700">
                  {item.statValue}
                </span>
                <p className="mt-1 text-sm font-bold text-meekor-ink">{item.title}</p>
                <p className="text-xs text-meekor-ink/60">{item.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                className="rounded-lg bg-rose-100 p-2 text-rose-600 hover:bg-rose-200"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </section>
        </>
        )}

        {/* Couple Wishes Moderation Tab (with Search + Pagination) */}
        {activeTab === 'wishes' && (() => {
          const q = wishSearch.trim().toLowerCase();
          const filtered = q
            ? wishes.filter(
                (w) =>
                  w.authorName.toLowerCase().includes(q) || w.content.toLowerCase().includes(q)
              )
            : wishes;
          const totalPages = Math.max(1, Math.ceil(filtered.length / WISHES_PER_PAGE));
          const safePage = Math.min(wishPage, totalPages);
          const start = (safePage - 1) * WISHES_PER_PAGE;
          const visible = filtered.slice(start, start + WISHES_PER_PAGE);

          return (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-pink-700">
                  💌 คำอวยพรให้คู่นี้ ({filtered.length.toLocaleString()}
                  {filtered.length !== wishes.length ? ` / ${wishes.length.toLocaleString()}` : ''})
                </h2>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pink-400" />
                  <input
                    type="text"
                    value={wishSearch}
                    onChange={(e) => {
                      setWishSearch(e.target.value);
                      setWishPage(1);
                    }}
                    placeholder="ค้นหาชื่อ หรือคำอวยพร..."
                    className="w-56 rounded-full border border-pink-200 bg-white py-1.5 pl-8 pr-7 text-xs text-meekor-ink placeholder:text-pink-300 focus:border-pink-400 focus:outline-none"
                  />
                  {wishSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setWishSearch('');
                        setWishPage(1);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-pink-400 hover:text-pink-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {visible.length === 0 ? (
                <p className="glass-card rounded-2xl p-6 text-center text-xs text-meekor-ink/60">
                  {wishSearch
                    ? `ไม่พบคำอวยพรที่ตรงกับ "${wishSearch}"`
                    : 'ยังไม่มีคำอวยพรเฉพาะหน้า Relationship'}
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    {visible.map((w) => (
                      <div
                        key={w.id}
                        className="glass-card flex items-start justify-between gap-3 rounded-2xl p-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-bold text-pink-600">🐾 {w.authorName}</span>
                            <span className="text-[11px] text-meekor-ink/45">
                              {new Date(w.createdAt).toLocaleString('th-TH')}
                            </span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-meekor-ink">
                            “{w.content}”
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteWish(w.id)}
                          className="shrink-0 rounded-lg bg-rose-100 p-2 text-rose-600 hover:bg-rose-200"
                          title="ลบคำอวยพรนี้"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      <span className="text-xs text-meekor-ink/60">
                        แสดง {(start + 1).toLocaleString()}–
                        {Math.min(filtered.length, start + WISHES_PER_PAGE).toLocaleString()} จาก{' '}
                        {filtered.length.toLocaleString()} (หน้า {safePage} / {totalPages})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setWishPage(safePage - 1)}
                          className="rounded-full border border-pink-200 bg-white px-3.5 py-1.5 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                        >
                          ← ก่อนหน้า
                        </button>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => setWishPage(safePage + 1)}
                          className="rounded-full border border-pink-200 bg-white px-3.5 py-1.5 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                        >
                          ถัดไป →
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          );
        })()}
      </main>
    </div>
  );
}
