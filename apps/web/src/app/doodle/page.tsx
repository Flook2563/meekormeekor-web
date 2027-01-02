'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Eraser,
  Trash2,
  Send,
  Palette,
  X,
  Undo2,
  PaintBucket,
  Pencil,
  Highlighter,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Download,
  ImageDown
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { DoodleItem } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { AdminStageButton } from '@/components/AdminStageButton';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';
import { playClick, playDrawDot, playSendSuccess, playShutter } from '@/lib/sfx';
import { downloadDoodle } from '@/lib/doodleDownload';

type DrawTool = 'pen' | 'highlighter' | 'fill' | 'stamp' | 'eraser';

const COLORS = [
  { name: 'ชมพูเข้ม', hex: '#EC4899' },
  { name: 'ชมพูพาสเทล', hex: '#F9A8D4' },
  { name: 'แดงสตรอว์เบอร์รี', hex: '#EF4444' },
  { name: 'ส้มพีช', hex: '#FB923C' },
  { name: 'สีผิว / ครีม', hex: '#FDE6C4' },
  { name: 'เหลืองเป็ด', hex: '#FACC15' },
  { name: 'เขียวมิ้นต์', hex: '#34D399' },
  { name: 'เขียวเข้ม', hex: '#16A34A' },
  { name: 'ฟ้าสดใส', hex: '#38BDF8' },
  { name: 'น้ำเงิน', hex: '#3B82F6' },
  { name: 'ม่วงลาเวนเดอร์', hex: '#A855F7' },
  { name: 'น้ำตาลหมี', hex: '#78350F' },
  { name: 'เทา', hex: '#9CA3AF' },
  { name: 'ดำ', hex: '#1F2937' }
];

const STAMPS = ['💖', '🐻', '🐥', '🐱', '🎀', '✨', '⭐', '🍓'];
const DOODLES_PER_PAGE = 12;

function resolveImg(url: string) {
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string
) {
  const { width, height } = ctx.canvas;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return;

  const img = ctx.getImageData(0, 0, width, height);
  const data = img.data;
  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const [fr, fg, fb, fa] = hexToRgba(fillHex);
  if (Math.abs(sr - fr) < 4 && Math.abs(sg - fg) < 4 && Math.abs(sb - fb) < 4 && sa === fa) {
    return;
  }

  const tolerance = 32;
  const matchesStart = (idx: number) =>
    Math.abs(data[idx] - sr) <= tolerance &&
    Math.abs(data[idx + 1] - sg) <= tolerance &&
    Math.abs(data[idx + 2] - sb) <= tolerance &&
    Math.abs(data[idx + 3] - sa) <= tolerance;

  const visited = new Uint8Array(width * height);
  const stack: number[] = [sx, sy];

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    if (x < 0 || x >= width || y < 0 || y >= height) continue;
    const p = y * width + x;
    if (visited[p]) continue;
    const idx = p * 4;
    if (!matchesStart(idx)) continue;

    visited[p] = 1;
    data[idx] = fr;
    data[idx + 1] = fg;
    data[idx + 2] = fb;
    data[idx + 3] = fa;

    stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
  }

  ctx.putImageData(img, 0, 0);
}

