'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Eraser, Trash2, Send, Palette, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { DoodleItem } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';
import { playClick, playDrawDot, playSendSuccess } from '@/lib/sfx';

const COLORS = [
  { name: 'ชมพู', hex: '#EC4899' },
  { name: 'น้ำตาลหมี', hex: '#78350F' },
  { name: 'ม่วงพาสเทล', hex: '#A855F7' },
  { name: 'ฟ้าสดใส', hex: '#38BDF8' },
  { name: 'เหลืองเป็ด', hex: '#FACC15' },
  { name: 'เขียวมิ้นต์', hex: '#10B981' },
  { name: 'ดำ', hex: '#1F2937' }
];

function resolveImg(url: string) {
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

export default function DoodleBoardPage() {
  const { guest, socket } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);

  const [color, setColor] = useState('#EC4899');
  const [isEraser, setIsEraser] = useState(false);
  const [brushSize, setBrushSize] = useState(5);
  const [doodles, setDoodles] = useState<DoodleItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [zoomItem, setZoomItem] = useState<DoodleItem | null>(null);

  useEffect(() => {
    clearCanvas();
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

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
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
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPoint(e);
    lastPosRef.current = pt;
    playDrawDot(brushSize);

    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.fillStyle = isEraser ? '#FFFFFF' : color;
    ctx.arc(pt.x, pt.y, (isEraser ? brushSize * 2.5 : brushSize) / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !lastPosRef.current) return;
    const pt = getPoint(e);

    ctx.beginPath();
    ctx.strokeStyle = isEraser ? '#FFFFFF' : color;
    ctx.lineWidth = isEraser ? brushSize * 2.5 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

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
      clearCanvas();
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
      <main className="mx-auto max-w-5xl px-4 pt-8 space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold text-pink-700">
            🎨 กระดานวาดรูปให้พี่ไมเนอร์
          </h1>
          <p className="text-sm text-meekor-ink/75">
            วาดหน้าพี่ไมเนอร์ น้องแมว หรือลูกหมีส่งขึ้นบอร์ดให้คนทั้งไลฟ์ดูกัน!
          </p>
        </div>

        {/* Drawing Pad */}
        <section className="glass-card neon-border mx-auto max-w-2xl rounded-3xl p-5 sm:p-6 space-y-4">
          {!guest ? (
            <div className="py-6 text-center">
              <p className="text-sm text-meekor-ink/80">ตั้งชื่อเล่นลูกหมีก่อนวาดรูปนะ 🐻</p>
              <Link
                href="/"
                className="mt-3 inline-block rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2 text-xs font-bold text-white"
              >
                ไปตั้งชื่อที่หน้าแรก
              </Link>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Palette className="h-4 w-4 text-pink-500 mr-1" />
                  {COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      onClick={() => {
                        playClick();
                        setColor(c.hex);
                        setIsEraser(false);
                      }}
                      style={{ backgroundColor: c.hex }}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        !isEraser && color === c.hex
                          ? 'scale-110 border-meekor-ink ring-2 ring-pink-300'
                          : 'border-white shadow-sm'
                      }`}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setIsEraser((v) => !v);
                    }}
                    className={`ml-1 inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold ${
                      isEraser
                        ? 'border-pink-400 bg-pink-100 text-pink-700'
                        : 'border-pink-200 bg-white text-meekor-ink/70'
                    }`}
                  >
                    <Eraser className="h-3.5 w-3.5" /> ยางลบ
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {[3, 6, 12].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setBrushSize(sz)}
                      className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                        brushSize === sz
                          ? 'border-pink-400 bg-pink-100'
                          : 'border-pink-200 bg-white'
                      }`}
                    >
                      <span
                        style={{ width: sz + 3, height: sz + 3 }}
                        className="rounded-full bg-meekor-ink"
                      />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> ล้างจอ
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border-2 border-pink-200 bg-white shadow-inner">
                <canvas
                  ref={canvasRef}
                  width={600}
                  height={380}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="block w-full cursor-crosshair touch-none"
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

        {/* Doodle Gallery */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-pink-700">
            🖼️ ผลงานศิลปะของชาวลูกหมี ({doodles.length})
          </h2>
          {doodles.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center text-sm text-meekor-ink/60">
              ยังไม่มีภาพวาดเลย มาเป็นศิลปินคนแรกของบอร์ดกัน! 🎨
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {doodles.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setZoomItem(d)}
                  className="glass-card group overflow-hidden rounded-2xl p-2.5 text-left transition hover:-translate-y-0.5 hover:border-pink-400"
                >
                  <img
                    src={resolveImg(d.imageUrl)}
                    alt={`Doodle by ${d.authorName}`}
                    className="aspect-[600/380] w-full rounded-xl border border-pink-100 bg-white object-contain"
                  />
                  <p className="mt-2 truncate px-1 text-xs font-bold text-pink-600">
                    🐾 {d.authorName}
                  </p>
                </button>
              ))}
            </div>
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
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
