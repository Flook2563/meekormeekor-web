'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { toPng } from 'html-to-image';
import confetti from 'canvas-confetti';
import { Download, Sparkles, Trophy, Wand2, Gift, Heart } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { playShake, playVictory } from '@/lib/sfx';

interface QuizSummary {
  quizTitle: string;
  score: number;
  rank: number;
  correctCount: number;
  maxStreak: number;
  totalPlayers: number;
}

interface SavedSouvenirCard {
  note: string;
  serialNo: string;
  createdAt: string;
}

type CardStage = 'SEALED' | 'CRAFTING' | 'REVEALED';

function getStorageKey(guestId: string) {
  return `meekor_souvenir_card_${guestId}`;
}

export default function SouvenirCardPage() {
  const { guest, settings } = useApp();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [quizSummary, setQuizSummary] = useState<QuizSummary | null>(null);
  const [downloading, setDownloading] = useState(false);

  const [savedCard, setSavedCard] = useState<SavedSouvenirCard | null>(null);
  const [stage, setStage] = useState<CardStage>('SEALED');
  const [craftingStep, setCraftingStep] = useState(0);
  const [justRevealed, setJustRevealed] = useState(false);

  const notesPool =
    settings.streamerThankYouNotes && settings.streamerThankYouNotes.length > 0
      ? settings.streamerThankYouNotes
      : [settings.streamerThankYouNote];

  // Load previously generated card for this guest if it exists
  useEffect(() => {
    if (!guest?.id) {
      setSavedCard(null);
      setStage('SEALED');
      return;
    }
    try {
      const raw = localStorage.getItem(getStorageKey(guest.id));
      if (raw) {
        const parsed = JSON.parse(raw) as SavedSouvenirCard;
        if (parsed?.note) {
          setSavedCard(parsed);
          setStage('REVEALED');
          setJustRevealed(false);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    setSavedCard(null);
    setStage('SEALED');
  }, [guest?.id]);

  useEffect(() => {
    if (!guest?.sessionToken) return;
    apiFetch<{ latestQuiz: QuizSummary | null }>('/api/guest/me', {
      guestToken: guest.sessionToken
    })
      .then((data) => setQuizSummary(data.latestQuiz))
      .catch(() => {});
  }, [guest?.sessionToken]);

  function handleCreateCard() {
    if (!guest?.id || stage !== 'SEALED') return;
    setStage('CRAFTING');
    setCraftingStep(0);
    playShake();
    const shakeLoop = setInterval(() => playShake(), 360);

    const t1 = setTimeout(() => setCraftingStep(1), 850);
    const t2 = setTimeout(() => setCraftingStep(2), 1650);
    const t3 = setTimeout(() => {
      clearInterval(shakeLoop);
      const pickedNote =
        notesPool[Math.floor(Math.random() * notesPool.length)] ?? settings.streamerThankYouNote;
      const serialNum = String(Math.floor(1000 + Math.random() * 9000));
      const newCard: SavedSouvenirCard = {
        note: pickedNote,
        serialNo: `LM-2026-${serialNum}`,
        createdAt: new Date().toISOString()
      };

      try {
        localStorage.setItem(getStorageKey(guest.id), JSON.stringify(newCard));
      } catch {
        // ignore
      }

      setSavedCard(newCard);
      setJustRevealed(true);
      setStage('REVEALED');
      playVictory();

      confetti({
        particleCount: 95,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#F472B6', '#FBCFE8', '#C084FC', '#FDE68A', '#FFFFFF']
      });
    }, 2400);

    return () => {
      clearInterval(shakeLoop);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }

  async function handleDownload() {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
      const link = document.createElement('a');
      link.download = `meekormeekor-2026-${guest?.displayName || 'viewer'}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  }

  const craftingMessages = [
    'กำลังแกะซองการ์ดที่ระลึก... 💌',
    'กำลังสุ่มข้อความลับจากพี่ไมเนอร์... 🐻✨',
    'กำลังประทับตรา Official Meekor Pass... 💖'
  ];

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-2xl px-4 pt-8 space-y-6 text-center">
        <div>
          <h1 className="text-3xl font-extrabold text-pink-700">
            🪪 การ์ดที่ระลึกส่งท้ายปี 2026
          </h1>
          <p className="mt-1 text-sm text-meekor-ink/75">
            {stage === 'REVEALED'
              ? 'การ์ดสุดพิเศษของคุณพร้อมแล้ว! กดบันทึกรูปไปแชร์ลง X / IG Story ได้เลย'
              : 'ของขวัญชิ้นพิเศษจาก MeekorMeekor สำหรับชาวแชททุกคน 1 คน 1 ใบเท่านั้น!'}
          </p>
        </div>

        {!guest ? (
          <div className="glass-card rounded-3xl p-8">
            <p className="text-sm text-meekor-ink/80">ตั้งชื่อเล่นก่อนรับการ์ดที่ระลึกนะ 🐻</p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-5 py-2.5 text-sm font-bold text-white shadow-neon-pink"
            >
              ไปตั้งชื่อที่หน้าแรก
            </Link>
          </div>
        ) : stage === 'SEALED' ? (
          /* Stage 1: Mystery Sealed Card Pack */
          <div className="flex justify-center pt-2">
            <div className="glass-card neon-border relative w-full max-w-md overflow-hidden rounded-[2rem] p-8 text-center">
              <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-pink-200/70 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-10 -left-10 h-44 w-44 rounded-full bg-purple-200/60 blur-3xl" />

              <div className="relative z-10 flex flex-col items-center space-y-5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-[11px] font-bold text-pink-600">
                  <Sparkles className="h-3.5 w-3.5" /> SPECIAL YEAR-END GIFT
                </span>

                {/* Floating Cute Sealed Envelope Graphic */}
                <div className="animate-envelope-float relative flex h-40 w-40 items-center justify-center rounded-[2rem] border-2 border-pink-300 bg-gradient-to-br from-pink-100 via-white to-purple-100 shadow-neon-pink">
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-rose-400 text-white shadow-md">
                      <Gift className="h-9 w-9" />
                    </div>
                    <span className="text-xs font-extrabold tracking-widest text-pink-500">
                      FOR {guest.displayName.slice(0, 12).toUpperCase()}
                    </span>
                  </div>
                  <Heart className="absolute -right-2 -top-2 h-7 w-7 fill-pink-400 text-pink-400 drop-shadow" />
                  <Sparkles className="absolute -bottom-2 -left-2 h-6 w-6 text-amber-400" />
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-2xl font-extrabold text-pink-700">
                    ซองการ์ดที่ระลึกของคุณมาถึงแล้ว 💌
                  </h2>
                  <p className="text-xs leading-relaxed text-meekor-ink/75">
                    ข้างในมีข้อความลับจากพี่ไมเนอร์ซ่อนอยู่ 1 ข้อความ
                    <br />
                    สำหรับคุณ <strong className="text-pink-600">{guest.displayName}</strong> โดยเฉพาะ!
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCreateCard}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-400 via-rose-400 to-purple-400 px-6 py-4 text-base font-bold text-white shadow-neon-pink transition hover:scale-[1.02] hover:brightness-105 active:scale-95"
                >
                  <Wand2 className="h-5 w-5" />
                  แกะซองสร้างการ์ดของคุณ ✨
                </button>
              </div>
            </div>
          </div>
        ) : stage === 'CRAFTING' ? (
          /* Stage 2: Crafting / Unboxing Animation */
          <div className="flex justify-center pt-4">
            <div className="glass-card neon-border relative flex w-full max-w-md flex-col items-center justify-center overflow-hidden rounded-[2rem] px-8 py-14 text-center">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-pink-100/60 via-white/40 to-purple-100/60 animate-pulse" />

              <div className="relative z-10 flex flex-col items-center space-y-6">
                <div className="animate-card-shake flex h-36 w-36 items-center justify-center rounded-3xl border-2 border-pink-300 bg-gradient-to-br from-pink-400 to-purple-400 text-white shadow-neon-pink">
                  <Sparkles className="h-14 w-14 animate-spin" style={{ animationDuration: '2.5s' }} />
                </div>

                <div className="space-y-2">
                  <p className="text-lg font-extrabold text-pink-700">
                    {craftingMessages[craftingStep]}
                  </p>
                  <div className="mx-auto h-2 w-56 overflow-hidden rounded-full bg-pink-100">
                    <div
                      style={{ width: `${(craftingStep + 1) * 33.3}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-pink-400 to-purple-400 transition-all duration-700"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Stage 3: Revealed & Persisted Souvenir Card */
          savedCard && (
            <>
              <div className={`flex justify-center ${justRevealed ? 'animate-card-reveal' : ''}`}>
                <div
                  ref={cardRef}
                  className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-pink-300 bg-gradient-to-br from-[#FFF0F6] via-[#FFFFFF] to-[#F5E8FF] p-7 text-left shadow-neon-pink"
                >
                  <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-pink-200/70 blur-2xl" />
                  <div className="pointer-events-none absolute -bottom-10 -left-10 h-40 w-40 rounded-full bg-purple-200/60 blur-2xl" />

                  <div className="relative z-10 space-y-5">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full border border-pink-300 bg-pink-100/90 px-3 py-1 text-[11px] font-bold text-pink-700">
                        OFFICIAL MEEKOR PASS • 2026
                      </span>
                      <span className="text-[11px] font-bold text-pink-400">
                        #{savedCard.serialNo}
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-pink-500">ชาวแชท MeekorMeekor</p>
                      <h2 className="mt-1 text-3xl font-extrabold text-pink-700">
                        🐾 {guest.displayName}
                      </h2>
                    </div>

                    <div className="rounded-2xl border border-pink-200 bg-white/85 p-3.5 text-xs font-semibold text-pink-700">
                      🎉 ผู้ร่วมงาน {settings.eventTitle}
                    </div>

                    {quizSummary && (
                      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-pink-200 bg-white/85 p-4 shadow-sm">
                        <div>
                          <p className="text-[11px] text-meekor-ink/60">อันดับ Live Quiz</p>
                          <p className="flex items-center gap-1 text-2xl font-black text-amber-500">
                            <Trophy className="h-5 w-5" /> #{quizSummary.rank}
                          </p>
                          <p className="text-[10px] text-meekor-ink/50">
                            จาก {quizSummary.totalPlayers.toLocaleString()} คน
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-meekor-ink/60">คะแนนรวม</p>
                          <p className="text-2xl font-black text-pink-500">
                            {quizSummary.score.toLocaleString()}
                          </p>
                          <p className="text-[10px] text-meekor-ink/50">
                            ตอบถูก {quizSummary.correctCount} ข้อ
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-3 rounded-2xl border border-pink-200 bg-pink-50/90 p-4">
                      <img
                        src="/images/brand/meekor-icon.jpg"
                        alt="MeekorMeekor"
                        className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-pink-300"
                      />
                      <div>
                        <p className="text-[11px] font-bold text-pink-600">
                          ข้อความพิเศษจากพี่ไมเนอร์ (MeekorMeekor):
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-meekor-ink">
                          “{savedCard.note}”
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 text-[10px] font-medium text-pink-400">
                      <span>Kick & TikTok: MeekorMeekor</span>
                      <span>#MeekorMeekor2026</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-400 to-rose-400 px-8 py-3.5 text-sm font-bold text-white shadow-neon-pink transition hover:brightness-105 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {downloading ? 'กำลังสร้างรูปการ์ด...' : 'บันทึกรูปการ์ดของคุณ (PNG)'}
                </button>
                <p className="text-[11px] text-meekor-ink/55">
                  การ์ดใบนี้ถูกบันทึกไว้ให้คุณแล้ว กลับมาเปิดดูเมื่อไหร่ก็จะเป็นใบเดิม ✨
                </p>
              </div>
            </>
          )
        )}
      </main>
    </div>
  );
}
