'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { MascotCharacterId } from '@meekor/shared';
import { playClick, playLike, playReveal, playVictory } from '@/lib/sfx';
import { loadGameImage, prepareHiDpiCanvas } from './spriteUtils';
import { drawAnimatedMascot, type MascotMood } from './mascotRenderer';

interface Pipe {
  x: number;
  baseGapY: number;
  gapY: number;
  gapH: number;
  moveAmp: number;
  movePhase: number;
  passed: boolean;
  starY: number;
  starPhase: number;
  starCollected: boolean;
  isShield?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
  kind?: 'dot' | 'feather';
  rot?: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

const W = 800;
const H = 450;
const PLAYER_X = 185;
const PLAYER_R = 23;
const PIPE_W = 68;
const GRAVITY = 0.42;
const FLAP_VY = -7.6;

export function FlappyMascotGame({
  mascot,
  bestScore,
  onGameStart,
  onGameOver
}: {
  mascot: MascotCharacterId;
  bestScore: number;
  onGameStart?: () => void;
  onGameOver: (score: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);

  const bgRef = useRef<HTMLImageElement | null>(null);
  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'over',
    y: H * 0.45,
    vy: 0,
    score: 0,
    bgX: 0,
    groundX: 0,
    frame: 0,
    flapImpulse: 0,
    happyTimer: 0,
    squashX: 1,
    squashY: 1,
    shake: 0,
    hasShield: false,
    invulnTimer: 0,
    windTimer: 0,
    bannerText: '',
    bannerTimer: 0,
    nextEventScore: 12,
    pipes: [] as Pipe[],
    particles: [] as Particle[],
    popups: [] as FloatingText[],
    clouds: [
      { x: 110, y: 72, scale: 0.9, speed: 0.45 },
      { x: 370, y: 52, scale: 1.15, speed: 0.35 },
      { x: 640, y: 88, scale: 0.8, speed: 0.55 }
    ] as Cloud[]
  });

  useEffect(() => {
    loadGameImage('/images/games/flappy-bg.jpg')
      .then((img) => {
        bgRef.current = img;
      })
      .catch(() => {});
  }, []);

