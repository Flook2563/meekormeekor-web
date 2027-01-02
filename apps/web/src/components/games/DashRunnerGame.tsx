'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { MascotCharacterId } from '@meekor/shared';
import { playClick, playLike, playVictory } from '@/lib/sfx';
import { loadGameImage } from './spriteUtils';
import { drawAnimatedMascot, type MascotMood } from './mascotRenderer';

interface Obstacle {
  x: number;
  w: number;
  h: number;
  y: number;
  kind: 'bush' | 'fence' | 'cloud';
}

interface Treat {
  x: number;
  y: number;
  emoji: string;
  points: number;
  collected: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const W = 800;
const H = 400;
const GROUND_Y = 336;
const PLAYER_X = 135;
const PLAYER_SIZE = 58;
const GRAVITY = 0.68;
const JUMP_VY = -13.2;

export function DashRunnerGame({
  mascot,
  bestScore,
  onGameOver
}: {
  mascot: MascotCharacterId;
  bestScore: number;
  onGameOver: (score: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);

  const bgRef = useRef<HTMLImageElement | null>(null);
  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'over',
    y: GROUND_Y,
    vy: 0,
    jumpsLeft: 2,
    flipSpin: 0,
    distance: 0,
    bonus: 0,
    bgX: 0,
    groundX: 0,
    runPhase: 0,
    frame: 0,
    happyTimer: 0,
    squashX: 1,
    squashY: 1,
    shake: 0,
    nextObsIn: 60,
    obstacles: [] as Obstacle[],
    treats: [] as Treat[],
    particles: [] as Particle[],
    popups: [] as FloatingText[]
  });

  useEffect(() => {
    loadGameImage('/images/games/runner-bg.jpg')
      .then((img) => {
        bgRef.current = img;
      })
      .catch(() => {});
  }, []);

