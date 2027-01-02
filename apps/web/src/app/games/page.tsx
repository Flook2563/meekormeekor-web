'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Gamepad2,
  Trophy,
  Crown,
  Play,
  Flame,
  Zap,
  Medal,
  ArrowRight
} from 'lucide-react';
import type { MiniGameId, MiniGamesLeaderboardResponse } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { GAMES_CATALOG } from '@/components/games/gamesCatalog';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { playClick } from '@/lib/sfx';

const EMPTY_BOARD: MiniGamesLeaderboardResponse = {
  leaderboards: { flappy: [], runner: [], feast: [], sneaky: [], fishing: [], slap: [] },
  hallOfFame: [],
  myBest: { flappy: 0, runner: 0, feast: 0, sneaky: 0, fishing: 0, slap: 0 }
};

export default function GamesHubPage() {
  const { guest, settings, socket } = useApp();
  const guestToken = guest?.sessionToken;

  const [boardTab, setBoardTab] = useState<'hall' | MiniGameId>('hall');
  const [data, setData] = useState<MiniGamesLeaderboardResponse>(EMPTY_BOARD);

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

  const myHallRow = guest ? data.hallOfFame.find((h) => h.guestId === guest.id) : null;
  const myHallPoints = myHallRow?.totalScore ?? 0;

  return (
    <div className="min-h-screen pb-16">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6">
        {/* Arcade Hub Header */}
        <section className="glass-card neon-border relative overflow-hidden rounded-3xl p-5 sm:p-7">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-pink-200/60 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3 py-0.5 text-xs font-bold text-pink-600">
                <Gamepad2 className="h-3.5 w-3.5" />
                <span>{BRAND.name} Game Arcade • ศูนย์รวมมินิเกมชาวแชท</span>
              </div>
              <h1 className="mt-2 text-2xl font-extrabold text-pink-700 sm:text-3xl">
                🎮 หมวดหมู่เกมอาเขต
              </h1>
              <p className="mt-1 text-sm text-meekor-ink/75">
                เลือกเกมที่อยากเล่นด้านล่าง แต่ละเกมแยกหน้าเล่นเต็มจอ พร้อมสะสมคะแนนรวมขึ้น <strong>Hall of Fame</strong> ประจำช่อง!
              </p>
            </div>

            <div className="flex items-center gap-3 self-start rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-pink-50 px-4 py-3 shadow-sm sm:self-center">
              <Crown className="h-6 w-6 text-amber-500 shrink-0" />
              <div>
                <p className="text-[11px] font-bold text-amber-800/80">คะแนน Hall of Fame ของคุณ</p>
                <p className="text-xl font-black text-amber-700">
                  {myHallPoints.toLocaleString()} <span className="text-xs font-bold">🏆</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Main Content: Game Cards Grid + Hall of Fame */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left: Game Cards Grid (Scales cleanly to 10+ games!) */}
          <section className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base font-extrabold text-pink-700">
                🕹️ เลือกเกมที่จะเล่น ({GAMES_CATALOG.length} เกม)
              </h2>
              <span className="text-xs text-meekor-ink/60">เล่นได้ทั้งมือถือ & คอมพิวเตอร์</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {GAMES_CATALOG.map((game) => {
                const topPlayer = data.leaderboards[game.id]?.[0];
                const myScore = data.myBest[game.id] ?? 0;
                return (
                  <Link
                    key={game.id}
                    href={game.href}
                    onClick={() => playClick()}
                    className="group glass-card overflow-hidden rounded-3xl border border-pink-200/80 transition hover:-translate-y-1 hover:border-pink-400 hover:shadow-neon-pink flex flex-col"
                  >
                    {/* Preview Banner */}
                    <div
                      className={`relative h-36 w-full overflow-hidden bg-gradient-to-br ${game.previewGradient}`}
                    >
                      {game.previewImg ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={game.previewImg}
                          alt={game.title}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-6xl drop-shadow-sm transition duration-300 group-hover:scale-110">
                          {game.emoji}
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-pink-950/60 via-transparent to-transparent" />
                      <span
                        className={`absolute left-3 top-3 rounded-full bg-gradient-to-r ${game.accent} px-3 py-0.5 text-[11px] font-black text-white shadow`}
                      >
                        {game.emoji} {game.badge}
                      </span>
                      {topPlayer && (
                        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-bold text-white">
                          <span className="truncate">
                            👑 #1 {topPlayer.displayName}
                          </span>
                          <span className="shrink-0 rounded-full bg-black/45 px-2 py-0.5 font-mono">
                            {topPlayer.bestScore.toLocaleString()} pts
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Card Body */}
                    <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                      <div className="space-y-2">
                        <h3 className="text-base font-extrabold text-pink-700 group-hover:text-pink-600">
                          {game.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-meekor-ink/75">{game.desc}</p>
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {game.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-pink-50 border border-pink-200/70 px-2 py-0.5 text-[10px] font-bold text-pink-700"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-pink-100 pt-3">
                        <div className="text-xs">
                          <span className="text-meekor-ink/55">สถิติของคุณ: </span>
                          <strong className="font-mono text-pink-600">
                            {myScore.toLocaleString()}
                          </strong>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full bg-gradient-to-r ${game.accent} px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm transition group-hover:brightness-105`}
                        >
                          <Play className="h-3 w-3 fill-white" /> เล่นเลย
                          <ArrowRight className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Right: Hall of Fame & Per-Game Top 20 */}
          <aside className="lg:col-span-4 glass-card rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-base font-extrabold text-pink-700">
                <Trophy className="h-4 w-4 text-amber-500" />
                Hall of Fame
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                <Zap className="h-3 w-3" /> Live
              </span>
            </div>

            <div className="flex flex-wrap gap-1 rounded-2xl bg-pink-50 p-1 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setBoardTab('hall')}
                className={`inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 transition ${
                  boardTab === 'hall'
                    ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-white shadow-sm'
                    : 'text-amber-800 hover:bg-amber-100/70'
                }`}
              >
                <Crown className="h-3 w-3" /> รวม
              </button>
              {GAMES_CATALOG.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setBoardTab(g.id)}
                  className={`rounded-xl px-2.5 py-1.5 transition ${
                    boardTab === g.id
                      ? 'bg-pink-600 text-white shadow-sm'
                      : 'text-pink-700 hover:bg-pink-100'
                  }`}
                >
                  {g.shortTitle}
                </button>
              ))}
            </div>

            {boardTab === 'hall' ? (
              data.hallOfFame.length === 0 ? (
                <div className="rounded-2xl bg-pink-50/70 py-10 text-center text-xs text-meekor-ink/60">
                  <Medal className="mx-auto mb-2 h-6 w-6 text-pink-400" />
                  ยังไม่มีสถิติรวม ลองกดเข้าไปเล่นเกมเลย!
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
            ) : (data.leaderboards[boardTab] ?? []).length === 0 ? (
              <div className="rounded-2xl bg-pink-50/70 py-10 text-center text-xs text-meekor-ink/60">
                ยังไม่มีคะแนนในเกมนี้
              </div>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {(data.leaderboards[boardTab] ?? []).map((row, idx) => {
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

            <div className="rounded-2xl border border-pink-100 bg-pink-50/50 p-3 text-[11px] text-meekor-ink/70 flex items-center gap-2">
              <Flame className="h-4 w-4 shrink-0 text-rose-500" />
              <span>
                <strong>Hall of Fame</strong> คิดจากแต้มอันดับแต่ละเกม (#1 = 100 🏆, #2 = 85 🏆, #3 = 72 🏆...) เพื่อความเท่าเทียมทุกเกม!
              </span>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
