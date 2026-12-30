'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  EyeOff,
  Pin,
  Trash2,
  Ban,
  Plus,
  Zap,
  ShieldCheck,
  Download,
  Search,
  MessageSquareHeart,
  MessageSquareText
} from 'lucide-react';
import type { QAPrompt, SiteSettings, WallMessage } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';

const WALL_PER_PAGE = 20;

export default function AdminModerationPage() {
  const { adminToken, settings, socket, refreshSettings } = useApp();
  const [activeTab, setActiveTab] = useState<'wall' | 'qa'>('wall');
  const [messages, setMessages] = useState<WallMessage[]>([]);
  const [wallFilter, setWallFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'HIDDEN'>('ALL');
  const [wallSearch, setWallSearch] = useState('');
  const [wallPage, setWallPage] = useState(1);

  const [prompts, setPrompts] = useState<QAPrompt[]>([]);
  const [newQText, setNewQText] = useState('');
  const [newQType, setNewQType] = useState<'OPEN_TEXT' | 'POLL'>('OPEN_TEXT');
  const [newQOptions, setNewQOptions] = useState('');
  const [toggling, setToggling] = useState(false);

  async function loadAll() {
    if (!adminToken) return;
    const [w, p] = await Promise.all([
      apiFetch<WallMessage[]>('/api/admin/wall', { adminToken }),
      apiFetch<QAPrompt[]>('/api/admin/qa/prompts', { adminToken })
    ]);
    setMessages(w);
    setPrompts(p);
  }

  useEffect(() => {
    loadAll().catch(() => {});
  }, [adminToken]);

  useEffect(() => {
    if (!socket || !adminToken) return;
    const onIncoming = () => {
      loadAll().catch(() => {});
    };
    socket.on('wall:new', onIncoming);
    socket.on('wall:pending', onIncoming);
    socket.on('wall:updated', onIncoming);
    return () => {
      socket.off('wall:new', onIncoming);
      socket.off('wall:pending', onIncoming);
      socket.off('wall:updated', onIncoming);
    };
  }, [socket, adminToken]);

  async function toggleWallApprovalMode() {
    if (!adminToken) return;
    setToggling(true);
    try {
      await apiFetch<SiteSettings>('/api/admin/settings', {
        method: 'PATCH',
        adminToken,
        body: JSON.stringify({ wallAutoApprove: !settings.wallAutoApprove })
      });
      await refreshSettings();
    } finally {
      setToggling(false);
    }
  }

  async function updateWall(id: string, patch: { status?: WallMessage['status']; isPinned?: boolean }) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/wall/${id}`, {
      method: 'PATCH',
      adminToken,
      body: JSON.stringify(patch)
    });
    await loadAll();
  }

  async function deleteWall(id: string) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/wall/${id}`, { method: 'DELETE', adminToken });
    await loadAll();
  }

  function handleExportWallCsv() {
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const headers = ['ลำดับ', 'สถานะ', 'ชื่อคนส่ง', 'ข้อความ', 'สีการ์ด', 'ปักหมุด', 'เวลาที่ส่ง'];
    const rows = messages.map((m, idx) => [
      String(idx + 1),
      m.status,
      escapeCell(m.authorName),
      escapeCell(m.content),
      escapeCell(m.cardTheme),
      m.isPinned ? 'ใช่' : 'ไม่',
      escapeCell(new Date(m.createdAt).toLocaleString('th-TH'))
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `meekormeekor-wall-all-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleClearAllWall() {
    if (
      !adminToken ||
      !confirm('ยืนยันลบข้อความบน Message Wall ทั้งหมด? (ไม่สามารถกู้คืนได้)')
    ) {
      return;
    }
    await apiFetch('/api/admin/wall', { method: 'DELETE', adminToken });
    await loadAll();
  }

  async function banGuest(guestId: string) {
    if (!adminToken || !confirm('ยืนยันแบน Guest คนนี้?')) return;
    await apiFetch(`/api/admin/guests/${guestId}/ban`, {
      method: 'POST',
      adminToken,
      body: JSON.stringify({ isBanned: true })
    });
    alert('แบนเรียบร้อยแล้ว');
  }

  async function handleCreatePrompt(e: React.FormEvent) {
    e.preventDefault();
    if (!adminToken || !newQText.trim()) return;
    const options =
      newQType === 'POLL'
        ? newQOptions
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    await apiFetch('/api/admin/qa/prompts', {
      method: 'POST',
      adminToken,
      body: JSON.stringify({ questionText: newQText.trim(), promptType: newQType, options })
    });
    setNewQText('');
    setNewQOptions('');
    await loadAll();
  }

  async function togglePrompt(id: string, isActive: boolean) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/qa/prompts/${id}`, {
      method: 'PATCH',
      adminToken,
      body: JSON.stringify({ isActive })
    });
    await loadAll();
  }

  async function deletePrompt(id: string) {
    if (!adminToken) return;
    await apiFetch(`/api/admin/qa/prompts/${id}`, { method: 'DELETE', adminToken });
    await loadAll();
  }

  const pendingCount = useMemo(
    () => messages.filter((m) => m.status === 'PENDING').length,
    [messages]
  );

  const filteredMessages = useMemo(() => {
    const q = wallSearch.trim().toLowerCase();
    return messages.filter((m) => {
      if (wallFilter !== 'ALL' && m.status !== wallFilter) return false;
      if (q && !m.authorName.toLowerCase().includes(q) && !m.content.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [messages, wallFilter, wallSearch]);

  const totalWallPages = Math.max(1, Math.ceil(filteredMessages.length / WALL_PER_PAGE));
  const safeWallPage = Math.min(wallPage, totalWallPages);
  const wallStartIdx = (safeWallPage - 1) * WALL_PER_PAGE;
  const visibleMessages = filteredMessages.slice(wallStartIdx, wallStartIdx + WALL_PER_PAGE);

  const wallPageNums: Array<number | '...'> = [];
  for (let p = 1; p <= totalWallPages; p++) {
    if (p === 1 || p === totalWallPages || Math.abs(p - safeWallPage) <= 1) {
      wallPageNums.push(p);
    } else if (wallPageNums[wallPageNums.length - 1] !== '...') {
      wallPageNums.push('...');
    }
  }

  if (!adminToken) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="p-16 text-center">
          <Link href="/admin" className="rounded-xl bg-meekor-pink px-5 py-2.5 text-sm font-bold text-white">
            ไปหน้า Admin Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 pt-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="rounded-xl border border-pink-200 bg-white p-2 text-pink-600 hover:bg-pink-50">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-meekor-ink neon-text-pink">
                🛡️ Moderation Queue & Q&A Manager
              </h1>
              <p className="text-xs text-meekor-ink/60">คัดกรองข้อความ Message Wall และสร้างคำถาม/โหวต</p>
            </div>
          </div>

          {/* Direct Auto-Approve vs Manual-Approve Toggle (Message Wall only) */}
          <button
            type="button"
            disabled={toggling}
            onClick={toggleWallApprovalMode}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              settings.wallAutoApprove
                ? 'border-meekor-kick/60 bg-meekor-kick/15 text-meekor-kick'
                : 'border-amber-400/50 bg-amber-500/15 text-amber-700'
            }`}
          >
            {settings.wallAutoApprove ? (
              <>
                <Zap className="h-3.5 w-3.5" /> Wall: ส่งแล้วขึ้นเลย (Auto)
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5" /> Wall: ต้องกดอนุมัติก่อน
              </>
            )}
          </button>
        </div>

        {/* Top Tab Switcher: Wall vs Q&A */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('wall')}
            className={`relative inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-extrabold transition ${
              activeTab === 'wall'
                ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-neon-pink'
                : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
            }`}
          >
            <MessageSquareHeart className="h-4 w-4" />
            Message Wall ({messages.length.toLocaleString()})
            {pendingCount > 0 && (
              <span className="ml-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-black text-white ring-2 ring-white">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('qa')}
            className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-extrabold transition ${
              activeTab === 'qa'
                ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-neon-pink'
                : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
            }`}
          >
            <MessageSquareText className="h-4 w-4" />
            Q&A & Polls ({prompts.length})
          </button>
        </div>

        {/* TAB 1: Message Wall Moderation */}
        {activeTab === 'wall' && (
          <section className="space-y-4">
            <div className="glass-card rounded-3xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pink-400" />
                  <input
                    type="text"
                    value={wallSearch}
                    onChange={(e) => {
                      setWallSearch(e.target.value);
                      setWallPage(1);
                    }}
                    placeholder="ค้นหาชื่อคนส่ง หรือข้อความ..."
                    className="w-full rounded-xl border border-pink-200 bg-white py-2 pl-9 pr-4 text-sm text-meekor-ink focus:border-pink-400 focus:outline-none"
                  />
                </div>
                {messages.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportWallCsv}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      <Download className="h-3.5 w-3.5" /> Export Sheet (CSV)
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAllWall}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> ล้างข้อความทั้งหมด
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['ALL', `ทั้งหมด (${messages.length})`],
                    ['PENDING', `⏳ รออนุมัติ (${pendingCount})`],
                    [
                      'APPROVED',
                      `✅ แสดงอยู่ (${messages.filter((m) => m.status === 'APPROVED').length})`
                    ],
                    [
                      'HIDDEN',
                      `👁️ ซ่อนอยู่ (${messages.filter((m) => m.status === 'HIDDEN').length})`
                    ]
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setWallFilter(key);
                      setWallPage(1);
                    }}
                    className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                      wallFilter === key
                        ? 'bg-pink-500 text-white'
                        : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {visibleMessages.length === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center text-sm text-meekor-ink/60">
                ไม่พบข้อความในหมวดนี้
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleMessages.map((m) => (
                  <div
                    key={m.id}
                    className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4"
                  >
                    <div className="max-w-2xl">
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            m.status === 'APPROVED'
                              ? 'bg-emerald-500/20 text-emerald-700'
                              : m.status === 'PENDING'
                                ? 'bg-amber-500/20 text-amber-700'
                                : 'bg-rose-500/20 text-rose-600'
                          }`}
                        >
                          {m.status}
                        </span>
                        <span className="font-bold text-meekor-pastel">🐾 {m.authorName}</span>
                        {m.isPinned && <span className="text-meekor-pink">📌 ปักหมุด</span>}
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-sm text-meekor-ink">
                        {m.content}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateWall(m.id, { status: 'APPROVED' })}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-500/30"
                      >
                        <Check className="h-3.5 w-3.5" /> อนุมัติ
                      </button>
                      <button
                        type="button"
                        onClick={() => updateWall(m.id, { status: 'HIDDEN' })}
                        className="inline-flex items-center gap-1 rounded-lg bg-pink-100/70 px-2.5 py-1.5 text-xs font-semibold text-meekor-ink/75 hover:bg-pink-200/70"
                      >
                        <EyeOff className="h-3.5 w-3.5" /> ซ่อน
                      </button>
                      <button
                        type="button"
                        onClick={() => updateWall(m.id, { isPinned: !m.isPinned })}
                        className="inline-flex items-center gap-1 rounded-lg bg-meekor-pink/20 px-2.5 py-1.5 text-xs font-semibold text-meekor-pastel"
                      >
                        <Pin className="h-3.5 w-3.5" /> {m.isPinned ? 'เลิกปักหมุด' : 'ปักหมุด'}
                      </button>
                      <button
                        type="button"
                        onClick={() => banGuest(m.guestId)}
                        title="แบนผู้ใช้นี้"
                        className="rounded-lg bg-amber-500/15 p-1.5 text-amber-700 hover:bg-amber-500/30"
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteWall(m.id)}
                        className="rounded-lg bg-rose-500/15 p-1.5 text-rose-600 hover:bg-rose-500/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {totalWallPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-xs font-semibold text-meekor-ink/60">
                  แสดง {(wallStartIdx + 1).toLocaleString()}–
                  {Math.min(filteredMessages.length, wallStartIdx + WALL_PER_PAGE).toLocaleString()}{' '}
                  จาก {filteredMessages.length.toLocaleString()} ข้อความ (หน้า {safeWallPage} /{' '}
                  {totalWallPages})
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeWallPage <= 1}
                    onClick={() => setWallPage(safeWallPage - 1)}
                    className="rounded-full border border-pink-200 bg-white px-3.5 py-1.5 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                  >
                    ← ก่อนหน้า
                  </button>
                  {wallPageNums.map((p, idx) =>
                    p === '...' ? (
                      <span key={`dots-${idx}`} className="px-1 text-xs text-meekor-ink/40">
                        ...
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setWallPage(p)}
                        className={`h-8 min-w-[32px] rounded-full px-2.5 text-xs font-extrabold transition ${
                          p === safeWallPage
                            ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-neon-pink'
                            : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                        }`}
                      >
                        {p}
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    disabled={safeWallPage >= totalWallPages}
                    onClick={() => setWallPage(safeWallPage + 1)}
                    className="rounded-full border border-pink-200 bg-white px-3.5 py-1.5 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                  >
                    ถัดไป →
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: Q&A & Poll Creator */}
        {activeTab === 'qa' && (
          <section className="glass-card rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-meekor-ink">🎤 สร้างหัวข้อ Q&A / โหวตใหม่</h2>
            <form onSubmit={handleCreatePrompt} className="space-y-3">
              <div className="flex flex-wrap gap-3">
                <input
                  type="text"
                  value={newQText}
                  onChange={(e) => setNewQText(e.target.value)}
                  placeholder="ตั้งคำถามหรือหัวข้อโหวต..."
                  className="flex-1 rounded-xl border border-pink-200 bg-meekor-bg px-4 py-2.5 text-sm text-meekor-ink"
                  required
                />
                <select
                  value={newQType}
                  onChange={(e) => setNewQType(e.target.value as 'OPEN_TEXT' | 'POLL')}
                  className="rounded-xl border border-pink-200 bg-meekor-bg px-4 py-2.5 text-sm text-meekor-ink"
                >
                  <option value="OPEN_TEXT">คำถามปลายเปิด (พิมพ์ตอบ)</option>
                  <option value="POLL">โหวตตัวเลือก (Poll)</option>
                </select>
              </div>
              {newQType === 'POLL' && (
                <textarea
                  rows={3}
                  value={newQOptions}
                  onChange={(e) => setNewQOptions(e.target.value)}
                  placeholder="ใส่ตัวเลือกโหวต บรรทัดละ 1 ข้อ..."
                  className="w-full rounded-xl border border-pink-200 bg-meekor-bg px-4 py-2.5 text-sm text-meekor-ink"
                  required
                />
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-meekor-pink px-5 py-2.5 text-xs font-bold text-white shadow-neon-pink"
              >
                <Plus className="h-4 w-4" /> เพิ่มหัวข้อ
              </button>
            </form>

            <div className="space-y-2 pt-3">
              {prompts.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-pink-200/80 bg-pink-50/80 px-4 py-3 text-sm"
                >
                  <div>
                    <span className="mr-2 rounded bg-meekor-purple/30 px-2 py-0.5 text-[10px] font-bold text-meekor-pastel">
                      {p.promptType}
                    </span>
                    <span className="font-semibold text-meekor-ink">{p.questionText}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => togglePrompt(p.id, !p.isActive)}
                      className={`rounded-lg px-3 py-1 text-xs font-bold ${
                        p.isActive ? 'bg-meekor-kick text-black' : 'bg-pink-100/70 text-meekor-ink/60'
                      }`}
                    >
                      {p.isActive ? 'เปิดอยู่' : 'ปิดอยู่'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePrompt(p.id)}
                      className="rounded-lg bg-rose-500/15 p-1.5 text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
