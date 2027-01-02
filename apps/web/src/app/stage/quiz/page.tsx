'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import confetti from 'canvas-confetti';
import { Crown, Users, Clock, CheckCircle2, Volume2, VolumeX } from 'lucide-react';
import { QUIZ_OPTION_STYLES, type LiveQuizStatePublic } from '@meekor/shared';
import { useApp } from '@/context/AppContext';
import { BRAND } from '@/lib/brand';
import { API_URL } from '@/lib/api';
import { playLeaderboard, playReveal, playTick, playVictory } from '@/lib/sfx';

function resolveImg(url?: string | null) {
  if (!url) return '';
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

export default function QuizStageOBSPage() {
  const { socket } = useApp();
  const [state, setState] = useState<LiveQuizStatePublic | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [siteOrigin, setSiteOrigin] = useState('http://localhost:3000');
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const lastPhaseRef = useRef<string>('IDLE');
  const lastTickSecRef = useRef<number>(-1);
  const sfxRef = useRef<boolean>(true);
  sfxRef.current = sfxEnabled;

  useEffect(() => {
    setSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL || window.location.origin);
  }, []);

  useEffect(() => {
    if (!socket) return;
    socket.emit('quiz:subscribe');

    const onState = (next: LiveQuizStatePublic) => {
      setState(next);
      setClockOffsetMs(next.serverTime - Date.now());
      if (next.phase !== lastPhaseRef.current) {
        lastPhaseRef.current = next.phase;
        lastTickSecRef.current = -1;
        if (sfxRef.current) {
          if (next.phase === 'REVEAL') playReveal();
          else if (next.phase === 'LEADERBOARD') playLeaderboard();
          else if (next.phase === 'FINISHED') playVictory();
        }
        if (next.phase === 'FINISHED') {
          confetti({ particleCount: 140, spread: 90, origin: { y: 0.6 } });
        }
      }
    };
    const onStats = (stats: { playerCount: number; answeredCount: number }) => {
      setState((prev) =>
        prev ? { ...prev, playerCount: stats.playerCount, answeredCount: stats.answeredCount } : prev
      );
    };

    socket.on('quiz:state', onState);
    socket.on('quiz:stats', onStats);
    return () => {
      socket.off('quiz:state', onState);
      socket.off('quiz:stats', onStats);
    };
  }, [socket]);

  useEffect(() => {
    if (state?.phase !== 'QUESTION') return;
    const t = setInterval(() => setNowMs(Date.now()), 100);
    return () => clearInterval(t);
  }, [state?.phase]);

  const remainingSec = useMemo(() => {
    if (!state?.questionEndsAt) return 0;
    return Math.max(0, Math.ceil((state.questionEndsAt - (nowMs + clockOffsetMs)) / 1000));
  }, [state?.questionEndsAt, nowMs, clockOffsetMs]);

  useEffect(() => {
    if (state?.phase !== 'QUESTION' || !sfxEnabled) return;
    if (remainingSec > 0 && remainingSec <= 5 && remainingSec !== lastTickSecRef.current) {
      lastTickSecRef.current = remainingSec;
      playTick(remainingSec <= 2);
    }
  }, [state?.phase, remainingSec, sfxEnabled]);

  const joinUrl = state?.pinEnabled && state.roomPin
    ? `${siteOrigin}/quiz?pin=${state.roomPin}`
    : `${siteOrigin}/quiz`;

  return (
    <div className="flex min-h-screen flex-col justify-between p-6 sm:p-10">
      {/* Stage Header */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src={BRAND.avatar}
            alt={BRAND.name}
            className="h-12 w-12 rounded-2xl object-cover ring-2 ring-meekor-pink/70 shadow-neon-pink"
          />
          <div>
            <h1 className="text-2xl font-bold text-meekor-ink neon-text-pink">
              {BRAND.name} Live Quiz
            </h1>
            <p className="text-sm text-meekor-pastel">{BRAND.name} Community • Year-End 2026</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setSfxEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-2xl border px-4 py-2.5 text-xs font-bold transition ${
              sfxEnabled
                ? 'border-pink-300 bg-pink-50 text-pink-700'
                : 'border-pink-200 bg-white text-meekor-ink/50'
            }`}
          >
            {sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            เสียง SFX: {sfxEnabled ? 'ON' : 'OFF'}
          </button>
          {state?.pinEnabled && state.roomPin && (
            <div className="rounded-2xl border border-meekor-purple/60 bg-meekor-surface px-5 py-2 text-center shadow-neon-purple">
              <p className="text-[11px] uppercase tracking-wider text-meekor-pastel">Room PIN</p>
              <p className="text-2xl font-extrabold tracking-[0.25em] text-meekor-ink">
                {state.roomPin}
              </p>
            </div>
          )}
          <div className="flex items-center gap-2 rounded-2xl border border-meekor-kick/50 bg-meekor-kick/10 px-5 py-3 text-meekor-kick">
            <Users className="h-6 w-6" />
            <span className="text-2xl font-extrabold">
              {(state?.playerCount ?? 0).toLocaleString()}
            </span>
          </div>
        </div>
      </header>

      {/* Main Stage Area */}
      <main className="my-auto py-8">
        {(!state || state.phase === 'IDLE') && (
          <div className="glass-card neon-border mx-auto max-w-3xl rounded-3xl p-12 text-center">
            <p className="text-6xl">🐻✨</p>
            <h2 className="mt-4 text-4xl font-extrabold text-meekor-ink neon-text-pink">
              เตรียมตัวให้พร้อม!
            </h2>
            <p className="mt-3 text-xl text-meekor-pastel">
              รอสตรีมเมอร์เปิดห้อง Live Quiz จากหน้า Admin...
            </p>
          </div>
        )}

        {state?.phase === 'LOBBY' && (
          <div className="glass-card neon-border mx-auto grid max-w-5xl items-center gap-8 rounded-3xl p-10 md:grid-cols-2">
            <div className="space-y-4">
              <span className="inline-block rounded-full bg-meekor-kick/20 px-4 py-1 text-sm font-bold text-meekor-kick">
                🔴 เปิดรับชาวแชทเข้าห้องแล้ว!
              </span>
              <h2 className="text-4xl font-extrabold leading-tight text-meekor-ink neon-text-pink">
                {state.quizTitle}
              </h2>
              <p className="text-lg text-meekor-ink/80">
                สแกน QR Code หรือเข้าเว็บ <strong className="text-meekor-pastel">{siteOrigin}/quiz</strong>
              </p>
              {state.pinEnabled && state.roomPin ? (
                <div className="inline-block rounded-2xl border-2 border-meekor-pink bg-pink-50 px-6 py-4">
                  <p className="text-xs uppercase tracking-widest text-meekor-pastel">
                    กรอกรหัสห้อง (PIN)
                  </p>
                  <p className="text-5xl font-black tracking-[0.25em] text-meekor-ink neon-text-pink">
                    {state.roomPin}
                  </p>
                </div>
              ) : (
                <p className="text-base font-semibold text-meekor-kick">
                  ✨ กดเข้าห้องได้ทันที ไม่ต้องกรอก PIN
                </p>
              )}
            </div>

            <div className="flex flex-col items-center justify-center rounded-3xl bg-white p-6 shadow-neon-pink">
              <QRCodeSVG value={joinUrl} size={240} level="M" />
              <p className="mt-3 text-sm font-bold text-meekor-bg">สแกนเพื่อเข้าห้อง Quiz</p>
            </div>
          </div>
        )}

        {(state?.phase === 'QUESTION' || state?.phase === 'REVEAL') && state.currentQuestion && (
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex items-center justify-between">
              <span className="rounded-2xl bg-meekor-surface2 px-4 py-2 text-lg font-bold text-meekor-pastel border border-meekor-purple/40">
                ข้อที่ {state.questionIndex + 1} / {state.totalQuestions}
              </span>

              {state.phase === 'QUESTION' ? (
                <div className="flex items-center gap-6">
                  <div className="rounded-2xl bg-meekor-surface px-5 py-2 text-center border border-pink-200">
                    <p className="text-xs text-meekor-ink/60">ตอบแล้ว</p>
                    <p className="text-2xl font-extrabold text-meekor-kick">
                      {state.answeredCount.toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 rounded-2xl border-2 border-meekor-pink bg-meekor-pink/20 px-6 py-2.5 text-3xl font-black text-white shadow-neon-pink">
                    <Clock className="h-8 w-8 text-meekor-pink" />
                    {remainingSec}s
                  </div>
                </div>
              ) : (
                <span className="rounded-2xl bg-emerald-500/20 px-5 py-2 text-xl font-bold text-emerald-700 border border-emerald-400/50">
                  ✨ เฉลยคำตอบ!
                </span>
              )}
            </div>

            <div className="glass-card neon-border rounded-3xl p-8 text-center">
              <h2 className="text-3xl font-extrabold leading-snug text-meekor-ink sm:text-4xl">
                {state.currentQuestion.questionText}
              </h2>
              {state.currentQuestion.imageUrl && (
                <img
                  src={resolveImg(state.currentQuestion.imageUrl)}
                  alt="question"
                  className="mx-auto mt-5 max-h-64 rounded-2xl object-contain"
                />
              )}
            </div>

            {state.currentQuestion.questionType === 'OPEN_TEXT' ? (
              state.phase === 'QUESTION' ? (
                <div className="glass-card rounded-3xl border-2 border-purple-300 bg-gradient-to-r from-pink-50 via-purple-50 to-amber-50 p-10 text-center space-y-3">
                  <p className="text-5xl">💬✨</p>
                  <h3 className="text-3xl font-extrabold text-purple-700">
                    คำถามปลายเปิดสายฮา! พิมพ์คำตอบส่งมาในเว็บได้เลย
                  </h3>
                  <p className="text-lg font-semibold text-meekor-ink/75">
                    ส่งคำตอบทันเวลารับโบนัส +{state.currentQuestion.basePoints} คะแนนทุกคน • รอลุ้นสุ่มคำตอบฮาๆ ขึ้นจอ!
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-center text-lg font-extrabold text-purple-700">
                    🎲 สุ่มคำตอบสุดฮาจากชาวแชท ({state.answeredCount.toLocaleString()} คำตอบทั้งหมด)
                  </p>
                  {state.openTextAnswers && state.openTextAnswers.length > 0 ? (
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                      {state.openTextAnswers.map((ans, idx) => {
                        const cardThemes = [
                          'border-pink-300 bg-pink-50/95',
                          'border-purple-300 bg-purple-50/95',
                          'border-amber-300 bg-amber-50/95',
                          'border-sky-300 bg-sky-50/95'
                        ];
                        return (
                          <div
                            key={idx}
                            className={`flex flex-col justify-between rounded-3xl border-2 p-5 shadow-sm ${
                              cardThemes[idx % cardThemes.length]
                            }`}
                          >
                            <p className="text-xl font-extrabold leading-snug text-meekor-ink">
                              “{ans.text}”
                            </p>
                            <p className="mt-3 text-right text-sm font-bold text-pink-600">
                              🐾 {ans.authorName}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="glass-card rounded-3xl p-8 text-center text-lg text-meekor-ink/60">
                      ยังไม่มีคำตอบส่งเข้ามาในข้อนี้
                    </div>
                  )}
                </div>
              )
            ) : state.currentQuestion.questionType === 'OPEN_JUDGE' ? (
              state.phase === 'QUESTION' ? (
                <div className="glass-card rounded-3xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-pink-50 to-purple-50 p-10 text-center space-y-3">
                  <p className="text-5xl">🧑‍⚖️✨</p>
                  <h3 className="text-3xl font-extrabold text-amber-800">
                    คำถามปลายเปิด! พิมพ์คำตอบที่คิดว่าใช่ส่งมาในเว็บได้เลย
                  </h3>
                  <p className="text-lg font-semibold text-meekor-ink/75">
                    หมดเวลาแล้วระบบจะรวมกลุ่มคำตอบยอดฮิต ให้สตรีมเมอร์กดให้คะแนนสดๆ!
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-center text-lg font-extrabold text-amber-800">
                    🧑‍⚖️ กลุ่มคำตอบยอดฮิตจากชาวแชท ({state.answeredCount.toLocaleString()} คนตอบ)
                  </p>
                  {state.openAnswerGroups && state.openAnswerGroups.length > 0 ? (
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                      {state.openAnswerGroups.slice(0, 9).map((g) => (
                        <div
                          key={g.key}
                          className={`flex items-center justify-between gap-3 rounded-3xl border-2 p-5 transition ${
                            g.approved
                              ? 'border-emerald-400 bg-emerald-50/95 ring-4 ring-emerald-300/60 scale-[1.02]'
                              : 'border-pink-200 bg-white/95'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-2xl font-extrabold text-meekor-ink">
                              “{g.label}”
                            </p>
                            {g.variants.length > 1 && (
                              <p className="mt-1 truncate text-xs text-meekor-ink/60">
                                รวม: {g.variants.join(', ')}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {g.approved && <CheckCircle2 className="h-7 w-7 text-emerald-500" />}
                            <span
                              className={`rounded-2xl px-3.5 py-1.5 text-lg font-black ${
                                g.approved
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-pink-100 text-pink-700'
                              }`}
                            >
                              {g.count.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="glass-card rounded-3xl p-8 text-center text-lg text-meekor-ink/60">
                      ยังไม่มีคำตอบส่งเข้ามาในข้อนี้
                    </div>
                  )}
                </div>
              )
            ) : state.currentQuestion.questionType === 'YES_NO' ? (
              (() => {
                const isReveal = state.phase === 'REVEAL';
                const isPollMode = state.correctIndex === -1;
                const c0 = state.optionCounts[0] ?? 0;
                const c1 = state.optionCounts[1] ?? 0;
                const total = c0 + c1;
                const p0 = total > 0 ? Math.round((c0 / total) * 100) : 50;
                const p1 = total > 0 ? 100 - p0 : 50;

                return (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-6">
                      {state.currentQuestion.options.slice(0, 2).map((opt, idx) => {
                        const isYes = idx === 0;
                        const count = idx === 0 ? c0 : c1;
                        const pct = idx === 0 ? p0 : p1;
                        const isCorrect = !isPollMode && state.correctIndex === idx;
                        const isMajority =
                          isPollMode &&
                          total > 0 &&
                          ((idx === 0 && c0 > c1) || (idx === 1 && c1 > c0));

                        return (
                          <div
                            key={idx}
                            className={`relative overflow-hidden rounded-3xl border-4 p-7 text-center transition duration-500 ${
                              isYes
                                ? 'border-emerald-400 bg-gradient-to-br from-emerald-50/95 to-teal-100/90'
                                : 'border-rose-400 bg-gradient-to-br from-rose-50/95 to-pink-100/90'
                            } ${
                              isReveal && !isPollMode && !isCorrect ? 'opacity-40' : ''
                            } ${
                              isReveal && (isCorrect || isMajority)
                                ? 'ring-4 ring-amber-300/80 scale-[1.02] shadow-xl'
                                : ''
                            }`}
                          >
                            <div className="relative z-10 flex flex-col items-center gap-3">
                              <span
                                className={`flex h-16 w-16 items-center justify-center rounded-2xl text-4xl font-black text-white shadow-lg ${
                                  isYes ? 'bg-emerald-500' : 'bg-rose-500'
                                }`}
                              >
                                {isYes ? '✓' : '✕'}
                              </span>
                              <p
                                className={`text-3xl font-black leading-tight ${
                                  isYes ? 'text-emerald-950' : 'text-rose-950'
                                }`}
                              >
                                {opt}
                              </p>

                              {isReveal && (
                                <div className="mt-2 flex items-center gap-2">
                                  {isCorrect && (
                                    <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                                  )}
                                  <span
                                    className={`text-4xl font-black ${
                                      isYes ? 'text-emerald-700' : 'text-rose-700'
                                    }`}
                                  >
                                    {pct}%
                                  </span>
                                  <span className="rounded-full bg-white/80 px-3 py-1 text-base font-bold text-meekor-ink">
                                    {count.toLocaleString()} คน
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {isReveal && (
                      <div className="glass-card rounded-3xl p-4">
                        <div className="flex h-8 overflow-hidden rounded-full bg-pink-100 shadow-inner">
                          <div
                            style={{ width: `${p0}%` }}
                            className="flex items-center justify-start bg-gradient-to-r from-emerald-400 to-emerald-500 px-4 text-sm font-black text-white transition-all duration-700"
                          >
                            {p0 >= 15 ? `${p0}%` : ''}
                          </div>
                          <div
                            style={{ width: `${p1}%` }}
                            className="flex items-center justify-end bg-gradient-to-l from-rose-400 to-rose-500 px-4 text-sm font-black text-white transition-all duration-700"
                          >
                            {p1 >= 15 ? `${p1}%` : ''}
                          </div>
                        </div>
                        <p className="mt-2 text-center text-sm font-bold text-meekor-ink/70">
                          {isPollMode
                            ? `⚖️ โหมดเลือกฝั่ง (ไม่มีถูกผิด) • รวมโหวตทั้งหมด ${total.toLocaleString()} คน`
                            : `🎯 เฉลย: ${(state.correctIndex !== null ? state.currentQuestion.options[state.correctIndex] : null) ?? '-'} • รวมตอบทั้งหมด ${total.toLocaleString()} คน`}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {state.currentQuestion.options.map((opt, idx) => {
                  const style = QUIZ_OPTION_STYLES[idx % QUIZ_OPTION_STYLES.length];
                  const isReveal = state.phase === 'REVEAL';
                  const isCorrect = state.correctIndex === idx;
                  const count = state.optionCounts[idx] ?? 0;
                  const total = Math.max(1, state.answeredCount);
                  const pct = Math.round((count / total) * 100);

                  return (
                    <div
                      key={idx}
                      style={{
                        borderColor: isReveal && isCorrect ? '#4ADE80' : `${style.color}99`,
                        backgroundColor: `${style.color}20`
                      }}
                      className={`relative overflow-hidden rounded-2xl border-2 p-5 transition ${
                        isReveal && !isCorrect ? 'opacity-40' : ''
                      } ${isReveal && isCorrect ? 'ring-4 ring-emerald-400/50 scale-[1.01]' : ''}`}
                    >
                      {isReveal && (
                        <div
                          style={{ width: `${pct}%`, backgroundColor: `${style.color}40` }}
                          className="absolute inset-y-0 left-0 transition-all duration-500"
                        />
                      )}
                      <div className="relative z-10 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-4">
                          <span
                            style={{ backgroundColor: style.color }}
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl font-black text-black"
                          >
                            {style.label}
                          </span>
                          <span className="text-xl font-bold text-meekor-ink">{opt}</span>
                        </div>
                        {isReveal && (
                          <div className="flex items-center gap-2 text-right">
                            {isCorrect && <CheckCircle2 className="h-7 w-7 text-emerald-400" />}
                            <div>
                              <p className="text-xl font-black text-meekor-ink">
                                {count.toLocaleString()}
                              </p>
                              <p className="text-xs text-meekor-ink/75">{pct}%</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {(state?.phase === 'LEADERBOARD' || state?.phase === 'FINISHED') && (
          <div className="mx-auto max-w-5xl space-y-6">
            <div className="text-center">
              <h2 className="text-4xl font-extrabold text-meekor-ink neon-text-pink">
                {state.phase === 'FINISHED' ? `👑 สรุปผู้ชนะ ${BRAND.name} Quiz!` : '🏆 Top 10 Leaderboard'}
              </h2>
            </div>

            {/* Podium Top 3 when FINISHED */}
            {state.phase === 'FINISHED' && state.leaderboard.length > 0 && (
              <div className="grid grid-cols-3 items-end gap-4 pt-4">
                {[1, 0, 2].map((pos) => {
                  const entry = state.leaderboard[pos];
                  if (!entry) return <div key={pos} />;
                  const heights = ['h-52', 'h-40', 'h-32'];
                  const medals = ['🥇', '🥈', '🥉'];
                  return (
                    <div
                      key={entry.guestId}
                      className={`glass-card flex flex-col items-center justify-between rounded-t-3xl p-5 text-center ${heights[pos]} ${
                        pos === 0 ? 'neon-border bg-meekor-pink/20' : 'border-meekor-purple/40'
                      }`}
                    >
                      <div>
                        <p className="text-4xl">{medals[pos]}</p>
                        {pos === 0 && <Crown className="mx-auto mt-1 h-7 w-7 text-amber-400" />}
                        <p className="mt-2 truncate text-xl font-extrabold text-meekor-ink">
                          {entry.displayName}
                        </p>
                      </div>
                      <p className="text-2xl font-black text-meekor-pastel">
                        {entry.score.toLocaleString()}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Leaderboard List */}
            <div className="glass-card rounded-3xl p-6">
              <div className="grid gap-2.5 sm:grid-cols-2">
                {state.leaderboard.slice(0, 10).map((entry) => (
                  <div
                    key={entry.guestId}
                    className={`flex items-center justify-between rounded-2xl px-5 py-3 ${
                      entry.rank === 1
                        ? 'border border-amber-400/70 bg-amber-400/15'
                        : 'bg-pink-50/85 border border-pink-200/80'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 text-lg font-black text-meekor-pink">#{entry.rank}</span>
                      <span className="truncate text-lg font-bold text-meekor-ink">
                        {entry.displayName}
                      </span>
                    </div>
                    <span className="text-lg font-extrabold text-meekor-pastel">
                      {entry.score.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="flex items-center justify-between text-xs text-meekor-ink/50">
        <span>{BRAND.heroBadge}</span>
        <span>OBS Stage View (16:9)</span>
      </footer>
    </div>
  );
}
