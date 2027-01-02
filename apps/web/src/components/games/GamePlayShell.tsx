'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Trophy,
  Crown,
  Sparkles,
  Medal,
  Zap,
  Share2,
  Check,
  Maximize2,
  Minimize2
} from 'lucide-react';
import type {
  MascotCharacterId,
  MiniGameId,
  MiniGamesLeaderboardResponse
} from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { FlappyMascotGame } from '@/components/games/FlappyMascotGame';
import { DashRunnerGame } from '@/components/games/DashRunnerGame';
import { ChubbyFeastGame } from '@/components/games/ChubbyFeastGame';
import { SneakyNapGame } from '@/components/games/SneakyNapGame';
import { ChaosFishingGame } from '@/components/games/ChaosFishingGame';
import { SlapSpamGame } from '@/components/games/SlapSpamGame';
import { GAMES_CATALOG, getGameMeta } from '@/components/games/gamesCatalog';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { playClick } from '@/lib/sfx';

const EMPTY_BOARD: MiniGamesLeaderboardResponse = {
  leaderboards: { flappy: [], runner: [], feast: [], sneaky: [], fishing: [], slap: [] },
  hallOfFame: [],
  myBest: { flappy: 0, runner: 0, feast: 0, sneaky: 0, fishing: 0, slap: 0 }
};