  const spawnParticles = (
    x: number,
    y: number,
    color: string,
    count = 8,
    kind: 'dot' | 'feather' = 'dot'
  ) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 3.2;
      stateRef.current.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd - (kind === 'feather' ? 1.5 : 0),
        vy: Math.sin(angle) * spd,
        life: 1,
        color,
        size: kind === 'feather' ? 6 + Math.random() * 3 : 3 + Math.random() * 4,
        kind,
        rot: Math.random() * Math.PI
      });
    }
  };

  const spawnPopup = (x: number, y: number, text: string, color: string) => {
    stateRef.current.popups.push({ x, y, text, color, life: 1 });
  };

  const resetAndStart = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.y = H * 0.45;
    s.vy = FLAP_VY;
    s.score = 0;
    s.frame = 0;
    s.flapImpulse = 1;
    s.happyTimer = 0;
    s.squashX = 0.88;
    s.squashY = 1.14;
    s.shake = 0;
    s.hasShield = false;
    s.invulnTimer = 0;
    s.windTimer = 0;
    s.bannerText = '';
    s.bannerTimer = 0;
    s.nextEventScore = 12;
    s.pipes = [];
    s.particles = [];
    s.popups = [];
    setScore(0);
    setIsNewBest(false);
    setPhase('playing');
    onGameStart?.();
    playClick();
    spawnParticles(PLAYER_X - 18, s.y + 4, mascot === 'duck' ? '#fef08a' : '#fbcfe8', 5, 'feather');
  }, [mascot, onGameStart]);

  const flap = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'ready' || s.phase === 'over') {
      resetAndStart();
      return;
    }
    s.vy = FLAP_VY;
    s.flapImpulse = 1;
    s.squashX = 0.88;
    s.squashY = 1.15;
    playClick();
    spawnParticles(PLAYER_X - 18, s.y + 4, mascot === 'duck' ? '#fef08a' : '#fbcfe8', 4, 'feather');
  }, [mascot, resetAndStart]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        flap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flap]);

  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();

    const handleHit = () => {
      const s = stateRef.current;
      if (s.invulnTimer > 0) return;
      if (s.hasShield) {
        s.hasShield = false;
        s.invulnTimer = 60;
        s.vy = -6.5;
        s.shake = 9;
        playReveal();
        spawnParticles(PLAYER_X, s.y, '#38bdf8', 20, 'dot');
        spawnPopup(PLAYER_X, s.y - 34, '🛡️ โล่กันไว้!', '#0284c7');
        return;
      }
      if (s.phase === 'over') return;
      s.phase = 'over';
      s.shake = 12;
      setPhase('over');
      spawnParticles(PLAYER_X, s.y, '#fb7185', 20, 'dot');
      if (s.score > bestScore && s.score > 0) {
        setIsNewBest(true);
        playVictory();
      }
      onGameOver(s.score);
    };

    const loop = (now: number) => {
      const dt = Math.min(2, (now - lastTime) / 16.666);
      lastTime = now;

      const s = stateRef.current;
      const ctx = prepareHiDpiCanvas(canvasRef.current, W, H);

      if (ctx) {
        const baseSpeed = Math.min(5.6, 3.1 + s.score * 0.03);
        const speed = s.phase === 'playing' ? (s.windTimer > 0 ? baseSpeed * 1.25 : baseSpeed) : 1.0;

        s.bgX = (s.bgX - speed * 0.35 * dt) % W;
        s.groundX = (s.groundX - speed * dt) % 64;
        s.flapImpulse = Math.max(0, s.flapImpulse - 0.075 * dt);
        s.happyTimer = Math.max(0, s.happyTimer - 0.025 * dt);
        s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        s.windTimer = Math.max(0, s.windTimer - dt);
        s.bannerTimer = Math.max(0, s.bannerTimer - dt);
        s.squashX += (1 - s.squashX) * 0.16 * dt;
        s.squashY += (1 - s.squashY) * 0.16 * dt;
        s.shake = Math.max(0, s.shake - 0.9 * dt);

        ctx.save();
        if (s.shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
        }

        // Layer 1: Seamless mirror-tiled parallax backdrop (zero seam!)
        if (bgRef.current) {
          const period = W * 2;
          const x0 = ((s.bgX % period) + period) % period - period;
          for (let tx = x0; tx < W + period; tx += period) {
            ctx.drawImage(bgRef.current, tx, 0, W, H);
            ctx.save();
            ctx.translate(tx + W * 2, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(bgRef.current, 0, 0, W, H);
            ctx.restore();
          }
        } else {
          const grad = ctx.createLinearGradient(0, 0, 0, H);
          grad.addColorStop(0, '#fbcfe8');
          grad.addColorStop(0.5, '#e9d5ff');
          grad.addColorStop(1, '#bae6fd');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, W, H);
        }

        // Wind lines during Wind Gust event
        if (s.windTimer > 0 && s.phase === 'playing') {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.lineWidth = 2.5;
          for (let i = 0; i < 6; i++) {
            const wx = W - ((now * 0.8 + i * 190) % (W + 120)) + 60;
            const wy = 65 + i * 62;
            ctx.beginPath();
            ctx.moveTo(wx, wy);
            ctx.lineTo(wx + 60, wy);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Layer 2: Drifting fluffy parallax clouds
        for (const c of s.clouds) {
          c.x -= (c.speed + (s.phase === 'playing' ? speed * 0.18 : 0.15)) * dt;
          if (c.x < -110) c.x = W + 90;
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.scale(c.scale, c.scale);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.arc(22, -6, 26, 0, Math.PI * 2);
          ctx.arc(46, 0, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (s.phase === 'ready') {
          s.frame += dt;
          s.y = H * 0.45 + Math.sin(s.frame * 0.08) * 10;
        } else if (s.phase === 'playing') {
          s.frame += dt;
          s.vy += GRAVITY * dt;
          s.y += s.vy * dt;

          // Trigger Wind Gust / Speed Rush every 12+ points
          if (s.score >= s.nextEventScore && s.windTimer <= 0) {
            s.windTimer = 300; // ~5s
            s.bannerText = '🌬️ ลมกรรโชก! บินไวขึ้น + ท่อขยับ!';
            s.bannerTimer = 130;
            s.nextEventScore = s.score + 16;
            playReveal();
          }

          const lastPipe = s.pipes[s.pipes.length - 1];
          const spacing = Math.max(225, 290 - s.score * 1.1);
          if (!lastPipe || W - lastPipe.x >= spacing) {
            const gapH = Math.max(128, 160 - s.score * 0.45);
            const baseGapY = 100 + Math.random() * (H - 210 - gapH) + gapH / 2;
            const shouldMove = s.score >= 8 && Math.random() > 0.45;
            const spawnShield = !s.hasShield && Math.random() > 0.84;
            s.pipes.push({
              x: W + 40,
              baseGapY,
              gapY: baseGapY,
              gapH,
              moveAmp: shouldMove ? 26 + Math.random() * 18 : 0,
              movePhase: Math.random() * Math.PI * 2,
              passed: false,
              starY: baseGapY + (Math.random() - 0.5) * (gapH * 0.3),
              starPhase: Math.random() * Math.PI * 2,
              starCollected: false,
              isShield: spawnShield
            });
          }

          for (let i = s.pipes.length - 1; i >= 0; i--) {
            const p = s.pipes[i];
            p.x -= speed * dt;
            if (p.moveAmp > 0) {
              const offset = Math.sin(now * 0.0022 + p.movePhase) * p.moveAmp;
              p.gapY = Math.max(95, Math.min(H - 115, p.baseGapY + offset));
              p.starY = p.gapY;
            }

            const topBottom = p.gapY - p.gapH / 2;
            const botTop = p.gapY + p.gapH / 2;

            // Star or Shield pickup
            if (!p.starCollected) {
              const dx = PLAYER_X - (p.x + PIPE_W / 2);
              const dy = s.y - p.starY;
              if (dx * dx + dy * dy < (PLAYER_R + 20) ** 2) {
                p.starCollected = true;
                s.happyTimer = 1;
                if (p.isShield) {
                  s.hasShield = true;
                  playReveal();
                  spawnParticles(p.x + PIPE_W / 2, p.starY, '#38bdf8', 14, 'dot');
                  spawnPopup(p.x + PIPE_W / 2, p.starY - 12, '🛡️ SHIELD!', '#0284c7');
                } else {
                  s.score += 3;
                  setScore(s.score);
                  playLike();
                  spawnParticles(p.x + PIPE_W / 2, p.starY, '#fde047', 14, 'dot');
                  spawnPopup(p.x + PIPE_W / 2, p.starY - 12, '+3 ⭐', '#f59e0b');
                }
              }
            }

            if (!p.passed && p.x + PIPE_W < PLAYER_X) {
              p.passed = true;
              s.score += 1;
              setScore(s.score);
              spawnPopup(PLAYER_X + 18, s.y - 30, '+1', '#ec4899');
            }

            const hitR = PLAYER_R - 5;
            if (PLAYER_X + hitR > p.x && PLAYER_X - hitR < p.x + PIPE_W) {
              if (s.y - hitR < topBottom || s.y + hitR > botTop) {
                handleHit();
              }
            }

            if (p.x + PIPE_W < -30) {
              s.pipes.splice(i, 1);
            }
          }

          if (s.y + PLAYER_R > H - 24 || s.y - PLAYER_R < 6) {
            handleHit();
          }
        } else {
          s.frame += dt;
        }

        // Layer 3: Glossy 3D pastel candy pipes & collectibles
        for (const p of s.pipes) {
          const topH = p.gapY - p.gapH / 2;
          const botY = p.gapY + p.gapH / 2;
          const botH = H - botY;

          const pipeGrad = ctx.createLinearGradient(p.x, 0, p.x + PIPE_W, 0);
          if (p.moveAmp > 0) {
            // Moving pipes have a cute purple-lavender tint so players spot them!
            pipeGrad.addColorStop(0, '#7e22ce');
            pipeGrad.addColorStop(0.28, '#d8b4fe');
            pipeGrad.addColorStop(0.55, '#a855f7');
            pipeGrad.addColorStop(1, '#6b21a8');
          } else {
            pipeGrad.addColorStop(0, '#db2777');
            pipeGrad.addColorStop(0.28, '#f9a8d4');
            pipeGrad.addColorStop(0.55, '#f472b6');
            pipeGrad.addColorStop(1, '#be185d');
          }

          ctx.fillStyle = pipeGrad;
          ctx.strokeStyle = p.moveAmp > 0 ? '#581c87' : '#831843';
          ctx.lineWidth = 3;

          ctx.beginPath();
          ctx.roundRect(p.x, -6, PIPE_W, topH + 6, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(p.x + 10, 0, 8, Math.max(0, topH - 22));
          ctx.fillStyle = pipeGrad;
          ctx.beginPath();
          ctx.roundRect(p.x - 6, topH - 24, PIPE_W + 12, 24, 9);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.roundRect(p.x, botY, PIPE_W, botH + 6, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(p.x + 10, botY + 24, 8, Math.max(0, botH - 24));
          ctx.fillStyle = pipeGrad;
          ctx.beginPath();
          ctx.roundRect(p.x - 6, botY, PIPE_W + 12, 24, 9);
          ctx.fill();
          ctx.stroke();

          if (!p.starCollected) {
            const sx = p.x + PIPE_W / 2;
            const sy = p.starY + Math.sin(now * 0.0045 + p.starPhase) * 5;
            ctx.save();
            ctx.translate(sx, sy);
            if (p.isShield) {
              ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
              ctx.beginPath();
              ctx.arc(0, 0, 21, 0, Math.PI * 2);
              ctx.fill();
              ctx.font = '24px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('🛡️', 0, 1);
            } else {
              ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
              ctx.beginPath();
              ctx.arc(0, 0, 21 + Math.sin(now * 0.006 + p.starPhase) * 2.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.rotate(Math.sin(now * 0.003 + p.starPhase) * 0.22);
              ctx.fillStyle = '#fde047';
              ctx.strokeStyle = '#ca8a04';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              for (let k = 0; k < 5; k++) {
                const a1 = (k * 2 * Math.PI) / 5 - Math.PI / 2;
                const a2 = a1 + Math.PI / 5;
                const r1 = 15;
                const r2 = 7;
                if (k === 0) ctx.moveTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
                else ctx.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
                ctx.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
              }
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        // Layer 4: Scrolling pastel cloud floor
        ctx.save();
        ctx.fillStyle = 'rgba(255, 241, 246, 0.92)';
        for (let gx = s.groundX - 64; gx < W + 64; gx += 64) {
          ctx.beginPath();
          ctx.arc(gx + 32, H - 6, 36, Math.PI, 0);
          ctx.fill();
        }
        ctx.restore();

        // Layer 5: Particles
        for (let i = s.particles.length - 1; i >= 0; i--) {
          const pt = s.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= 0.032 * dt;
          if (pt.life <= 0) {
            s.particles.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.life);
          ctx.translate(pt.x, pt.y);
          ctx.fillStyle = pt.color;
          if (pt.kind === 'feather') {
            ctx.rotate((pt.rot ?? 0) + (1 - pt.life) * 2);
            ctx.beginPath();
            ctx.ellipse(0, 0, pt.size, pt.size * 0.48, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Layer 6: Animated Mascot
        const wingAngle =
          s.phase === 'over'
            ? 0.65
            : s.flapImpulse > 0
              ? Math.sin(s.flapImpulse * Math.PI * 3.5) * 0.95 - 0.15
              : Math.sin(s.frame * 0.24) * 0.52;
        const tilt =
          s.phase === 'playing'
            ? Math.max(-0.4, Math.min(0.72, s.vy * 0.062))
            : s.phase === 'over'
              ? 0.45
              : Math.sin(s.frame * 0.08) * 0.08;
        const mood: MascotMood =
          s.phase === 'over'
            ? 'dizzy'
            : s.happyTimer > 0
              ? 'happy'
              : s.flapImpulse > 0.35
                ? 'jump'
                : 'normal';

        ctx.save();
        if (s.invulnTimer > 0 && Math.floor(s.invulnTimer / 4) % 2 === 0) {
          ctx.globalAlpha = 0.5;
        }
        drawAnimatedMascot(ctx, {
          mascot,
          variant: 'flappy',
          x: PLAYER_X,
          y: s.y,
          scale: 0.96,
          tilt,
          wingAngle,
          runPhase: s.frame * 0.15,
          isAirborne: true,
          mood,
          squashX: s.squashX,
          squashY: s.squashY,
          timeMs: now
        });
        ctx.restore();

        if (s.hasShield) {
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(PLAYER_X, s.y, 35 + Math.sin(now * 0.008) * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Layer 7: Popups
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
          ctx.font = '900 20px Prompt, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#ffffff';
          ctx.strokeText(pop.text, pop.x, pop.y);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, pop.y);
          ctx.restore();
        }

        // Event Banner
        if (s.bannerTimer > 0 && s.bannerText) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, s.bannerTimer / 25);
          ctx.fillStyle = 'rgba(126, 34, 206, 0.9)';
          ctx.beginPath();
          ctx.roundRect(W / 2 - 190, 70, 380, 36, 18);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 14px Prompt, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(s.bannerText, W / 2, 89);
          ctx.restore();
        }

        // Score HUD Pill
        ctx.save();
        const scoreLabel = String(s.score);
        ctx.font = '800 30px Prompt, sans-serif';
        const pillW = Math.max(88, ctx.measureText(scoreLabel).width + 44);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.65)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(W / 2 - pillW / 2, 16, pillW, 44, 22);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#be185d';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(scoreLabel, W / 2, 39);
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
            flap();
          }}
          className="block w-full h-auto cursor-pointer touch-none"
        />

        {phase === 'ready' && (
          <div
            onClick={flap}
            className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center bg-pink-950/20 backdrop-blur-[1px] p-4 text-center"
          >
            <div className="rounded-3xl border-2 border-pink-200 bg-white/95 backdrop-blur-md px-7 py-6 shadow-2xl space-y-3 max-w-sm">
              <p className="text-lg font-extrabold text-pink-700">
                {mascot === 'duck' ? '🐥 Flappy น้องเป็ด' : '🐻 Flappy น้องหมี'}
              </p>
              <p className="text-xs text-meekor-ink/75">
                บินลอดท่อ (มีท่อม่วงขยับได้ + ลมกรรโชก!) เก็บดาว ⭐ (+3 แต้ม) และเก็บ <strong>🛡️ โล่กันชน</strong>!
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-500 to-purple-500 px-5 py-2 text-xs font-extrabold text-white shadow">
                <Play className="h-3.5 w-3.5 fill-white" /> แตะเพื่อเริ่มบิน!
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
              <h3 className="text-xl font-black text-pink-700">จบเกมแล้ว! 💥</h3>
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-purple-500 py-2.5 text-sm font-extrabold text-white shadow-md hover:brightness-105"
              >
                <RotateCcw className="h-4 w-4" /> เล่นใหม่อีกครั้ง (Space)
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-meekor-ink/70 px-1">
        <span>🎮 แตะจอ / Spacebar • 🟣 ท่อม่วงขยับขึ้นลงได้!</span>
        <span>⭐ +3 แต้ม • 🛡️ โล่กันชน 1 ครั้ง • 🌬️ ลมกรรโชก</span>
      </div>
    </div>
  );
}
