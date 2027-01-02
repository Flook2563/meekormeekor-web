'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Gamepad2,
  Trophy,
  Crown,
  Sparkles,
  Flame,
  Medal,
  Zap
} from 'lucide-react';
import type {
  MascotCharacterId,
  MiniGameId,
  MiniGamesLeaderboardResponse
} from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { FlappyMascotGame } from '@/components/games/FlappyMascotGame';
import { DashRunnerGame } from '@/components/games/DashRunnerGame';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { playClick } from '@/lib/sfx';

const EMPTY_BOARD: MiniGamesLeaderboardResponse = {
  leaderboards: { flappy: [], runner: [] },
  hallOfFame: [],
  myBest: { flappy: 0, runner: 0 }
};

export default function GamesArcadePage() {
  const { guest, settings, socket } = useApp();
  const guestToken = guest?.sessionToken;

  const [activeGame, setActiveGame] = useState<MiniGameId>('flappy');
  const [mascot, setMascot] = useState<MascotCharacterId>(
    BRAND.id === 'ananped' ? 'duck' : 'bear'
  );
  const [boardTab, setBoardTab] = useState<'flappy' | 'runner' | 'hall'>('flappy');
  const [data, setData] = useState<MiniGamesLeaderboardResponse>(EMPTY_BOARD);
  const [toast, setToast] = useState('');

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

  const handleGameOver = useCallback(
    async (gameId: MiniGameId, finalScore: number) => {
      if (!guestToken || finalScore <= 0) return;
      try {
        const res = await apiFetch<
          MiniGamesLeaderboardResponse & { ok: boolean; isNewRecord: boolean }
        >(`/api/games/${gameId}/score`, {
          method: 'POST',
          guestToken,
          body: JSON.stringify({ score: finalScore, mascot })
        });
        setData({
          leaderboards: res.leaderboards,
          hallOfFame: res.hallOfFame,
          myBest: res.myBest
        });
        if (res.isNewRecord) {
          setToast(
            `🎉 ทุบสถิติใหม่ ${gameId === 'flappy' ? 'Flappy Mascot' : 'Dash Runner'} ได้ ${finalScore.toLocaleString()} แต้ม!`
          );
          setTimeout(() => setToast(''), 4000);
        }
      } catch {
        // ignore
      }
    },
    [guestToken, mascot]
  );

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

  const activeLeaderboard =
    boardTab === 'flappy' ? data.leaderboards.flappy : data.leaderboards.runner;

  return (
    <div className="min-h-screen pb-16">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6">
        {/* Header */}
        <section className="glass-card neon-border relative overflow-hidden rounded-3xl p-5 sm:p-6">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-pink-200/60 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3 py-0.5 text-xs font-bold text-pink-600">
                <Gamepad2 className="h-3.5 w-3.5" />
                <span>{BRAND.name} Game Arcade • สะสมคะแนนแข่งกับชาวแชท</span>
              </div>
              <h1 className="mt-2 text-2xl font-extrabold text-pink-700 sm:text-3xl">
                🎮 หมวดหมู่เกมอาเขต
              </h1>
              <p className="mt-1 text-sm text-meekor-ink/75">
                เลือกตัวละครน้องหมี 🐻 หรือน้องเป็ด 🐥 แล้วแข่งทำคะแนนขึ้นตาราง Leaderboard ประจำช่องได้เลย!
              </p>
            </div>

            {/* Character Selector */}
            <div className="flex items-center gap-2 self-start rounded-2xl border border-pink-200 bg-white/90 p-2 shadow-sm sm:self-center">
              <span className="px-2 text-xs font-bold text-pink-700">ตัวละคร:</span>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setMascot('bear');
                }}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                  mascot === 'bear'
                    ? 'bg-gradient-to-r from-pink-500 to-rose-400 text-white shadow'
                    : 'bg-pink-50 text-pink-700 hover:bg-pink-100'
                }`}
              >
                <img
                  src="/images/games/bear-mascot.jpg"
                  alt="น้องหมี"
                  className="h-6 w-6 rounded-full object-cover bg-white ring-1 ring-white/80"
                />
                <span>น้องหมี</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setMascot('duck');
                }}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                  mascot === 'duck'
                    ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-white shadow'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <img
                  src="/images/games/duck-mascot.jpg"
                  alt="น้องเป็ด"
                  className="h-6 w-6 rounded-full object-cover bg-white ring-1 ring-white/80"
                />
                <span>น้องเป็ด</span>
              </button>
            </div>
          </div>
        </section>

        {toast && (
          <div className="rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-pink-50 px-4 py-3 text-center text-sm font-extrabold text-amber-900 shadow-sm">
            {toast}
          </div>
        )}

        {/* Game Selector Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              playClick();
              setActiveGame('flappy');
              setBoardTab('flappy');
            }}
            className={`group flex items-center justify-between gap-4 rounded-2xl border-2 p-4 text-left transition ${
              activeGame === 'flappy'
                ? 'border-pink-400 bg-white shadow-neon-pink'
                : 'border-pink-200/70 bg-white/75 hover:bg-white'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 text-2xl shadow-sm">
                {mascot === 'duck' ? '🐥' : '🐻'}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-extrabold text-pink-700">Flappy Mascot</h2>
                  {activeGame === 'flappy' && (
                    <span className="rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-black text-pink-600">
                      กำลังเล่น
                    </span>
                  )}
                </div>
                <p className="text-xs text-meekor-ink/70 truncate">
                  บินลอดท่อพาสเทล + เก็บดาว ⭐ (+3 แต้ม)
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[10px] font-bold text-meekor-ink/55">สถิติของคุณ</p>
              <p className="text-lg font-black text-pink-600">
                {data.myBest.flappy.toLocaleString()}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              playClick();
              setActiveGame('runner');
              setBoardTab('runner');
            }}
            className={`group flex items-center justify-between gap-4 rounded-2xl border-2 p-4 text-left transition ${
              activeGame === 'runner'
                ? 'border-amber-400 bg-white shadow-neon-pink'
                : 'border-pink-200/70 bg-white/75 hover:bg-white'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-pink-500 text-2xl shadow-sm">
                🏃
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-extrabold text-pink-700">Dash Runner</h2>
                  {activeGame === 'runner' && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
                      กำลังเล่น
                    </span>
                  )}
                </div>
                <p className="text-xs text-meekor-ink/70 truncate">
                  วิ่งกระโดด 2 ชั้นหลบสิ่งกีดขวาง + เก็บขนม 🍓💖⭐
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[10px] font-bold text-meekor-ink/55">สถิติของคุณ</p>
              <p className="text-lg font-black text-amber-600">
                {data.myBest.runner.toLocaleString()}
              </p>
            </div>
          </button>
        </div>

        {/* Main Game Canvas + Live Leaderboard */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left: Playable Game */}
          <section className="lg:col-span-8 glass-card rounded-3xl p-4 sm:p-5">
            {activeGame === 'flappy' ? (
              <FlappyMascotGame
                key={`flappy-${mascot}`}
                mascot={mascot}
                bestScore={data.myBest.flappy}
                onGameOver={(s) => handleGameOver('flappy', s)}
              />
            ) : (
              <DashRunnerGame
                key={`runner-${mascot}`}
                mascot={mascot}
                bestScore={data.myBest.runner}
                onGameOver={(s) => handleGameOver('runner', s)}
              />
            )}
          </section>

          {/* Right: Live Leaderboard & Hall of Fame */}
          <aside className="lg:col-span-4 glass-card rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-base font-extrabold text-pink-700">
                <Trophy className="h-4 w-4 text-amber-500" />
                ตารางอันดับ Leaderboard
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                <Zap className="h-3 w-3" /> Live
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-pink-50 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setBoardTab('flappy')}
                className={`rounded-xl py-1.5 transition ${
                  boardTab === 'flappy'
                    ? 'bg-pink-600 text-white shadow-sm'
                    : 'text-pink-700 hover:bg-pink-100'
                }`}
              >
                Flappy
              </button>
              <button
                type="button"
                onClick={() => setBoardTab('runner')}
                className={`rounded-xl py-1.5 transition ${
                  boardTab === 'runner'
                    ? 'bg-pink-600 text-white shadow-sm'
                    : 'text-pink-700 hover:bg-pink-100'
                }`}
              >
                Runner
              </button>
              <button
                type="button"
                onClick={() => setBoardTab('hall')}
                className={`inline-flex items-center justify-center gap-1 rounded-xl py-1.5 transition ${
                  boardTab === 'hall'
                    ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-white shadow-sm'
                    : 'text-amber-800 hover:bg-amber-100/70'
                }`}
              >
                <Crown className="h-3 w-3" /> รวม
              </button>
            </div>

            {boardTab === 'hall' ? (
              data.hallOfFame.length === 0 ? (
                <div className="rounded-2xl bg-pink-50/70 py-10 text-center text-xs text-meekor-ink/60">
                  ยังไม่มีสถิติรวม ลองเล่นแล้วทำแต้มเป็นคนแรกเลย!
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
                          {row.totalScore.toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )
            ) : activeLeaderboard.length === 0 ? (
              <div className="rounded-2xl bg-pink-50/70 py-10 text-center text-xs text-meekor-ink/60">
                <Medal className="mx-auto mb-2 h-6 w-6 text-pink-400" />
                ยังไม่มีคะแนนในเกมนี้ ประเดิมอันดับ #1 ได้เลย!
              </div>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {activeLeaderboard.map((row, idx) => {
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

            <div className="rounded-2xl border border-pink-100 bg-pink-50/50 p-3 text-[11px] text-meekor-ink/70 flex items-center gap-2">
              <Flame className="h-4 w-4 shrink-0 text-rose-500" />
              <span>
                คะแนนรวมในแท็บ <strong>รวม (Hall of Fame)</strong> คำนวณจากคะแนนสูงสุดของ Flappy + Dash Runner รวมกัน!
              </span>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