export function GamePlayShell({ gameId }: { gameId: MiniGameId }) {
  const { guest, settings, socket } = useApp();
  const guestToken = guest?.sessionToken;
  const meta = getGameMeta(gameId) ?? GAMES_CATALOG[0];

  const [mascot, setMascot] = useState<MascotCharacterId>(
    BRAND.id === 'ananped' ? 'duck' : 'bear'
  );
  const [boardView, setBoardView] = useState<'game' | 'hall'>('game');
  const [data, setData] = useState<MiniGamesLeaderboardResponse>(EMPTY_BOARD);
  const [toast, setToast] = useState('');
  const [copied, setCopied] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const runIdRef = useRef<string | null>(null);

  const loadLeaderboard = useCallback(async () => {
    try {
      const res = await apiFetch<MiniGamesLeaderboardResponse>('/api/games/leaderboard', {
        guestToken
      });
      setData(res);
    } catch {
      // ignore
    }
  }, [guestToken]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  useEffect(() => {
    if (!socket) return;
    const onBoard = (incoming: MiniGamesLeaderboardResponse) => {
      setData((prev) => ({
        leaderboards: incoming.leaderboards,
        hallOfFame: incoming.hallOfFame,
        myBest: prev.myBest
      }));
    };
    socket.on('games:leaderboard', onBoard);
    return () => {
      socket.off('games:leaderboard', onBoard);
    };
  }, [socket]);

  const handleGameStart = useCallback(async () => {
    if (!guestToken) return;
    runIdRef.current = null;
    try {
      const res = await apiFetch<{ ok: boolean; runId: string }>(`/api/games/${gameId}/start`, {
        method: 'POST',
        guestToken
      });
      if (res.runId) runIdRef.current = res.runId;
    } catch {
      // ignore
    }
  }, [gameId, guestToken]);

  const handleGameOver = useCallback(
    async (finalScore: number) => {
      if (!guestToken || finalScore <= 0) return;
      const runId = runIdRef.current;
      runIdRef.current = null;
      if (!runId) return;
      try {
        const res = await apiFetch<
          MiniGamesLeaderboardResponse & { ok: boolean; isNewRecord: boolean }
        >(`/api/games/${gameId}/score`, {
          method: 'POST',
          guestToken,
          body: JSON.stringify({ score: finalScore, mascot, runId })
        });
        setData({
          leaderboards: res.leaderboards,
          hallOfFame: res.hallOfFame,
          myBest: res.myBest
        });
        if (res.isNewRecord) {
          setToast(`🎉 ทุบสถิติใหม่ ${meta.shortTitle} ได้ ${finalScore.toLocaleString()} แต้ม!`);
          setTimeout(() => setToast(''), 4000);
        }
      } catch {
        // ignore
      }
    },
    [gameId, guestToken, mascot, meta.shortTitle]
  );

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      playClick();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  if (settings.gamesEnabled === false) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <main className="mx-auto max-w-2xl px-4 py-16 text-center">
          <div className="glass-card rounded-3xl p-8">
            <p className="text-4xl">🎮</p>
            <h1 className="mt-3 text-xl font-bold text-pink-700">หมวดหมู่เกมปิดชั่วคราว</h1>
            <p className="mt-1 text-sm text-meekor-ink/70">รอแอดมินเปิดกิจกรรมสักครู่นะ</p>
          </div>
        </main>
      </div>
    );
  }

  const gameBoard = data.leaderboards[gameId] ?? [];
  const myGameBest = data.myBest[gameId] ?? 0;

  return (
    <div className="min-h-screen pb-16">
      <Navbar />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 pt-5">
        {/* Top Navigation Bar: Back to Hub + Quick Switch + Character Picker */}
        <div className="glass-card rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/games"
              onClick={() => playClick()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-3 py-2 text-xs font-extrabold text-pink-700 shadow-sm transition hover:bg-pink-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>รวมเกมทั้งหมด</span>
            </Link>

            <div>
              <h1 className="text-lg font-extrabold text-pink-700 sm:text-xl">
                {meta.emoji} {meta.title}
              </h1>
              <p className="text-xs text-meekor-ink/65">
                สถิติสูงสุดของคุณ:{' '}
                <strong className="text-pink-600">{myGameBest.toLocaleString()} แต้ม</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Character Switcher */}
            <div className="flex items-center gap-1.5 rounded-2xl border border-pink-200 bg-white/90 p-1.5">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setMascot('bear');
                }}
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-extrabold transition ${
                  mascot === 'bear'
                    ? 'bg-gradient-to-r from-pink-500 to-rose-400 text-white shadow'
                    : 'bg-pink-50 text-pink-700 hover:bg-pink-100'
                }`}
              >
                <img
                  src="/images/games/bear-mascot.jpg"
                  alt="น้องหมี"
                  className="h-5 w-5 rounded-full object-cover bg-white"
                />
                <span>น้องหมี</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setMascot('duck');
                }}
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-extrabold transition ${
                  mascot === 'duck'
                    ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-white shadow'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <img
                  src="/images/games/duck-mascot.jpg"
                  alt="น้องเป็ด"
                  className="h-5 w-5 rounded-full object-cover bg-white"
                />
                <span>น้องเป็ด</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                playClick();
                setTheaterMode((v) => !v);
              }}
              className={`hidden lg:inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                theaterMode
                  ? 'border-pink-400 bg-pink-600 text-white shadow-sm'
                  : 'border-pink-200 bg-white text-pink-700 hover:bg-pink-50'
              }`}
            >
              {theaterMode ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>ย่อจอกลับ</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>ขยายจอใหญ่</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-3 py-2 text-xs font-bold text-pink-700 hover:bg-pink-50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-600">คัดลอกลิงก์แล้ว</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  <span>แชร์เกมนี้</span>
                </>
              )}
            </button>
          </div>
        </div>

        {toast && (
          <div className="rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-pink-50 px-4 py-3 text-center text-sm font-extrabold text-amber-900 shadow-sm">
            {toast}
          </div>
        )}

        {/* Main Game Canvas + Per-Game Leaderboard */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <section
            className={`${
              theaterMode ? 'lg:col-span-12' : 'lg:col-span-9'
            } glass-card rounded-3xl p-3 sm:p-4 transition-all`}
          >
            {gameId === 'flappy' ? (
              <FlappyMascotGame
                key={`flappy-${mascot}`}
                mascot={mascot}
                bestScore={myGameBest}
                onGameStart={handleGameStart}
                onGameOver={handleGameOver}
              />
            ) : gameId === 'runner' ? (
              <DashRunnerGame
                key={`runner-${mascot}`}
                mascot={mascot}
                bestScore={myGameBest}
                onGameStart={handleGameStart}
                onGameOver={handleGameOver}
              />
            ) : gameId === 'feast' ? (
              <ChubbyFeastGame
                key={`feast-${mascot}`}
                mascot={mascot}
                bestScore={myGameBest}
                onGameStart={handleGameStart}
                onGameOver={handleGameOver}
              />
            ) : gameId === 'sneaky' ? (
              <SneakyNapGame
                key={`sneaky-${mascot}`}
                mascot={mascot}
                bestScore={myGameBest}
                onGameStart={handleGameStart}
                onGameOver={handleGameOver}
              />
            ) : gameId === 'fishing' ? (
              <ChaosFishingGame
                key={`fishing-${mascot}`}
                mascot={mascot}
                bestScore={myGameBest}
                onGameStart={handleGameStart}
                onGameOver={handleGameOver}
              />
            ) : (
              <SlapSpamGame
                key={`slap-${mascot}`}
                mascot={mascot}
                bestScore={myGameBest}
                onGameStart={handleGameStart}
                onGameOver={handleGameOver}
              />
            )}
          </section>

          <aside
            className={`${
              theaterMode ? 'lg:col-span-12' : 'lg:col-span-3'
            } glass-card rounded-3xl p-4 sm:p-5 space-y-4`}
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-base font-extrabold text-pink-700">
                <Trophy className="h-4 w-4 text-amber-500" />
                อันดับ {meta.shortTitle}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                <Zap className="h-3 w-3" /> Live
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-pink-50 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setBoardView('game')}
                className={`rounded-xl py-1.5 transition ${
                  boardView === 'game'
                    ? 'bg-pink-600 text-white shadow-sm'
                    : 'text-pink-700 hover:bg-pink-100'
                }`}
              >
                {meta.shortTitle}
              </button>
              <button
                type="button"
                onClick={() => setBoardView('hall')}
                className={`inline-flex items-center justify-center gap-1 rounded-xl py-1.5 transition ${
                  boardView === 'hall'
                    ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-white shadow-sm'
                    : 'text-amber-800 hover:bg-amber-100/70'
                }`}
              >
                <Crown className="h-3 w-3" /> รวมทุกเกม
              </button>
            </div>

            {boardView === 'hall' ? (
              data.hallOfFame.length === 0 ? (
                <div className="rounded-2xl bg-pink-50/70 py-10 text-center text-xs text-meekor-ink/60">
                  ยังไม่มีสถิติรวม ลองเล่นประเดิมอันดับ #1 เลย!
                </div>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {data.hallOfFame.map((row, idx) => {
                    const isMe = guest?.id === row.guestId;
                    return (
                      <div
                        key={row.guestId}
                        className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-xs ${
                          isMe
                            ? 'border-pink-400 bg-pink-50 font-bold'
                            : idx === 0
                              ? 'border-amber-300 bg-amber-50/80'
                              : 'border-pink-100 bg-white/90'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 text-center font-black">
                            {idx === 0 ? '👑' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                          </span>
                          <span className="text-base">{row.mascot === 'duck' ? '🐥' : '🐻'}</span>
                          <div className="min-w-0">
                            <p className="truncate font-extrabold text-meekor-ink">
                              {row.displayName}
                            </p>
                            <p className="text-[10px] text-meekor-ink/55">
                              Flappy {row.flappyBest} • Runner {row.runnerBest}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-black text-amber-600">
                          {row.totalScore.toLocaleString()} 🏆
                        </span>
                      </div>
                    );
                  })}
                </div>
              )
            ) : gameBoard.length === 0 ? (
              <div className="rounded-2xl bg-pink-50/70 py-10 text-center text-xs text-meekor-ink/60">
                <Medal className="mx-auto mb-2 h-6 w-6 text-pink-400" />
                ยังไม่มีคะแนนในเกมนี้ ประเดิมอันดับ #1 ได้เลย!
              </div>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {gameBoard.map((row, idx) => {
                  const isMe = guest?.id === row.guestId;
                  return (
                    <div
                      key={row.guestId}
                      className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-xs ${
                        isMe
                          ? 'border-pink-400 bg-pink-50 font-bold'
                          : idx === 0
                            ? 'border-amber-300 bg-amber-50/80'
                            : 'border-pink-100 bg-white/90'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 text-center font-black">
                          {idx === 0 ? '👑' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                        </span>
                        <span className="text-base">{row.mascot === 'duck' ? '🐥' : '🐻'}</span>
                        <div className="min-w-0">
                          <p className="truncate font-extrabold text-meekor-ink">
                            {row.displayName}
                          </p>
                          <p className="text-[10px] text-meekor-ink/55">
                            เล่นแล้ว {row.playsCount} รอบ
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-sm font-black text-pink-600">
                        {row.bestScore.toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {!guest && (
              <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-800 text-center">
                <Sparkles className="inline h-3.5 w-3.5 mr-1 text-amber-500" />
                ตั้งชื่อเล่นก่อนเล่นเพื่อให้คะแนนบันทึกขึ้นตารางอันดับนะ!
              </p>
            )}

            {/* Quick Jump to Other Games */}
            <div className="border-t border-pink-100 pt-3 space-y-2">
              <p className="text-[11px] font-bold text-meekor-ink/60">สลับไปเล่นเกมอื่น:</p>
              <div className="flex flex-wrap gap-1.5">
                {GAMES_CATALOG.filter((g) => g.id !== gameId).map((other) => (
                  <Link
                    key={other.id}
                    href={other.href}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-3 py-1.5 text-xs font-bold text-pink-700 hover:bg-pink-50"
                  >
                    <span>{other.emoji}</span>
                    <span>{other.shortTitle}</span>
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
