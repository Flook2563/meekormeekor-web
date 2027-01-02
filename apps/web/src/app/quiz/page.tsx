'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Flame, Trophy, Clock, CheckCircle2, XCircle, Lock, Sparkles } from 'lucide-react';
import {
  QUIZ_OPTION_STYLES,
  type LiveQuizStatePublic,
  type PlayerQuizStatus
} from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { AdminStageButton } from '@/components/AdminStageButton';
import { useApp } from '@/context/AppContext';
import { BRAND } from '@/lib/brand';
import { API_URL } from '@/lib/api';
import { playClick } from '@/lib/sfx';

function resolveImg(url?: string | null) {
  if (!url) return '';
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

function QuizPlayerContent() {
  const searchParams = useSearchParams();
  const { guest, settings, socket, setGuestName } = useApp();

  const [quizState, setQuizState] = useState<LiveQuizStatePublic | null>(null);
  const [playerStatus, setPlayerStatus] = useState<PlayerQuizStatus | null>(null);
  const [pinInput, setPinInput] = useState(searchParams.get('pin') ?? '');
  const [quickName, setQuickName] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);
  const [openAnswerInput, setOpenAnswerInput] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());
  const [clockOffsetMs, setClockOffsetMs] = useState(0);

  useEffect(() => {
    setOpenAnswerInput('');
  }, [quizState?.questionIndex]);

  useEffect(() => {
    if (!socket) return;
    socket.emit('quiz:subscribe');

    const onState = (state: LiveQuizStatePublic) => {
      setQuizState(state);
      setClockOffsetMs(state.serverTime - Date.now());
    };
    const onStats = (stats: { playerCount: number; answeredCount: number; serverTime: number }) => {
      setQuizState((prev) =>
        prev
          ? { ...prev, playerCount: stats.playerCount, answeredCount: stats.answeredCount }
          : prev
      );
    };
    const onPlayer = (status: PlayerQuizStatus) => {
      setPlayerStatus(status);
    };

    socket.on('quiz:state', onState);
    socket.on('quiz:stats', onStats);
    socket.on('quiz:playerStatus', onPlayer);

    return () => {
      socket.off('quiz:state', onState);
      socket.off('quiz:stats', onStats);
      socket.off('quiz:playerStatus', onPlayer);
    };
  }, [socket]);

  useEffect(() => {
    if (quizState?.phase !== 'QUESTION') return;
    const t = setInterval(() => setNowMs(Date.now()), 100);
    return () => clearInterval(t);
  }, [quizState?.phase]);

  const remainingSec = useMemo(() => {
    if (!quizState?.questionEndsAt) return 0;
    const serverNow = nowMs + clockOffsetMs;
    return Math.max(0, Math.ceil((quizState.questionEndsAt - serverNow) / 1000));
  }, [quizState?.questionEndsAt, nowMs, clockOffsetMs]);

  async function handleJoin(e?: React.FormEvent) {
    e?.preventDefault();
    if (!socket) return;
    setJoinError('');
    setJoining(true);
    try {
      let activeGuest = guest;
      if (!activeGuest) {
        if (!quickName.trim()) {
          setJoinError('กรุณาตั้งชื่อเล่นก่อนเข้าร่วม');
          setJoining(false);
          return;
        }
        activeGuest = await setGuestName(quickName.trim());
      }

      socket.emit(
        'quiz:join',
        { pin: pinInput.trim(), guestToken: activeGuest.sessionToken },
        (ack: { ok: boolean; error?: string }) => {
          setJoining(false);
          if (!ack?.ok) {
            setJoinError(ack?.error || 'ไม่สามารถเข้าห้องได้');
          }
        }
      );
    } catch (err) {
      setJoining(false);
      setJoinError((err as Error).message);
    }
  }

  function handleAnswer(optionIndex: number) {
    if (!socket || playerStatus?.hasAnswered || quizState?.phase !== 'QUESTION') return;
    playClick();
    socket.emit('quiz:answer', { optionIndex }, (ack: { ok: boolean; error?: string }) => {
      if (!ack?.ok && ack?.error) setJoinError(ack.error);
    });
  }

  function handleOpenAnswerSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!socket || playerStatus?.hasAnswered || quizState?.phase !== 'QUESTION') return;
    if (!openAnswerInput.trim()) return;
    playClick();
    socket.emit(
      'quiz:answer',
      { answerText: openAnswerInput.trim() },
      (ack: { ok: boolean; error?: string }) => {
        if (!ack?.ok && ack?.error) setJoinError(ack.error);
      }
    );
  }

  return (
    <div className="min-h-screen pb-14">
      <Navbar />

      <main className="mx-auto max-w-2xl px-4 pt-6">
        <div className="mb-4">
          <AdminStageButton href="/stage/quiz" label="เปิด OBS Stage (Quiz)" />
        </div>
        {/* Player Top HUD */}
        {playerStatus?.joined && (
          <div className="glass-card mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-lg">🐾</span>
              <div>
                <p className="text-sm font-bold text-meekor-ink">{guest?.displayName}</p>
                <p className="text-xs text-meekor-pastel/80">
                  อันดับปัจจุบัน:{' '}
                  <strong className="text-meekor-pink">
                    {playerStatus.rank ? `#${playerStatus.rank}` : '-'}
                  </strong>{' '}
                  / {playerStatus.totalPlayers.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {playerStatus.streak >= 2 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-700">
                  <Flame className="h-3.5 w-3.5" /> {playerStatus.streak} Streak
                </span>
              )}
              <div className="rounded-xl bg-meekor-pink/20 px-3 py-1.5 text-right border border-meekor-pink/40">
                <p className="text-[10px] uppercase text-meekor-pastel">คะแนน</p>
                <p className="text-base font-bold text-meekor-ink">
                  {playerStatus.totalScore.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* IDLE state */}
        {(!quizState || quizState.phase === 'IDLE') && (
          <div className="glass-card neon-border rounded-3xl p-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-meekor-pink/20 text-3xl">
              🎮
            </div>
            <h1 className="text-2xl font-bold text-meekor-ink neon-text-pink">
              รอสตรีมเมอร์เปิดห้อง Live Quiz
            </h1>
            <p className="mt-2 text-sm text-meekor-ink/70">
              เมื่อ{BRAND.hostName}กดเปิดห้อง หน้านี้จะอัปเดตให้กดเข้าร่วมได้ทันทีโดยไม่ต้องรีเฟรช!
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/wall"
                className="rounded-xl border border-meekor-purple/50 bg-meekor-purple/15 px-4 py-2 text-xs font-semibold text-meekor-pastel hover:bg-meekor-purple/25"
              >
                ไปเขียน Message Wall รอ
              </Link>
              {settings.recapEnabled ? (
                <Link
                  href="/relationship"
                  className="rounded-xl border border-pink-200 bg-pink-50/80 px-4 py-2 text-xs font-semibold text-meekor-ink/80 hover:bg-pink-100/70"
                >
                  ดูหน้า Relationship 💕
                </Link>
              ) : (
                <Link
                  href="/voice"
                  className="rounded-xl border border-pink-200 bg-pink-50/80 px-4 py-2 text-xs font-semibold text-meekor-ink/80 hover:bg-pink-100/70"
                >
                  ไปอัดเสียงใส่เทปรอ 📼
                </Link>
              )}
            </div>
          </div>
        )}

        {/* JOIN Gate (if quiz active but player hasn't joined) */}
        {quizState && quizState.phase !== 'IDLE' && !playerStatus?.joined && (
          <form
            onSubmit={handleJoin}
            className="glass-card neon-border mx-auto max-w-md space-y-4 rounded-3xl p-6 text-center"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-meekor-kick/15 px-3 py-1 text-xs font-bold text-meekor-kick">
              🔴 LIVE QUIZ OPEN
            </span>
            <h1 className="text-2xl font-bold text-meekor-ink">{quizState.quizTitle}</h1>
            <p className="text-xs text-meekor-ink/70">
              มีคนดูเข้าห้องแล้ว {quizState.playerCount.toLocaleString()} คน
            </p>

            {!guest && (
              <div className="text-left">
                <label className="mb-1 block text-xs font-semibold text-meekor-pastel">
                  ชื่อเล่นของคุณ
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="ตั้งชื่อเล่นของคุณ..."
                  className="w-full rounded-xl border border-meekor-pink/40 bg-meekor-bg px-4 py-2.5 text-sm text-meekor-ink focus:border-meekor-pink focus:outline-none"
                  required
                />
              </div>
            )}

            {quizState.pinEnabled && (
              <div className="text-left">
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-meekor-pastel">
                  <Lock className="h-3.5 w-3.5" /> รหัสห้อง (Room PIN จากหน้าจอไลฟ์)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="กรอกเลข 4 หลัก..."
                  className="w-full rounded-xl border border-meekor-purple/50 bg-meekor-bg px-4 py-3 text-center text-2xl font-bold tracking-[0.35em] text-meekor-ink focus:border-meekor-pink focus:outline-none"
                  required
                />
              </div>
            )}

            {joinError && <p className="text-xs font-medium text-rose-400">{joinError}</p>}

            <button
              type="submit"
              disabled={joining}
              className="w-full rounded-2xl bg-gradient-to-r from-meekor-pink to-meekor-purple py-3.5 text-base font-bold text-white shadow-neon-pink transition hover:brightness-110 disabled:opacity-50"
            >
              {joining ? 'กำลังเข้าห้อง...' : 'เข้าร่วม Live Quiz! 🐻'}
            </button>
          </form>
        )}

        {/* LOBBY Waiting Screen */}
        {quizState?.phase === 'LOBBY' && playerStatus?.joined && (
          <div className="glass-card neon-border rounded-3xl p-8 text-center">
            <p className="text-sm font-semibold text-meekor-kick">✅ เข้าห้องสำเร็จแล้ว!</p>
            <h2 className="mt-2 text-2xl font-bold text-meekor-ink">{quizState.quizTitle}</h2>
            <p className="mt-3 text-sm text-meekor-ink/75">
              เตรียมนิ้วให้พร้อม! ตอบไวได้โบนัสคะแนนเพิ่ม • รอ{BRAND.hostName}กดเริ่มข้อที่ 1
            </p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-2xl border border-meekor-pink/30 bg-meekor-surface2 px-5 py-3 text-sm text-meekor-pastel">
              <span>👥 ผู้เล่นในห้องตอนนี้:</span>
              <strong className="text-lg text-meekor-ink">
                {quizState.playerCount.toLocaleString()}
              </strong>
            </div>
          </div>
        )}

        {/* QUESTION Active Screen */}
        {quizState?.phase === 'QUESTION' && playerStatus?.joined && quizState.currentQuestion && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-semibold text-meekor-pastel">
              <span>
                ข้อที่ {quizState.questionIndex + 1} / {quizState.totalQuestions}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-meekor-pink/20 px-3 py-1 text-sm font-bold text-white border border-meekor-pink/50">
                <Clock className="h-4 w-4 text-meekor-pink" /> {remainingSec}s
              </span>
            </div>

            <div className="glass-card neon-border rounded-3xl p-5 sm:p-6">
              <h2 className="text-lg font-bold leading-snug text-meekor-ink sm:text-xl">
                {quizState.currentQuestion.questionText}
              </h2>
              {quizState.currentQuestion.imageUrl && (
                <img
                  src={resolveImg(quizState.currentQuestion.imageUrl)}
                  alt="question"
                  className="mt-4 max-h-56 w-full rounded-2xl object-contain bg-pink-50"
                />
              )}
            </div>

            {playerStatus.hasAnswered ? (
              <div className="glass-card rounded-3xl p-8 text-center border border-meekor-purple/40">
                <Sparkles className="mx-auto h-10 w-10 text-meekor-pink animate-pulse" />
                <h3 className="mt-3 text-xl font-bold text-meekor-ink">ส่งคำตอบเรียบร้อย!</h3>
                {playerStatus.submittedText && (
                  <p className="mt-2 inline-block rounded-2xl bg-pink-50 border border-pink-200 px-4 py-2 text-sm font-bold text-pink-700">
                    “{playerStatus.submittedText}”
                  </p>
                )}
                <p className="mt-2 text-sm text-meekor-ink/70">
                  รอลุ้นขึ้นจอพร้อมเพื่อนๆ อีก {quizState.answeredCount.toLocaleString()} คน...
                </p>
              </div>
            ) : quizState.currentQuestion.questionType === 'OPEN_TEXT' ||
              quizState.currentQuestion.questionType === 'OPEN_JUDGE' ? (
              <form
                onSubmit={handleOpenAnswerSubmit}
                className="glass-card neon-border rounded-3xl p-6 space-y-3"
              >
                <p className="text-xs font-bold text-purple-600">
                  {quizState.currentQuestion.questionType === 'OPEN_JUDGE'
                    ? '🧑‍⚖️ คำถามปลายเปิด — พิมพ์คำตอบที่คิดว่าใช่เลย! หมดเวลาแล้วสตรีมเมอร์จะกดตรวจให้คะแนนสดๆ'
                    : '💬 คำถามปลายเปิดสายฮา — พิมพ์คำตอบส่งทันเวลารับคะแนนโบนัสทุกคน!'}
                </p>
                <input
                  type="text"
                  maxLength={100}
                  autoFocus
                  value={openAnswerInput}
                  onChange={(e) => setOpenAnswerInput(e.target.value)}
                  placeholder="พิมพ์คำตอบฮาๆ ของคุณที่นี่..."
                  className="w-full rounded-2xl border-2 border-pink-300 bg-white px-4 py-3.5 text-base font-semibold text-meekor-ink placeholder:text-pink-300 focus:border-pink-500 focus:outline-none"
                  required
                />
                <button
                  type="submit"
                  className="w-full rounded-2xl bg-gradient-to-r from-pink-400 to-purple-500 py-3.5 text-base font-extrabold text-white shadow-neon-pink transition hover:brightness-105 active:scale-95"
                >
                  ส่งคำตอบเลย! ✨
                </button>
              </form>
            ) : quizState.currentQuestion.questionType === 'YES_NO' ? (
              <div className="grid grid-cols-2 gap-4">
                {quizState.currentQuestion.options.slice(0, 2).map((opt, idx) => {
                  const isYes = idx === 0;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleAnswer(idx)}
                      className={`group flex min-h-[140px] flex-col items-center justify-center gap-3 rounded-3xl border-2 p-5 text-center transition active:scale-95 ${
                        isYes
                          ? 'border-emerald-400 bg-gradient-to-br from-emerald-50 to-teal-100/80 text-emerald-900 shadow-sm hover:border-emerald-500 hover:shadow-md'
                          : 'border-rose-400 bg-gradient-to-br from-rose-50 to-pink-100/80 text-rose-900 shadow-sm hover:border-rose-500 hover:shadow-md'
                      }`}
                    >
                      <span
                        className={`flex h-14 w-14 items-center justify-center rounded-2xl text-3xl font-black text-white shadow-md transition group-hover:scale-110 ${
                          isYes ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      >
                        {isYes ? '✓' : '✕'}
                      </span>
                      <span className="text-base font-extrabold leading-snug sm:text-xl">
                        {opt}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {quizState.currentQuestion.options.map((opt, idx) => {
                  const style = QUIZ_OPTION_STYLES[idx % QUIZ_OPTION_STYLES.length];
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleAnswer(idx)}
                      style={{
                        borderColor: `${style.color}99`,
                        backgroundColor: `${style.color}22`
                      }}
                      className="flex min-h-[76px] items-center gap-3 rounded-2xl border-2 p-4 text-left text-meekor-ink transition active:scale-95 hover:brightness-125"
                    >
                      <span
                        style={{ backgroundColor: style.color }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-extrabold text-black"
                      >
                        {style.label}
                      </span>
                      <span className="text-sm font-semibold leading-snug sm:text-base">{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* REVEAL Screen */}
        {quizState?.phase === 'REVEAL' && playerStatus?.joined && (
          <div className="glass-card neon-border rounded-3xl p-8 text-center">
            {quizState.currentQuestion?.questionType === 'YES_NO' && quizState.correctIndex === -1 ? (
              <>
                {playerStatus.lastCorrect ? (
                  <>
                    <Sparkles className="mx-auto h-14 w-14 text-emerald-500" />
                    <h2 className="mt-3 text-2xl font-bold text-emerald-700">
                      เลือกฝั่งเรียบร้อย! รับโบนัสไปเลย ⚖️🎉
                    </h2>
                    <p className="mt-2 text-3xl font-extrabold text-meekor-ink neon-text-pink">
                      +{playerStatus.lastScoreDelta.toLocaleString()} คะแนน
                    </p>
                  </>
                ) : (
                  <>
                    <XCircle className="mx-auto h-14 w-14 text-rose-400" />
                    <h2 className="mt-3 text-2xl font-bold text-rose-600">หมดเวลาซะก่อน!</h2>
                    <p className="mt-1 text-xs text-meekor-ink/70">(ข้อเลือกฝั่งไม่ตัด Streak นะ!)</p>
                  </>
                )}
                {(() => {
                  const c0 = quizState.optionCounts[0] ?? 0;
                  const c1 = quizState.optionCounts[1] ?? 0;
                  const tot = Math.max(1, c0 + c1);
                  const p0 = Math.round((c0 / tot) * 100);
                  const p1 = 100 - p0;
                  return (
                    <div className="mt-5 space-y-2 text-left">
                      <div className="flex justify-between text-xs font-extrabold">
                        <span className="text-emerald-700">
                          ✓ {quizState.currentQuestion?.options[0]} ({p0}%)
                        </span>
                        <span className="text-rose-700">
                          ✕ {quizState.currentQuestion?.options[1]} ({p1}%)
                        </span>
                      </div>
                      <div className="flex h-5 overflow-hidden rounded-full bg-pink-100">
                        <div
                          style={{ width: `${p0}%` }}
                          className="bg-emerald-500 transition-all duration-500"
                        />
                        <div
                          style={{ width: `${p1}%` }}
                          className="bg-rose-500 transition-all duration-500"
                        />
                      </div>
                    </div>
                  );
                })()}
              </>
            ) : quizState.currentQuestion?.questionType === 'OPEN_TEXT' ? (
              <>
                {playerStatus.lastCorrect ? (
                  <>
                    <Sparkles className="mx-auto h-14 w-14 text-pink-500" />
                    <h2 className="mt-3 text-2xl font-bold text-pink-700">
                      ส่งคำตอบทันเวลา! รับโบนัสไปเลย 🎉
                    </h2>
                    <p className="mt-2 text-3xl font-extrabold text-meekor-ink neon-text-pink">
                      +{playerStatus.lastScoreDelta.toLocaleString()} คะแนน
                    </p>
                  </>
                ) : (
                  <>
                    <XCircle className="mx-auto h-14 w-14 text-rose-400" />
                    <h2 className="mt-3 text-2xl font-bold text-rose-600">หมดเวลาซะก่อน!</h2>
                    <p className="mt-1 text-xs text-meekor-ink/70">
                      (ข้อปลายเปิดไม่ตัด Streak ของคุณนะ!)
                    </p>
                  </>
                )}

                {quizState.openTextAnswers && quizState.openTextAnswers.length > 0 && (
                  <div className="mt-6 text-left space-y-2">
                    <p className="text-center text-xs font-extrabold text-purple-600">
                      💬 คำตอบฮาๆ ที่สุ่มขึ้นจอไลฟ์
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {quizState.openTextAnswers.map((ans, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl border border-pink-200 bg-pink-50/70 px-3.5 py-2.5"
                        >
                          <p className="text-sm font-bold text-meekor-ink">“{ans.text}”</p>
                          <p className="mt-1 text-[11px] font-semibold text-pink-600">
                            — {ans.authorName}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : quizState.currentQuestion?.questionType === 'OPEN_JUDGE' ? (
              <>
                {playerStatus.lastCorrect === null ? (
                  <>
                    <Sparkles className="mx-auto h-14 w-14 text-amber-500 animate-pulse" />
                    <h2 className="mt-3 text-2xl font-bold text-amber-700">
                      กำลังรอสตรีมเมอร์กดตรวจคำตอบ... 🧑‍⚖️
                    </h2>
                    {playerStatus.submittedText && (
                      <p className="mt-2 inline-block rounded-2xl border border-pink-200 bg-pink-50 px-4 py-2 text-sm font-bold text-pink-700">
                        คำตอบของคุณ: “{playerStatus.submittedText}”
                      </p>
                    )}
                  </>
                ) : playerStatus.lastCorrect ? (
                  <>
                    <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
                    <h2 className="mt-3 text-2xl font-bold text-emerald-700">
                      สตรีมเมอร์กดให้ถูก! 🎉
                    </h2>
                    <p className="mt-2 text-3xl font-extrabold text-meekor-ink neon-text-pink">
                      +{playerStatus.lastScoreDelta.toLocaleString()} คะแนน
                    </p>
                  </>
                ) : (
                  <>
                    <XCircle className="mx-auto h-14 w-14 text-rose-400" />
                    <h2 className="mt-3 text-2xl font-bold text-rose-600">
                      {playerStatus.hasAnswered ? 'เสียดายจัง รอบนี้ไม่ได้คะแนน!' : 'หมดเวลาซะก่อน!'}
                    </h2>
                  </>
                )}

                {quizState.openAnswerGroups && quizState.openAnswerGroups.length > 0 && (
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {quizState.openAnswerGroups.slice(0, 8).map((g) => (
                      <span
                        key={g.key}
                        className={`rounded-full border px-3 py-1 text-xs font-bold ${
                          g.approved
                            ? 'border-emerald-400 bg-emerald-100 text-emerald-800'
                            : 'border-pink-200 bg-pink-50 text-meekor-ink/70'
                        }`}
                      >
                        {g.approved ? '✅ ' : ''}
                        {g.label} ({g.count})
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : playerStatus.lastCorrect ? (
              <>
                <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-400" />
                <h2 className="mt-3 text-2xl font-bold text-emerald-700">ถูกต้อง! เก่งมาก 🎉</h2>
                <p className="mt-2 text-3xl font-extrabold text-meekor-ink neon-text-pink">
                  +{playerStatus.lastScoreDelta.toLocaleString()} คะแนน
                </p>
              </>
            ) : (
              <>
                <XCircle className="mx-auto h-14 w-14 text-rose-400" />
                <h2 className="mt-3 text-2xl font-bold text-rose-600">
                  {playerStatus.hasAnswered ? 'เสียดายจัง ตอบผิด!' : 'หมดเวลาซะก่อน!'}
                </h2>
                <p className="mt-2 text-sm text-meekor-ink/75">
                  คำตอบที่ถูกคือ:{' '}
                  <strong className="text-emerald-700">
                    {quizState.currentQuestion && quizState.correctIndex !== null
                      ? quizState.currentQuestion.options[quizState.correctIndex]
                      : '-'}
                  </strong>
                </p>
              </>
            )}
            <div className="mt-6 rounded-2xl bg-pink-50/80 p-4 text-sm text-meekor-ink/80">
              คะแนนรวม: <strong className="text-meekor-ink">{playerStatus.totalScore.toLocaleString()}</strong>{' '}
              • อันดับของคุณ:{' '}
              <strong className="text-meekor-pink">
                #{playerStatus.rank ?? '-'} / {playerStatus.totalPlayers.toLocaleString()}
              </strong>
            </div>
          </div>
        )}

        {/* LEADERBOARD / FINISHED Screen */}
        {(quizState?.phase === 'LEADERBOARD' || quizState?.phase === 'FINISHED') &&
          playerStatus?.joined && (
            <div className="space-y-4">
              <div className="glass-card neon-border rounded-3xl p-6 text-center">
                <Trophy className="mx-auto h-12 w-12 text-amber-400" />
                <h2 className="mt-2 text-2xl font-bold text-meekor-ink">
                  {quizState.phase === 'FINISHED' ? 'จบเกมแล้ว! สรุปอันดับของคุณ' : 'ตารางคะแนนล่าสุด'}
                </h2>
                <p className="mt-2 text-4xl font-extrabold text-meekor-pink neon-text-pink">
                  #{playerStatus.rank ?? '-'}
                </p>
                <p className="text-sm text-meekor-ink/75">
                  จากผู้เล่นทั้งหมด {playerStatus.totalPlayers.toLocaleString()} คน • คะแนนรวม{' '}
                  {playerStatus.totalScore.toLocaleString()}
                </p>

                {quizState.phase === 'FINISHED' && (
                  <Link
                    href="/card"
                    className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-meekor-pink to-meekor-purple px-6 py-3 text-sm font-bold text-white shadow-neon-pink"
                  >
                    ✨ รับการ์ดที่ระลึกพร้อมอันดับของคุณ
                  </Link>
                )}
              </div>

              {quizState.leaderboard.length > 0 && (
                <div className="glass-card rounded-3xl p-5">
                  <h3 className="mb-3 text-sm font-bold text-meekor-pastel">🏆 Top 5 บนกระดาน</h3>
                  <div className="space-y-2">
                    {quizState.leaderboard.slice(0, 5).map((entry) => (
                      <div
                        key={entry.guestId}
                        className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-sm ${
                          entry.guestId === guest?.id
                            ? 'border border-meekor-pink bg-meekor-pink/20'
                            : 'bg-pink-50/70'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 font-bold text-meekor-pastel">#{entry.rank}</span>
                          <span className="font-semibold text-meekor-ink">{entry.displayName}</span>
                        </div>
                        <span className="font-bold text-meekor-pink">
                          {entry.score.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
      </main>
    </div>
  );
}

export default function QuizPlayerPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-meekor-ink/70">กำลังโหลดห้อง Quiz...</div>}>
      <QuizPlayerContent />
    </Suspense>
  );
}