  const spawnParticles = (x: number, y: number, color: string, count = 8) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 3.5;
      stateRef.current.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd - 0.8,
        vy: Math.sin(angle) * spd - 1.2,
        life: 1,
        color,
        size: 3 + Math.random() * 4
      });
    }
  };

  const spawnPopup = (x: number, y: number, text: string, color: string) => {
    stateRef.current.popups.push({ x, y, text, color, life: 1 });
  };

  const resetAndStart = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.y = GROUND_Y;
    s.vy = 0;
    s.jumpsLeft = 2;
    s.flipSpin = 0;
    s.distance = 0;
    s.bonus = 0;
    s.runPhase = 0;
    s.frame = 0;
    s.happyTimer = 0;
    s.squashX = 1;
    s.squashY = 1;
    s.shake = 0;
    s.nextObsIn = 55;
    s.obstacles = [];
    s.treats = [];
    s.particles = [];
    s.popups = [];
    setScore(0);
    setIsNewBest(false);
    setPhase('playing');
    playClick();
  }, []);

  const jump = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'ready' || s.phase === 'over') {
      resetAndStart();
      return;
    }
    if (s.jumpsLeft > 0) {
      const isDouble = s.jumpsLeft === 1;
      s.vy = isDouble ? JUMP_VY * 0.92 : JUMP_VY;
      s.jumpsLeft -= 1;
      s.squashX = 0.84;
      s.squashY = 1.2;
      if (isDouble) {
        s.flipSpin = Math.PI * 2;
      }
      playClick();
      spawnParticles(PLAYER_X, s.y - 6, isDouble ? '#c084fc' : '#f9a8d4', isDouble ? 10 : 6);
    }
  }, [resetAndStart]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        jump();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [jump]);

  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();

    const triggerOver = (finalScore: number) => {
      const s = stateRef.current;
      if (s.phase === 'over') return;
      s.phase = 'over';
      s.shake = 12;
      setPhase('over');
      spawnParticles(PLAYER_X, s.y - PLAYER_SIZE / 2, '#fb7185', 20);
      if (finalScore > bestScore && finalScore > 0) {
        setIsNewBest(true);
        playVictory();
      }
      onGameOver(finalScore);
    };

    const loop = (now: number) => {
      const dt = Math.min(2, (now - lastTime) / 16.666);
      lastTime = now;

      const s = stateRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      if (ctx) {
        const totalScore = Math.floor(s.distance) + s.bonus;
        const speed = s.phase === 'playing' ? Math.min(11.8, 5.8 + totalScore * 0.008) : 1.5;
        s.bgX = (s.bgX - speed * 0.42 * dt) % W;
        s.groundX = (s.groundX - speed * dt) % 80;
        s.happyTimer = Math.max(0, s.happyTimer - 0.025 * dt);
        s.squashX += (1 - s.squashX) * 0.18 * dt;
        s.squashY += (1 - s.squashY) * 0.18 * dt;
        s.shake = Math.max(0, s.shake - 0.9 * dt);
        if (s.flipSpin > 0) {
          s.flipSpin = Math.max(0, s.flipSpin - 0.34 * dt);
        }

        ctx.save();
        if (s.shake > 0.2) {
          ctx.translate(
            (Math.random() - 0.5) * s.shake,
            (Math.random() - 0.5) * s.shake
          );
        }

        // Layer 1: Scenic parallax backdrop
        if (bgRef.current) {
          ctx.drawImage(bgRef.current, s.bgX, 0, W, H);
          ctx.drawImage(bgRef.current, s.bgX + W, 0, W, H);
        } else {
          const grad = ctx.createLinearGradient(0, 0, 0, H);
          grad.addColorStop(0, '#fed7aa');
          grad.addColorStop(0.6, '#fbcfe8');
          grad.addColorStop(1, '#bbf7d0');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, W, H);
        }

        // Layer 2: Speed lines at high speed
        if (s.phase === 'playing' && speed > 8.2) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) {
            const lx = ((W - ((now * 0.7 + i * 190) % (W + 120))) + 60);
            const ly = 55 + i * 44;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx + 45, ly);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Layer 3: Scrolling pastel meadow ground path + grass tufts & flowers
        ctx.save();
        const gGrad = ctx.createLinearGradient(0, GROUND_Y, 0, H);
        gGrad.addColorStop(0, '#86efac');
        gGrad.addColorStop(0.25, '#bbf7d0');
        gGrad.addColorStop(1, '#fef3c7');
        ctx.fillStyle = gGrad;
        ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

        ctx.fillStyle = '#4ade80';
        ctx.fillRect(0, GROUND_Y, W, 5);

        for (let gx = s.groundX - 80; gx < W + 80; gx += 80) {
          // Cute grass tuft
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.moveTo(gx + 16, GROUND_Y + 4);
          ctx.lineTo(gx + 20, GROUND_Y - 6);
          ctx.lineTo(gx + 25, GROUND_Y + 4);
          ctx.fill();
          // Tiny pastel flower
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.arc(gx + 54, GROUND_Y + 22, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(gx + 54, GROUND_Y + 22, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (s.phase === 'playing') {
          s.frame += dt;
          s.runPhase += speed * 0.068 * dt;
          s.distance += speed * 0.032 * dt;
          const liveScore = Math.floor(s.distance) + s.bonus;
          setScore(liveScore);

          // Physics + squash on landing
          const wasAirborne = s.y < GROUND_Y - 1;
          s.vy += GRAVITY * dt;
          s.y += s.vy * dt;
          if (s.y >= GROUND_Y) {
            s.y = GROUND_Y;
            s.vy = 0;
            s.jumpsLeft = 2;
            s.flipSpin = 0;
            if (wasAirborne) {
              s.squashX = 1.2;
              s.squashY = 0.82;
              spawnParticles(PLAYER_X, GROUND_Y, '#bbf7d0', 5);
            }
          }

          // Spawn obstacles + treats
          s.nextObsIn -= dt;
          if (s.nextObsIn <= 0) {
            const roll = Math.random();
            let obs: Obstacle;
            if (liveScore > 120 && roll > 0.72) {
              obs = { x: W + 40, w: 54, h: 34, y: GROUND_Y - 108, kind: 'cloud' };
            } else if (roll > 0.45) {
              obs = { x: W + 40, w: 40, h: 52, y: GROUND_Y - 52, kind: 'fence' };
            } else {
              obs = { x: W + 40, w: 48, h: 38, y: GROUND_Y - 38, kind: 'bush' };
            }
            s.obstacles.push(obs);

            if (Math.random() > 0.22) {
              const treatRoll = Math.random();
              const treat: Treat =
                treatRoll > 0.74
                  ? { x: obs.x + 18, y: obs.y - 68, emoji: '⭐', points: 25, collected: false }
                  : treatRoll > 0.38
                    ? { x: obs.x + 18, y: obs.y - 58, emoji: '💖', points: 15, collected: false }
                    : { x: obs.x + 125, y: GROUND_Y - 46, emoji: '🍓', points: 10, collected: false };
              s.treats.push(treat);
            }

            const minGap = Math.max(42, 76 - liveScore * 0.05);
            s.nextObsIn = minGap + Math.random() * 44;
          }

          const px1 = PLAYER_X - 17;
          const px2 = PLAYER_X + 17;
          const py1 = s.y - PLAYER_SIZE + 12;
          const py2 = s.y - 4;

          for (let i = s.obstacles.length - 1; i >= 0; i--) {
            const o = s.obstacles[i];
            o.x -= speed * dt;
            if (px2 > o.x + 6 && px1 < o.x + o.w - 6 && py2 > o.y + 6 && py1 < o.y + o.h - 6) {
              triggerOver(liveScore);
            }
            if (o.x + o.w < -40) s.obstacles.splice(i, 1);
          }

          for (let i = s.treats.length - 1; i >= 0; i--) {
            const t = s.treats[i];
            t.x -= speed * dt;
            if (!t.collected) {
              const dx = PLAYER_X - t.x;
              const dy = s.y - PLAYER_SIZE / 2 - t.y;
              if (dx * dx + dy * dy < 38 * 38) {
                t.collected = true;
                s.bonus += t.points;
                s.happyTimer = 1;
                setScore(Math.floor(s.distance) + s.bonus);
                playLike();
                spawnParticles(t.x, t.y, '#fde047', 12);
                spawnPopup(t.x, t.y - 12, `+${t.points} ${t.emoji}`, '#db2777');
              }
            }
            if (t.x < -30 || t.collected) s.treats.splice(i, 1);
          }
        } else {
          s.frame += dt;
          if (s.phase === 'ready') s.runPhase += 0.14 * dt;
        }

        // Draw obstacles
        for (const o of s.obstacles) {
          ctx.save();
          if (o.kind === 'bush') {
            ctx.fillStyle = '#34d399';
            ctx.strokeStyle = '#065f46';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(o.x, o.y + 8, o.w, o.h - 8, 16);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(o.x + o.w * 0.3, o.y + 14, 14, 0, Math.PI * 2);
            ctx.arc(o.x + o.w * 0.7, o.y + 14, 14, 0, Math.PI * 2);
            ctx.arc(o.x + o.w * 0.5, o.y + 6, 15, 0, Math.PI * 2);
            ctx.fill();
            // Cute berry dots
            ctx.fillStyle = '#fb7185';
            ctx.beginPath();
            ctx.arc(o.x + o.w * 0.35, o.y + 18, 3.5, 0, Math.PI * 2);
            ctx.arc(o.x + o.w * 0.65, o.y + 15, 3.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (o.kind === 'fence') {
            ctx.fillStyle = '#f472b6';
            ctx.strokeStyle = '#9d174d';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(o.x, o.y, o.w, o.h, 8);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fbcfe8';
            ctx.fillRect(o.x + 6, o.y + 12, o.w - 12, 8);
            ctx.fillRect(o.x + 6, o.y + 28, o.w - 12, 8);
          } else {
            ctx.fillStyle = '#a78bfa';
            ctx.strokeStyle = '#4c1d95';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(o.x, o.y, o.w, o.h, 16);
            ctx.fill();
            ctx.stroke();
            ctx.font = '18px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡', o.x + o.w / 2, o.y + o.h / 2 + 1);
          }
          ctx.restore();
        }

        // Draw treats with soft glow
        for (const t of s.treats) {
          ctx.save();
          const bob = Math.sin(now * 0.008 + t.x) * 4.5;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.beginPath();
          ctx.arc(t.x, t.y + bob, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = '26px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(t.emoji, t.x, t.y + bob);
          ctx.restore();
        }

        // Draw particles
        for (let i = s.particles.length - 1; i >= 0; i--) {
          const pt = s.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= 0.04 * dt;
          if (pt.life <= 0) {
            s.particles.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.life);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Shadow under mascot
        const heightAboveGround = Math.max(0, GROUND_Y - s.y);
        const shadowScale = Math.max(0.35, 1 - heightAboveGround / 200);
        ctx.save();
        ctx.fillStyle = 'rgba(61, 35, 53, 0.22)';
        ctx.beginPath();
        ctx.ellipse(PLAYER_X, GROUND_Y + 3, 24 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Animated Mascot with running legs, flapping wings & Double Jump flip!
        const isAirborne = s.y < GROUND_Y - 2;
        const runBob = !isAirborne && s.phase !== 'over' ? Math.abs(Math.sin(s.runPhase)) * 6 : 0;
        const wingAngle = isAirborne
          ? Math.sin(s.frame * 0.65) * 0.85
          : Math.sin(s.runPhase) * 0.35;
        const tilt =
          s.flipSpin > 0
            ? -s.flipSpin
            : isAirborne
              ? Math.max(-0.24, Math.min(0.24, s.vy * 0.018))
              : Math.sin(s.runPhase) * 0.06;
        const mood: MascotMood =
          s.phase === 'over'
            ? 'dizzy'
            : s.happyTimer > 0
              ? 'happy'
              : isAirborne
                ? 'jump'
                : 'normal';

        drawAnimatedMascot(ctx, {
          mascot,
          x: PLAYER_X,
          y: s.y - PLAYER_SIZE / 2 - runBob,
          scale: 0.98,
          tilt,
          wingAngle,
          runPhase: s.runPhase,
          isAirborne,
          mood,
          squashX: s.squashX,
          squashY: s.squashY,
          timeMs: now
        });

        // Floating score popups
        for (let i = s.popups.length - 1; i >= 0; i--) {
          const pop = s.popups[i];
          pop.y -= 1.3 * dt;
          pop.life -= 0.025 * dt;
          if (pop.life <= 0) {
            s.popups.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, pop.life);
          ctx.font = '900 19px Prompt, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#ffffff';
          ctx.strokeText(pop.text, pop.x, pop.y);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, pop.y);
          ctx.restore();
        }

        // HUD Score + Speed multiplier
        const hudScore = Math.floor(s.distance) + s.bonus;
        const speedMult = (speed / 5.8).toFixed(1);
        ctx.save();
        ctx.font = '800 30px Prompt, sans-serif';
        ctx.textAlign = 'right';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(131, 24, 67, 0.78)';
        ctx.strokeText(`${hudScore} pts`, W - 24, 44);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`${hudScore} pts`, W - 24, 44);

        if (s.phase === 'playing') {
          ctx.font = '700 14px Prompt, sans-serif';
          ctx.fillStyle = '#fef08a';
          ctx.strokeText(`⚡ ${speedMult}x`, W - 24, 66);
          ctx.fillText(`⚡ ${speedMult}x`, W - 24, 66);
        }
        ctx.restore();

        ctx.restore();
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [bestScore, mascot, onGameOver]);

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl border-2 border-pink-300/80 bg-pink-100 shadow-neon-pink select-none">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => {
            e.preventDefault();
            jump();
          }}
          className="block w-full h-auto cursor-pointer touch-none"
        />

        {phase === 'ready' && (
          <div
            onClick={jump}
            className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center bg-pink-950/20 backdrop-blur-[1px] p-4 text-center"
          >
            <div className="rounded-3xl border border-pink-200 bg-white/92 px-6 py-5 shadow-xl space-y-2.5 max-w-xs">
              <p className="text-lg font-extrabold text-pink-700">
                {mascot === 'duck' ? '🐥 น้องเป็ด Dash Runner' : '🐻 น้องหมี Dash Runner'}
              </p>
              <p className="text-xs text-meekor-ink/75">
                แตะจอหรือกด <strong>Spacebar</strong> เพื่อกระโดด (กระโดดตีลังกาได้ 2 ชั้น!) หลบสิ่งกีดขวาง + เก็บขนม 🍓💖⭐
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-500 to-amber-400 px-5 py-2 text-xs font-extrabold text-white shadow">
                <Play className="h-3.5 w-3.5 fill-white" /> แตะเพื่อออกวิ่ง!
              </span>
            </div>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-pink-950/40 backdrop-blur-[2px] p-4 text-center">
            <div className="rounded-3xl border border-pink-200 bg-white/95 px-7 py-5 shadow-2xl space-y-3 max-w-xs w-full">
              {isNewBest && (
                <div className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-800">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" /> สถิติใหม่! New Best!
                </div>
              )}
              <h3 className="text-xl font-black text-pink-700">ชนสิ่งกีดขวางแล้ว! 💫</h3>
              <div className="flex items-center justify-center gap-6 py-1">
                <div>
                  <p className="text-[11px] font-bold text-meekor-ink/60">คะแนนรอบนี้</p>
                  <p className="text-3xl font-black text-pink-600">{score}</p>
                </div>
                <div className="h-9 w-px bg-pink-200" />
                <div>
                  <p className="text-[11px] font-bold text-meekor-ink/60">สถิติสูงสุด</p>
                  <p className="flex items-center justify-center gap-1 text-2xl font-black text-amber-600">
                    <Trophy className="h-5 w-5 text-amber-500" />
                    {Math.max(score, bestScore)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetAndStart}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-amber-400 py-2.5 text-sm font-extrabold text-white shadow-md hover:brightness-105"
              >
                <RotateCcw className="h-4 w-4" /> วิ่งใหม่อีกครั้ง (Space)
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-meekor-ink/70 px-1">
        <span>🎮 วิธีเล่น: แตะจอ / กด Spacebar หรือ ↑ (กดซ้ำได้ 2 จังหวะ Double Jump ตีลังกา!)</span>
        <span>🍓 +10 • 💖 +15 • ⭐ +25 แต้ม</span>
      </div>
    </div>
  );
}
