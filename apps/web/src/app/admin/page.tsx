'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Shield,
  Gamepad2,
  MessageSquareWarning,
  Sparkles,
  LogOut,
  Users,
  Save,
  Tv,
  Plus,
  Trash2,
  Copy,
  Check,
  History,
  BookOpen,
  Radio,
  Mic,
  Clapperboard,
  Heart,
  ChevronRight
} from 'lucide-react';
import type { SiteSettings } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { AdminGuideModal } from '@/components/AdminGuideModal';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { BRAND } from '@/lib/brand';

export default function AdminOverviewPage() {
  const {
    adminToken,
    adminRole,
    settings,
    onlineUsers,
    socket,
    loginAdmin,
    logoutAdmin,
    refreshSettings
  } = useApp();
  const isSuperAdmin = adminRole === 'superadmin';
  const isMod = adminRole === 'mod';
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState('');
  const [cleanupMsg, setCleanupMsg] = useState('');
  const [showDangerZone, setShowDangerZone] = useState(false);
  const [dangerConfirmText, setDangerConfirmText] = useState('');
  const [adminGuideOpen, setAdminGuideOpen] = useState(false);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [pendingCounts, setPendingCounts] = useState({
    wallPending: 0,
    clipsPending: 0,
    galleryPending: 0,
    funPending: 0
  });

  const loadPendingCounts = useCallback(async () => {
    if (!adminToken) return;
    try {
      const counts = await apiFetch<{
        wallPending: number;
        clipsPending: number;
        galleryPending: number;
        funPending: number;
      }>('/api/admin/pending-counts', { adminToken });
      setPendingCounts(counts);
    } catch {
      // ignore
    }
  }, [adminToken]);

  useEffect(() => {
    loadPendingCounts();
  }, [loadPendingCounts]);

  useEffect(() => {
    if (!socket || !adminToken) return;
    socket.emit('admin:subscribe', { token: adminToken });
    const refresh = () => {
      loadPendingCounts();
    };
    socket.on('wall:pending', refresh);
    socket.on('wall:updated', refresh);
    socket.on('clips:pending', refresh);
    socket.on('clips:updated', refresh);
    socket.on('gallery:pending', refresh);
    socket.on('gallery:updated', refresh);
    return () => {
      socket.off('wall:pending', refresh);
      socket.off('wall:updated', refresh);
      socket.off('clips:pending', refresh);
      socket.off('clips:updated', refresh);
      socket.off('gallery:pending', refresh);
      socket.off('gallery:updated', refresh);
    };
  }, [socket, adminToken, loadPendingCounts]);

  async function copyObsUrl(stagePath: string) {
    const fullUrl = `${window.location.origin}${stagePath}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedPath(stagePath);
      setTimeout(() => setCopiedPath((c) => (c === stagePath ? null : c)), 2000);
    } catch {
      // ignore clipboard errors
    }
  }
  const [draftTitle, setDraftTitle] = useState(settings.eventTitle);
  const [draftDescription, setDraftDescription] = useState(settings.eventDescription);
  const [draftNotes, setDraftNotes] = useState<string[]>(
    settings.streamerThankYouNotes?.length
      ? settings.streamerThankYouNotes
      : [settings.streamerThankYouNote]
  );
  const [newNoteInput, setNewNoteInput] = useState('');

  useEffect(() => {
    setDraftTitle(settings.eventTitle);
    setDraftDescription(settings.eventDescription);
    setDraftNotes(
      settings.streamerThankYouNotes?.length
        ? settings.streamerThankYouNotes
        : [settings.streamerThankYouNote]
    );
  }, [
    settings.eventTitle,
    settings.eventDescription,
    settings.streamerThankYouNote,
    settings.streamerThankYouNotes
  ]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await loginAdmin(passcode);
      setPasscode('');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function updateSetting(patch: Partial<SiteSettings>) {
    if (!adminToken) return;
    setSaving(true);
    setSavedToast('');
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        adminToken,
        body: JSON.stringify(patch)
      });
      await refreshSettings();
      setSavedToast('บันทึกการตั้งค่าแล้ว!');
    } finally {
      setSaving(false);
    }
  }

  async function runSuperCleanup(
    endpoint: '/api/admin/reset/guests' | '/api/admin/reset/bots' | '/api/admin/reset/activity',
    confirmText: string
  ) {
    if (!adminToken || !isSuperAdmin || !confirm(confirmText)) return;
    setCleanupMsg('');
    try {
      const res = await apiFetch<Record<string, unknown>>(endpoint, {
        method: 'DELETE',
        adminToken
      });
      if (endpoint === '/api/admin/reset/bots') {
        setCleanupMsg(`ล้างบอท Load Test ออกแล้ว ${res.removedBots ?? 0} ตัว ✅`);
      } else if (endpoint === '/api/admin/reset/guests') {
        setCleanupMsg(`ล้างรายชื่อ Guest และคะแนน Quiz ทดสอบออกแล้ว ${res.removedGuests ?? 0} รายชื่อ ✅`);
      } else {
        setCleanupMsg(
          `เคลียร์ก่อนเปิดไลฟ์เรียบร้อย! (Guest ${res.removedGuests ?? 0}, Wall ${res.removedWall ?? 0}, วาดรูป ${res.removedDoodles ?? 0}, คำตอบ Q&A ${res.removedQAResponses ?? 0}, รีเซ็ตยอดหัวใจภาพ ${res.resetGalleryLikes ?? 0} รูป & คลิป ${res.resetClipLikes ?? 0} คลิป) ✅`
        );
      }
      setDangerConfirmText('');
      setShowDangerZone(false);
    } catch (err) {
      setCleanupMsg((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 pt-8 space-y-6">
        {!adminToken ? (
          <form
            onSubmit={handleLogin}
            className="glass-card neon-border mx-auto max-w-md rounded-3xl p-8 text-center space-y-4"
          >
            <Shield className="mx-auto h-12 w-12 text-meekor-pink" />
            <h1 className="text-2xl font-bold text-meekor-ink">Admin Login</h1>
            <p className="text-xs text-meekor-ink/65">
              กรอกรหัสผ่านสำหรับสตรีมเมอร์ / ทีมงานเพื่อเข้าสู่ระบบหลังบ้าน
            </p>
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Admin Passcode..."
              className="w-full rounded-xl border border-meekor-pink/40 bg-meekor-bg px-4 py-3 text-center text-meekor-ink focus:border-meekor-pink focus:outline-none"
              required
            />
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-meekor-pink to-meekor-purple py-3 text-sm font-bold text-white shadow-neon-pink"
            >
              เข้าสู่ระบบหลังบ้าน
            </button>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-meekor-ink neon-text-pink">
                  🛠️ {BRAND.name} Admin Control Center
                </h1>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      isSuperAdmin
                        ? 'bg-amber-100 text-amber-800 border border-amber-300'
                        : isMod
                          ? 'bg-sky-100 text-sky-800 border border-sky-300'
                          : 'bg-pink-100 text-pink-700 border border-pink-200'
                    }`}
                  >
                    {isSuperAdmin ? '👑 Super Admin' : isMod ? '👮 Moderator (ผู้ดูแล)' : '🛡️ Admin'}
                  </span>
                  <p className="text-xs text-meekor-ink/65">
                    {isMod
                      ? 'ช่วยดูแล Live Quiz, คิวตรวจสอบ Wall/เทปเสียง/Q&A และคลิป/รูป/ภาพวาด'
                      : 'ควบคุมทุกฟีเจอร์แบบ Real-time สำหรับสตรีมเมอร์และ Mod'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {!isMod && (
                  <a
                    href={`${BRAND.partnerUrl}/admin`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 shadow-sm transition hover:bg-amber-100"
                  >
                    <span>{BRAND.partnerEmoji}</span>
                    <span>สลับไป Admin {BRAND.partnerName}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setAdminGuideOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-purple-300 bg-gradient-to-r from-purple-50 to-pink-50 px-3.5 py-2 text-xs font-bold text-purple-700 shadow-sm transition hover:border-purple-400 hover:brightness-95"
                >
                  <BookOpen className="h-3.5 w-3.5" /> คู่มือคุมงาน & OBS
                </button>
                <div className="flex items-center gap-2 rounded-xl border border-meekor-kick/50 bg-meekor-kick/10 px-4 py-2 text-xs font-bold text-meekor-kick">
                  <Users className="h-4 w-4" /> ออนไลน์สด: {onlineUsers.toLocaleString()} คน
                </div>
                <button
                  type="button"
                  onClick={logoutAdmin}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-pink-50/80 px-3.5 py-2 text-xs font-semibold text-meekor-ink/75 hover:bg-rose-500/20 hover:text-rose-600"
                >
                  <LogOut className="h-3.5 w-3.5" /> ออกจากระบบ
                </button>
              </div>
            </div>

            {/* Admin Navigation Sections (Cleanly Categorized!) */}
            <div className="space-y-6">
              {/* Group 1: Live Activities & Moderation */}
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-pink-700/80">
                    🎮 คุมกิจกรรมสด & ศูนย์คัดกรอง
                  </h2>
                  <span className="text-[11px] text-meekor-ink/50">ใช้งานหลักระหว่างไลฟ์</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Link
                    href="/admin/quiz"
                    className="group glass-card neon-border flex flex-col justify-between rounded-2xl p-5 transition hover:-translate-y-0.5 hover:shadow-neon-pink"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-rose-400 text-white shadow-sm">
                          <Gamepad2 className="h-5 w-5" />
                        </span>
                        <ChevronRight className="h-4 w-4 text-pink-300 transition group-hover:translate-x-0.5 group-hover:text-pink-500" />
                      </div>
                      <h3 className="mt-3.5 text-base font-extrabold text-meekor-ink">
                        Quiz Manager & Live
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-meekor-ink/65">
                        สร้างคำถาม (4 ตัวเลือก / Yes-No / ปลายเปิด) เปิด Lobby และคุมเกมสด
                      </p>
                    </div>
                  </Link>

                  <Link
                    href="/admin/moderation?tab=wall"
                    className="group relative glass-card flex flex-col justify-between rounded-2xl border border-purple-200/80 p-5 transition hover:-translate-y-0.5 hover:border-purple-400 hover:shadow-md"
                  >
                    {pendingCounts.wallPending > 0 && (
                      <span
                        title={`มีข้อความ Wall รออนุมัติ ${pendingCounts.wallPending} รายการ`}
                        className="absolute -right-2 -top-2 flex h-7 min-w-[28px] items-center justify-center rounded-full bg-rose-500 px-2 text-xs font-black text-white shadow-md ring-2 ring-white animate-pulse"
                      >
                        {pendingCounts.wallPending > 99 ? '99+' : pendingCounts.wallPending}
                      </span>
                    )}
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-500 text-white shadow-sm">
                          <MessageSquareWarning className="h-5 w-5" />
                        </span>
                        <ChevronRight className="h-4 w-4 text-purple-300 transition group-hover:translate-x-0.5 group-hover:text-purple-500" />
                      </div>
                      <h3 className="mt-3.5 text-base font-extrabold text-meekor-ink">
                        Message Wall & Q&A
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-meekor-ink/65">
                        อนุมัติ/ปักหมุด/ซ่อนข้อความ Wall, สลับโหมด Auto/Manual, สร้างโหวต Q&A
                      </p>
                    </div>
                  </Link>

                  <Link
                    href="/admin/moderation?tab=voice"
                    className="group glass-card flex flex-col justify-between rounded-2xl border border-fuchsia-200/80 p-5 transition hover:-translate-y-0.5 hover:border-fuchsia-400 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 to-pink-500 text-white shadow-sm">
                          <Mic className="h-5 w-5" />
                        </span>
                        <ChevronRight className="h-4 w-4 text-fuchsia-300 transition group-hover:translate-x-0.5 group-hover:text-fuchsia-500" />
                      </div>
                      <h3 className="mt-3.5 text-base font-extrabold text-meekor-ink">
                        ตู้เทปคาสเซ็ตต์เสียง
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-meekor-ink/65">
                        คัดกรองม้วนเทปเสียง ปักหมุด ซ่อน/ลบ และสลับโหมดอนุมัติ Auto/Manual
                      </p>
                    </div>
                  </Link>
                </div>
              </section>

              {/* Group 2: Media & Content */}
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-pink-700/80">
                    🎨 จัดการสื่อ คลิป & ความทรงจำ
                  </h2>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Link
                    href="/admin/fun"
                    className="group relative glass-card flex flex-col justify-between rounded-2xl border border-pink-200/90 p-5 transition hover:-translate-y-0.5 hover:border-pink-400 hover:shadow-md"
                  >
                    {pendingCounts.funPending > 0 && (
                      <span
                        title={`มีคลิป/รูปรออนุมัติ ${pendingCounts.funPending} รายการ`}
                        className="absolute -right-2 -top-2 flex h-7 min-w-[28px] items-center justify-center rounded-full bg-rose-500 px-2 text-xs font-black text-white shadow-md ring-2 ring-white animate-pulse"
                      >
                        {pendingCounts.funPending > 99 ? '99+' : pendingCounts.funPending}
                      </span>
                    )}
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-amber-400 text-white shadow-sm">
                          <Clapperboard className="h-5 w-5" />
                        </span>
                        <ChevronRight className="h-4 w-4 text-pink-300 transition group-hover:translate-x-0.5 group-hover:text-pink-500" />
                      </div>
                      <h3 className="mt-3.5 text-base font-extrabold text-meekor-ink">
                        คลิป TikTok / ภาพ / วาดรูป
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-meekor-ink/65">
                        อนุมัติคลิปและรูปภาพ สลับโหมดขึ้นทันที (Auto) หรือรออนุมัติ (Manual) + กระดานวาดรูป
                      </p>
                    </div>
                  </Link>

                  {isSuperAdmin && (
                    <Link
                      href="/admin/relationship"
                      className="group glass-card flex flex-col justify-between rounded-2xl border border-amber-200/90 p-5 transition hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-pink-500 text-white shadow-sm">
                            <Heart className="h-5 w-5" />
                          </span>
                          <ChevronRight className="h-4 w-4 text-amber-300 transition group-hover:translate-x-0.5 group-hover:text-amber-500" />
                        </div>
                        <h3 className="mt-3.5 text-base font-extrabold text-meekor-ink">
                          Relationship & Timeline
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-meekor-ink/65">
                          ตั้งค่าวันเป็นคนคุย วันเป็นแฟนกัน อัปโหลดรูป และเพลง YouTube
                        </p>
                      </div>
                    </Link>
                  )}
                </div>
              </section>

              {/* Group 3: Analytics & Audit (Admin / Super Admin) */}
              {!isMod && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-pink-700/80">
                      📊 รายงาน สถิติ & ระบบตรวจสอบ
                    </h2>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Link
                      href="/admin/history"
                      className="group glass-card flex flex-col justify-between rounded-2xl border border-sky-200/90 p-5 transition hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-500 text-white shadow-sm">
                            <History className="h-5 w-5" />
                          </span>
                          <ChevronRight className="h-4 w-4 text-sky-300 transition group-hover:translate-x-0.5 group-hover:text-sky-500" />
                        </div>
                        <h3 className="mt-3.5 text-base font-extrabold text-meekor-ink">
                          ประวัติ & สถิติกิจกรรม
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-meekor-ink/65">
                          ดูผล Quiz ย้อนหลังแยกทุกรอบ รายชื่อผู้เล่น และบันทึกกิจกรรม + Export CSV
                        </p>
                      </div>
                    </Link>

                    {isSuperAdmin && (
                      <Link
                        href="/admin/radar"
                        className="group glass-card flex flex-col justify-between rounded-2xl border border-rose-200/90 bg-gradient-to-br from-white via-rose-50/40 to-purple-50/40 p-5 transition hover:-translate-y-0.5 hover:border-rose-400 hover:shadow-md"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-purple-600 text-white shadow-sm">
                              <Radio className="h-5 w-5" />
                            </span>
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              Super Admin
                            </span>
                          </div>
                          <h3 className="mt-3.5 text-base font-extrabold text-meekor-ink">
                            Live Radar & Audit Log
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-meekor-ink/65">
                            ดูสดๆ ใครเปิดหน้าไหนอยู่ + ประวัติการอ่านคำอวยพร / Stage / คลิป
                          </p>
                        </div>
                      </Link>
                    )}
                  </div>
                </section>
              )}
            </div>

            {/* OBS Stage Quick Links + 1-Click Copy */}
            <section className="glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-meekor-ink">📺 หน้าจอ OBS Stage (16:9)</h2>
                <p className="text-xs text-meekor-ink/60">
                  กดเปิดแท็บใหม่ หรือกดปุ่ม 📋 เพื่อคัดลอกลิงก์ไปวางใน OBS Browser Source ได้ทันที
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['/stage/quiz', 'OBS: Quiz Stage', 'border-meekor-pink/40 bg-meekor-pink/15 text-meekor-pastel hover:bg-meekor-pink/25'],
                    ['/stage/wall', 'OBS: Message Wall', 'border-meekor-purple/40 bg-meekor-purple/15 text-meekor-pastel hover:bg-meekor-purple/25'],
                    ['/stage/qa', 'OBS: Q&A & Polls', 'border-sky-400/40 bg-sky-400/15 text-sky-700 hover:bg-sky-400/25'],
                    ['/stage/doodle', 'OBS: กระดานวาดรูป', 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'],
                    ['/stage/voice', 'OBS: ตู้เทปฝากเสียง 📼', 'border-fuchsia-300 bg-fuchsia-50 text-fuchsia-700 hover:bg-fuchsia-100'],
                    ['/stage/wheel', 'OBS: วงล้อสุ่ม', 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100'],
                    ['/stage/awards', 'OBS: ประกาศรางวัล Top 3', 'border-amber-300 bg-gradient-to-r from-amber-50 to-pink-50 text-amber-800 hover:from-amber-100 hover:to-pink-100'],
                    ['/stage/relationship', 'OBS: คำอวยพร Relationship', 'border-pink-300 bg-pink-50 text-pink-700 hover:bg-pink-100']
                  ] as const
                ).map(([path, label, cls]) => (
                  <div key={path} className="inline-flex items-center overflow-hidden rounded-xl border border-pink-200 bg-white shadow-sm">
                    <Link
                      href={path}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold ${cls} border-0`}
                    >
                      <Tv className="h-3.5 w-3.5" /> {label}
                    </Link>
                    <button
                      type="button"
                      onClick={() => copyObsUrl(path)}
                      title={`คัดลอกลิงก์ ${path}`}
                      className="inline-flex items-center gap-1 border-l border-pink-200 bg-white px-2.5 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50"
                    >
                      {copiedPath === path ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span className="text-[10px] text-emerald-600">คัดลอกแล้ว</span>
                        </>
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Feature Switches & Event Copy (Admin & Super Admin only) */}
            {!isMod && (
            <>
            <section className="glass-card rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-meekor-ink">สวิตช์เปิด/ปิดฟีเจอร์ (Real-time)</h2>
                {savedToast && <span className="text-xs font-bold text-meekor-kick">{savedToast}</span>}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    ['quizEnabled', 'เปิดเมนู Live Quiz'],
                    ['wallEnabled', 'เปิดเมนู Message Wall'],
                    ['qaEnabled', 'เปิดเมนู Q&A & Polls'],
                    ['recapEnabled', 'เปิดเมนู Relationship'],
                    ['cardEnabled', 'เปิดเมนู Souvenir Card'],
                    ['doodleEnabled', 'เปิดเมนู กระดานวาดรูป'],
                    ['voiceEnabled', 'เปิดเมนู ตู้เทปฝากเสียง 📼'],
                    ['gamesEnabled', 'เปิดเมนู หมวดหมู่เกม 🎮'],
                    ['galleryEnabled', 'เปิดเมนู แกลเลอรีมีม'],
                    ['clipsEnabled', 'เปิดเมนู คลิปแห่งปี (TikTok)'],
                    ['personaEnabled', 'เปิดเมนู ทายสายชาวแชท 🎭'],
                    ['wallAutoApprove', 'Wall: อนุมัติข้อความอัตโนมัติ']
                  ] as const
                ).map(([key, label]) => {
                  const locked = key === 'recapEnabled' && !isSuperAdmin;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={saving || locked}
                      title={locked ? 'แก้ไขได้เฉพาะ Super Admin เท่านั้น' : undefined}
                      onClick={() => !locked && updateSetting({ [key]: !settings[key] })}
                      className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-semibold transition ${
                        locked
                          ? 'cursor-not-allowed border-pink-200/80 bg-pink-50/50 text-meekor-ink/50 opacity-75'
                          : settings[key]
                            ? 'border-meekor-kick/50 bg-meekor-kick/10 text-meekor-ink'
                            : 'border-pink-200/80 bg-pink-50/70 text-meekor-ink/50'
                      }`}
                    >
                      <span>
                        {locked ? '🔒 ' : ''}
                        {label}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          settings[key] ? 'bg-meekor-kick text-white' : 'bg-pink-100/70 text-meekor-ink/60'
                        }`}
                      >
                        {settings[key] ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Event Title & Thank You Note */}
            <section className="glass-card rounded-3xl p-6 space-y-4">
              <h2 className="text-base font-bold text-meekor-ink">ข้อความหน้าหลัก & การ์ดที่ระลึก</h2>
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-meekor-pastel">
                    ชื่อหัวข้องาน (แสดงทั้งหน้าแรกและบนการ์ดที่ระลึก)
                  </label>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="w-full rounded-xl border border-pink-200 bg-meekor-bg px-4 py-2.5 text-sm text-meekor-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-meekor-pastel">
                    คำอธิบายหน้าแรก (ใต้หัวข้องาน)
                  </label>
                  <textarea
                    rows={2}
                    value={draftDescription}
                    onChange={(e) => setDraftDescription(e.target.value)}
                    className="w-full rounded-xl border border-pink-200 bg-meekor-bg px-4 py-2.5 text-sm text-meekor-ink"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-meekor-pastel">
                    รายการข้อความสุ่มบนการ์ดที่ระลึก (Souvenir Card) — ระบบจะสุ่มจากรายการนี้ ({draftNotes.length} ข้อความ)
                  </label>
                  <div className="space-y-2">
                    {draftNotes.map((note, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="w-6 text-center text-xs font-bold text-meekor-pastel/70">
                          #{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={note}
                          onChange={(e) => {
                            const next = [...draftNotes];
                            next[idx] = e.target.value;
                            setDraftNotes(next);
                          }}
                          className="flex-1 rounded-xl border border-pink-200 bg-meekor-bg px-3.5 py-2 text-sm text-meekor-ink"
                        />
                        {draftNotes.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftNotes((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="rounded-xl bg-rose-500/15 p-2 text-rose-600 hover:bg-rose-500/30"
                            title="ลบข้อความนี้"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={newNoteInput}
                      onChange={(e) => setNewNoteInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newNoteInput.trim()) {
                          e.preventDefault();
                          setDraftNotes((prev) => [...prev, newNoteInput.trim()]);
                          setNewNoteInput('');
                        }
                      }}
                      placeholder="พิมพ์ข้อความใหม่เพื่อเพิ่มเข้าลิสต์สุ่ม..."
                      className="flex-1 rounded-xl border border-meekor-purple/40 bg-meekor-bg px-3.5 py-2 text-sm text-meekor-ink placeholder:text-pink-400/70"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newNoteInput.trim()) return;
                        setDraftNotes((prev) => [...prev, newNoteInput.trim()]);
                        setNewNoteInput('');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-meekor-purple/50 bg-meekor-purple/20 px-4 py-2 text-xs font-bold text-meekor-pastel hover:bg-meekor-purple/30"
                    >
                      <Plus className="h-4 w-4" /> เพิ่มข้อความ
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    const cleaned = draftNotes.map((n) => n.trim()).filter(Boolean);
                    const finalList = cleaned.length ? cleaned : [settings.streamerThankYouNote];
                    updateSetting({
                      eventTitle: draftTitle,
                      eventDescription: draftDescription,
                      streamerThankYouNote: finalList[0],
                      streamerThankYouNotes: finalList
                    });
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-meekor-pink px-5 py-2.5 text-xs font-bold text-white shadow-neon-pink"
                >
                  <Save className="h-4 w-4" /> บันทึกข้อความทั้งหมด
                </button>
              </div>
            </section>
            </>
            )}

            {/* Super Admin Only: Pre-Live Cleanup Zone (Hidden + Type RESET to unlock) */}
            {isSuperAdmin && (
              <section className="glass-card rounded-3xl border border-rose-200 bg-rose-50/30 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-rose-700">
                      ⚠️ โซนล้างข้อมูล (Danger Zone — Super Admin เท่านั้น)
                    </h2>
                    <p className="mt-0.5 text-xs text-meekor-ink/60">
                      ซ่อนปุ่มไว้เพื่อป้องกันการเผลอกดลบข้อมูลจริงโดยไม่ได้ตั้งใจ
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDangerZone((v) => !v);
                      setDangerConfirmText('');
                    }}
                    className="rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
                  >
                    {showDangerZone ? '🔒 ซ่อนโซนล้างข้อมูล' : '🔓 เปิดดูปุ่มล้างข้อมูล'}
                  </button>
                </div>

                {cleanupMsg && (
                  <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700">
                    {cleanupMsg}
                  </p>
                )}

                {showDangerZone && (
                  <div className="space-y-4 border-t border-rose-200/80 pt-4">
                    <p className="text-xs text-meekor-ink/75">
                      ใช้เคลียร์ชื่อ Display ที่ลองเทส (`Flook`, บอท ฯลฯ) และรีเซ็ตยอดหัวใจภาพ/คลิปเป็น 0 ก่อนเริ่มไลฟ์ —{' '}
                      <strong>
                        ไม่ลบชุดคำถาม Quiz, ข้อมูล Relationship, รูปแกลเลอรี, คลิป TikTok และการตั้งค่า
                      </strong>
                    </p>

                    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-200 bg-white p-3">
                      <span className="text-xs font-bold text-rose-700">
                        พิมพ์คำว่า <code className="rounded bg-rose-100 px-1.5 py-0.5">RESET</code> เพื่อปลดล็อกปุ่มลบ:
                      </span>
                      <input
                        type="text"
                        value={dangerConfirmText}
                        onChange={(e) => setDangerConfirmText(e.target.value)}
                        placeholder="พิมพ์ RESET..."
                        className="w-40 rounded-lg border border-rose-200 bg-rose-50/40 px-3 py-1.5 text-xs font-bold uppercase text-rose-700 focus:border-rose-400 focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          runSuperCleanup(
                            '/api/admin/reset/bots',
                            'ยืนยันลบเฉพาะรายชื่อบอท LookMee_Bot_* ออกจาก Database?'
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> ล้างเฉพาะบอท Load Test
                      </button>

                      <button
                        type="button"
                        disabled={dangerConfirmText.trim().toUpperCase() !== 'RESET'}
                        onClick={() =>
                          runSuperCleanup(
                            '/api/admin/reset/guests',
                            'ยืนยันล้างรายชื่อ Guest และผลคะแนน Quiz ทดสอบทั้งหมดออกจาก Database?'
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> ล้างรายชื่อ Guest & คะแนน Quiz ทั้งหมด
                      </button>

                      <button
                        type="button"
                        disabled={dangerConfirmText.trim().toUpperCase() !== 'RESET'}
                        onClick={() =>
                          runSuperCleanup(
                            '/api/admin/reset/activity',
                            'ยืนยันล้างข้อมูลกิจกรรมทดสอบทั้งหมด (Guest + Wall + วาดรูป + คำตอบ Q&A + คะแนน Quiz + รีเซ็ตยอดหัวใจภาพ/คลิปเป็น 0)? ภาพ/คลิป/ชุดคำถาม/Relationship จะยังอยู่ครบไม่โดนลบ'
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> เคลียร์ข้อมูลทดสอบทั้งหมด (Pre-Live Reset)
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>
      <AdminGuideModal open={adminGuideOpen} onClose={() => setAdminGuideOpen(false)} />
    </div>
  );
}