export default function DoodleBoardPage() {
  const { guest, socket } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);

  const [color, setColor] = useState('#EC4899');
  const [tool, setTool] = useState<DrawTool>('pen');
  const [activeStamp, setActiveStamp] = useState('💖');
  const [brushSize, setBrushSize] = useState(5);
  const [canUndo, setCanUndo] = useState(false);
  const [doodles, setDoodles] = useState<DoodleItem[]>([]);
  const [showGallery, setShowGallery] = useState(true);
  const [galleryPage, setGalleryPage] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [zoomItem, setZoomItem] = useState<DoodleItem | null>(null);

  useEffect(() => {
    clearCanvas(false);
    apiFetch<DoodleItem[]>('/api/doodles').then(setDoodles).catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (item: DoodleItem) => setDoodles((prev) => [item, ...prev]);
    const onUpdated = (all: DoodleItem[]) => setDoodles(all);
    socket.on('doodle:new', onNew);
    socket.on('doodle:updated', onUpdated);
    return () => {
      socket.off('doodle:new', onNew);
      socket.off('doodle:updated', onUpdated);
    };
  }, [socket]);

  function pushUndoSnapshot() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    historyRef.current.push(snap);
    if (historyRef.current.length > 20) {
      historyRef.current.shift();
    }
    setCanUndo(historyRef.current.length > 0);
  }

  function handleUndo() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length === 0) return;
    playClick();
    const prev = historyRef.current.pop()!;
    ctx.putImageData(prev, 0, 0);
    setCanUndo(historyRef.current.length > 0);
  }

  function clearCanvas(saveUndo = true) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (saveUndo) pushUndoSnapshot();
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);

    pushUndoSnapshot();

    if (tool === 'fill') {
      playClick();
      floodFillCanvas(ctx, pt.x, pt.y, color);
      return;
    }

    if (tool === 'stamp') {
      playClick();
      ctx.save();
      ctx.globalAlpha = 1;
      const fontSize = Math.max(24, brushSize * 3 + 18);
      ctx.font = `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(activeStamp, pt.x, pt.y);
      ctx.restore();
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPosRef.current = pt;
    playDrawDot(brushSize);

    ctx.save();
    ctx.globalAlpha = tool === 'highlighter' ? 0.28 : 1;
    ctx.beginPath();
    ctx.fillStyle = tool === 'eraser' ? '#FFFFFF' : color;
    const width =
      tool === 'eraser' ? brushSize * 2.5 : tool === 'highlighter' ? brushSize * 2.2 : brushSize;
    ctx.arc(pt.x, pt.y, width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !lastPosRef.current) return;
    const pt = getPoint(e);

    ctx.save();
    ctx.globalAlpha = tool === 'highlighter' ? 0.22 : 1;
    ctx.beginPath();
    ctx.strokeStyle = tool === 'eraser' ? '#FFFFFF' : color;
    ctx.lineWidth =
      tool === 'eraser' ? brushSize * 2.5 : tool === 'highlighter' ? brushSize * 2.2 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.restore();

    lastPosRef.current = pt;
    playDrawDot(brushSize);
  }

  function handlePointerUp() {
    drawingRef.current = false;
    lastPosRef.current = null;
  }

  async function handleSubmit() {
    if (!guest || !canvasRef.current) return;
    setSubmitting(true);
    setFeedback('');
    try {
      const dataUrl = canvasRef.current.toDataURL('image/png');
      await apiFetch<DoodleItem>('/api/doodles', {
        method: 'POST',
        guestToken: guest.sessionToken,
        body: JSON.stringify({ dataUrl })
      });
      historyRef.current = [];
      setCanUndo(false);
      clearCanvas(false);
      playSendSuccess();
      confetti({
        particleCount: 55,
        spread: 65,
        origin: { y: 0.7 },
        colors: ['#F472B6', '#FBCFE8', '#C084FC', '#FDE68A', '#38BDF8']
      });
      setFeedback('ส่งภาพวาดขึ้นบอร์ดเรียบร้อยแล้ว! 🎨💖');
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 pt-6 space-y-8">
        <AdminStageButton href="/stage/doodle" label="เปิด OBS Stage (วาดรูป)" />
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold text-pink-700">
            🎨 กระดานวาดรูปให้พี่ไมเนอร์
          </h1>
          <p className="text-sm text-meekor-ink/75">
            วาดหน้าพี่ไมเนอร์ น้องแมว หรือลูกหมีส่งขึ้นบอร์ดให้คนทั้งไลฟ์ดูกัน!
          </p>
        </div>

        {/* Drawing Pad */}
        <section className="glass-card neon-border mx-auto max-w-2xl rounded-3xl p-5 sm:p-6 space-y-3.5">
          {!guest ? (
            <div className="py-6 text-center">
              <p className="text-sm text-meekor-ink/80">ตั้งชื่อเล่นก่อนวาดรูปนะ 🎨</p>
              <Link
                href="/"
                className="mt-3 inline-block rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2 text-xs font-bold text-white"
              >
                ไปตั้งชื่อที่หน้าแรก
              </Link>
            </div>
          ) : (
            <>
              {/* Row 1: Color Palette (14 shades + Custom Color Wheel) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <Palette className="mr-1 h-4 w-4 text-pink-500" />
                {COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => {
                      playClick();
                      setColor(c.hex);
                      if (tool === 'eraser' || tool === 'stamp') setTool('pen');
                    }}
                    style={{ backgroundColor: c.hex }}
                    className={`h-6 w-6 rounded-full border-2 transition ${
                      tool !== 'eraser' && tool !== 'stamp' && color.toLowerCase() === c.hex.toLowerCase()
                        ? 'scale-110 border-meekor-ink ring-2 ring-pink-300'
                        : 'border-white shadow-sm hover:scale-105'
                    }`}
                  />
                ))}
                {/* Custom Color Picker */}
                <label
                  title="เลือกเฉดสีเองตามใจชอบ"
                  className="ml-1 inline-flex cursor-pointer items-center gap-1 rounded-full border border-pink-200 bg-white px-2.5 py-1 text-[11px] font-bold text-pink-600 shadow-sm hover:bg-pink-50"
                >
                  <span
                    style={{ backgroundColor: color }}
                    className="h-3.5 w-3.5 rounded-full border border-pink-300"
                  />
                  สีอื่น
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => {
                      setColor(e.target.value);
                      if (tool === 'eraser' || tool === 'stamp') setTool('pen');
                    }}
                    className="sr-only"
                  />
                </label>
              </div>

              {/* Row 2: Tools + Brush Sizes + Undo/Clear */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-pink-100 pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['pen', 'ปากกา', Pencil],
                      ['highlighter', 'พาสเทล', Highlighter],
                      ['fill', 'เทสี', PaintBucket],
                      ['stamp', 'สติกเกอร์', Sparkles],
                      ['eraser', 'ยางลบ', Eraser]
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        playClick();
                        setTool(id);
                      }}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                        tool === id
                          ? 'border-pink-400 bg-pink-100 text-pink-700 shadow-sm'
                          : 'border-pink-200 bg-white text-meekor-ink/70 hover:bg-pink-50'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" /> {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {[2, 5, 10, 18].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      title={`ขนาดเส้น ${sz}px`}
                      onClick={() => setBrushSize(sz)}
                      className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                        brushSize === sz
                          ? 'border-pink-400 bg-pink-100'
                          : 'border-pink-200 bg-white hover:bg-pink-50'
                      }`}
                    >
                      <span
                        style={{
                          width: Math.min(18, sz + 2),
                          height: Math.min(18, sz + 2)
                        }}
                        className="rounded-full bg-meekor-ink"
                      />
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={!canUndo}
                    onClick={handleUndo}
                    title="ย้อนกลับ 1 ขั้น"
                    className="ml-1 inline-flex items-center gap-1 rounded-xl border border-purple-200 bg-purple-50 px-2.5 py-1.5 text-xs font-bold text-purple-700 hover:bg-purple-100 disabled:opacity-35"
                  >
                    <Undo2 className="h-3.5 w-3.5" /> ย้อนกลับ
                  </button>

                  <button
                    type="button"
                    onClick={() => clearCanvas(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> ล้างจอ
                  </button>
                </div>
              </div>

              {/* Stamp Picker (shows when Stamp tool is active) */}
              {tool === 'stamp' && (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-pink-200 bg-pink-50/70 px-3.5 py-2">
                  <span className="text-[11px] font-bold text-pink-600">เลือกสติกเกอร์แล้วจิ้มบนกระดาน:</span>
                  {STAMPS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        playClick();
                        setActiveStamp(emoji);
                      }}
                      className={`flex h-8 w-8 items-center justify-center rounded-xl border text-lg transition ${
                        activeStamp === emoji
                          ? 'border-pink-400 bg-white scale-110 shadow-sm'
                          : 'border-transparent hover:bg-white/70'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border-2 border-pink-200 bg-white shadow-inner">
                <canvas
                  ref={canvasRef}
                  width={600}
                  height={380}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className={`block w-full touch-none ${
                    tool === 'fill' ? 'cursor-pointer' : 'cursor-crosshair'
                  }`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-pink-600">
                  ศิลปิน: 🐾 {guest.displayName}
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-sm font-bold text-white shadow-neon-pink disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? 'กำลังส่ง...' : 'ส่งภาพวาดขึ้นบอร์ด 🎨'}
                </button>
              </div>
              {feedback && <p className="text-xs font-bold text-pink-600">{feedback}</p>}
            </>
          )}
        </section>

        {/* Doodle Gallery (Collapsible + Paginated) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-pink-700">
              🖼️ ผลงานศิลปะของชาวแชท ({doodles.length.toLocaleString()})
            </h2>
            <button
              type="button"
              onClick={() => {
                playClick();
                setShowGallery((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white px-4 py-1.5 text-xs font-bold text-pink-600 shadow-sm hover:bg-pink-50"
            >
              {showGallery ? (
                <>
                  ซ่อนภาพคนอื่น <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  เปิดดูภาพคนอื่น ({doodles.length.toLocaleString()}){' '}
                  <ChevronDown className="h-4 w-4" />
                </>
              )}
            </button>
          </div>

          {showGallery && (
            <>
              {doodles.length === 0 ? (
                <div className="glass-card rounded-2xl p-8 text-center text-sm text-meekor-ink/60">
                  ยังไม่มีภาพวาดเลย มาเป็นศิลปินคนแรกของบอร์ดกัน! 🎨
                </div>
              ) : (
                (() => {
                  const totalPages = Math.max(1, Math.ceil(doodles.length / DOODLES_PER_PAGE));
                  const safePage = Math.min(galleryPage, totalPages);
                  const startIdx = (safePage - 1) * DOODLES_PER_PAGE;
                  const visibleDoodles = doodles.slice(startIdx, startIdx + DOODLES_PER_PAGE);

                  const pages: Array<number | '...'> = [];
                  for (let p = 1; p <= totalPages; p++) {
                    if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) {
                      pages.push(p);
                    } else if (pages[pages.length - 1] !== '...') {
                      pages.push('...');
                    }
                  }

                  return (
                    <>
                      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                        {visibleDoodles.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setZoomItem(d)}
                            className="glass-card group overflow-hidden rounded-2xl p-2.5 text-left transition hover:-translate-y-0.5 hover:border-pink-400"
                          >
                            <img
                              src={resolveImg(d.imageUrl)}
                              alt={`Doodle by ${d.authorName}`}
                              loading="lazy"
                              className="aspect-[600/380] w-full rounded-xl border border-pink-100 bg-white object-contain"
                            />
                            <p className="mt-2 truncate px-1 text-xs font-bold text-pink-600">
                              🐾 {d.authorName}
                            </p>
                          </button>
                        ))}
                      </div>

                      {totalPages > 1 && (
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                          <p className="text-xs font-semibold text-meekor-ink/60">
                            แสดง {(startIdx + 1).toLocaleString()}–
                            {Math.min(doodles.length, startIdx + DOODLES_PER_PAGE).toLocaleString()}{' '}
                            จาก {doodles.length.toLocaleString()} ภาพ (หน้า {safePage} /{' '}
                            {totalPages})
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={safePage <= 1}
                              onClick={() => {
                                playClick();
                                setGalleryPage(safePage - 1);
                              }}
                              className="rounded-full border border-pink-200 bg-white px-3.5 py-1.5 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                            >
                              ← ก่อนหน้า
                            </button>
                            {pages.map((p, idx) =>
                              p === '...' ? (
                                <span
                                  key={`dots-${idx}`}
                                  className="px-1 text-xs text-meekor-ink/40"
                                >
                                  ...
                                </span>
                              ) : (
                                <button
                                  key={p}
                                  type="button"
                                  onClick={() => {
                                    playClick();
                                    setGalleryPage(p);
                                  }}
                                  className={`h-8 min-w-[32px] rounded-full px-2.5 text-xs font-extrabold transition ${
                                    p === safePage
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
                              disabled={safePage >= totalPages}
                              onClick={() => {
                                playClick();
                                setGalleryPage(safePage + 1);
                              }}
                              className="rounded-full border border-pink-200 bg-white px-3.5 py-1.5 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                            >
                              ถัดไป →
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()
              )}
            </>
          )}
        </section>

        {zoomItem && (
          <div
            onClick={() => setZoomItem(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/40 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl rounded-3xl border-2 border-pink-300 bg-white p-5 shadow-neon-pink"
            >
              <button
                type="button"
                onClick={() => setZoomItem(null)}
                className="absolute right-4 top-4 rounded-full bg-pink-100 p-2 text-pink-600"
              >
                <X className="h-4 w-4" />
              </button>
              <img
                src={resolveImg(zoomItem.imageUrl)}
                alt={zoomItem.authorName}
                className="w-full rounded-2xl border border-pink-100 bg-white"
              />
              <p className="mt-3 text-center text-base font-extrabold text-pink-700">
                🎨 ผลงานโดย 🐾 {zoomItem.authorName}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playShutter();
                    downloadDoodle(zoomItem.imageUrl, zoomItem.authorName, false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-4 py-2 text-xs font-bold text-pink-700 hover:bg-pink-50"
                >
                  <Download className="h-3.5 w-3.5" /> โหลดเฉพาะภาพ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playShutter();
                    downloadDoodle(zoomItem.imageUrl, zoomItem.authorName, true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-4 py-2 text-xs font-bold text-purple-700 hover:bg-purple-100"
                >
                  <ImageDown className="h-3.5 w-3.5" /> โหลดภาพ + ชื่อคนวาด
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
