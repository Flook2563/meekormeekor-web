'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { MascotCharacterId } from '@meekor/shared';
import { playClick, playLike, playReveal, playVictory } from '@/lib/sfx';
import { loadGameImage, prepareHiDpiCanvas } from './spriteUtils';
import { drawAnimatedMascot, type MascotMood } from './mascotRenderer';

interface Obstacle {
  x: number;
  w: number;
  h: number;
  y: number;
  kind: 'bush' | 'fence' | 'cloud';
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  warnTimer: number; // > 0 shows red warning marker at top before dropping
  targetX: number;
}

interface Treat {
  x: number;
  y: number;
  emoji: string;
  points: number;
  phase: number;
  powerup?: 'shield' | 'magnet';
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

type ActiveEventType = 'none' | 'fever' | 'storm';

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
    invulnTimer: 0,
    // Power-ups & Combo
    hasShield: false,
    magnetTimer: 0,
    combo: 0,
    comboDecay: 0,
    // Dynamic Events
    eventType: 'none' as ActiveEventType,
    eventTimer: 0,
    eventBanner: '',
    bannerTimer: 0,
    nextEventScore: 110,
    meteorCooldown: 0,
    feverTreatCooldown: 0,
    nextObsIn: 60,
    obstacles: [] as Obstacle[],
    meteors: [] as Meteor[],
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
      const spd = 1.5 + Math.random() * 3.8;
      stateRef.current.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd - 0.8,
        vy: Math.sin(angle) * spd - 1.2,
        life: 1,
        color,
        size: 3 + Math.random() * 4.5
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
    s.invulnTimer = 0;
    s.hasShield = false;
    s.magnetTimer = 0;
    s.combo = 0;
    s.comboDecay = 0;
    s.eventType = 'none';
    s.eventTimer = 0;
    s.eventBanner = '';
    s.bannerTimer = 0;
    s.nextEventScore = 110;
    s.meteorCooldown = 0;
    s.feverTreatCooldown = 0;
    s.nextObsIn = 55;
    s.obstacles = [];
    s.meteors = [];
    s.treats = [];
    s.particles = [];
    s.popups = [];
    setScore(0);
    setIsNewBest(false);
    setPhase('playing');
    onGameStart?.();
    playClick();
  }, [onGameStart]);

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

  const fastFall = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'playing' && s.y < GROUND_Y - 8) {
      s.vy = Math.max(s.vy, 14);
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        jump();
      } else if (e.code === 'ArrowDown' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        fastFall();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [jump, fastFall]);

  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();

    const handleHit = (liveScore: number) => {
      const s = stateRef.current;
      if (s.invulnTimer > 0) return;
      if (s.hasShield) {
        // Shield absorbs the hit!
        s.hasShield = false;
        s.invulnTimer = 55;
        s.shake = 9;
        playReveal();
        spawnParticles(PLAYER_X, s.y - PLAYER_SIZE / 2, '#38bdf8', 22);
        spawnPopup(PLAYER_X, s.y - 68, '🛡️ โล่กันไว้!', '#0284c7');
        return;
      }
      if (s.phase === 'over') return;
      s.phase = 'over';
      s.shake = 14;
      setPhase('over');
      spawnParticles(PLAYER_X, s.y - PLAYER_SIZE / 2, '#fb7185', 22);
      if (liveScore > bestScore && liveScore > 0) {
        setIsNewBest(true);
        playVictory();
      }
      onGameOver(liveScore);
    };

    const loop = (now: number) => {
      const dt = Math.min(2, (now - lastTime) / 16.666);
      lastTime = now;

      const s = stateRef.current;
      const ctx = prepareHiDpiCanvas(canvasRef.current, W, H);

      if (ctx) {
        const totalScore = Math.floor(s.distance) + s.bonus;
        const baseSpeed = Math.min(11.5, 5.8 + totalScore * 0.0075);
        const speed =
          s.phase === 'playing'
            ? s.eventType === 'fever'
              ? baseSpeed * 1.28
              : baseSpeed
            : 1.5;

        // Night mode cycle every 220 points
        const nightPhase = Math.floor(totalScore / 220) % 2 === 1 && s.phase === 'playing';

        s.bgX = (s.bgX - speed * 0.42 * dt) % W;
        s.groundX = (s.groundX - speed * dt) % 80;
        s.happyTimer = Math.max(0, s.happyTimer - 0.025 * dt);
        s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        s.magnetTimer = Math.max(0, s.magnetTimer - dt);
        s.bannerTimer = Math.max(0, s.bannerTimer - dt);
        s.comboDecay = Math.max(0, s.comboDecay - dt);
        if (s.comboDecay <= 0) s.combo = 0;

        s.squashX += (1 - s.squashX) * 0.18 * dt;
        s.squashY += (1 - s.squashY) * 0.18 * dt;
        s.shake = Math.max(0, s.shake - 0.9 * dt);
        if (s.flipSpin > 0) {
          s.flipSpin = Math.max(0, s.flipSpin - 0.34 * dt);
        }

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
          grad.addColorStop(0, '#fed7aa');
          grad.addColorStop(0.6, '#fbcfe8');
          grad.addColorStop(1, '#bbf7d0');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, W, H);
        }

        // Atmospheric Overlays (Night / Fever / Storm)
        if (s.eventType === 'fever') {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
          ctx.fillRect(0, 0, W, H);
        } else if (s.eventType === 'storm') {
          ctx.fillStyle = 'rgba(49, 46, 129, 0.34)';
          ctx.fillRect(0, 0, W, H);
        } else if (nightPhase) {
          ctx.fillStyle = 'rgba(30, 27, 75, 0.36)';
          ctx.fillRect(0, 0, W, H);
          // Crescent Moon
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(W - 90, 75, 22, 0, Math.PI * 2);
          ctx.fill();
        }

        // Speed lines during Fever or High Speed
        if (s.phase === 'playing' && (speed > 8.0 || s.eventType === 'fever')) {
          ctx.save();
          ctx.strokeStyle =
            s.eventType === 'fever'
              ? 'rgba(253, 224, 71, 0.55)'
              : 'rgba(255, 255, 255, 0.35)';
          ctx.lineWidth = s.eventType === 'fever' ? 3 : 2;
          for (let i = 0; i < 7; i++) {
            const lx = W - ((now * 0.85 + i * 175) % (W + 140)) + 70;
            const ly = 50 + i * 42;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx + 55, ly);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Layer 3: Layered kawaii pastel meadow ground
        ctx.save();
        // Warm cream soil base
        const soilGrad = ctx.createLinearGradient(0, GROUND_Y + 14, 0, H);
        soilGrad.addColorStop(0, '#fde68a');
        soilGrad.addColorStop(1, '#fed7aa');
        ctx.fillStyle = soilGrad;
        ctx.fillRect(0, GROUND_Y + 12, W, H - GROUND_Y - 12);

        // Soft top grass band
        const grassGrad = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 20);
        grassGrad.addColorStop(0, s.eventType === 'fever' ? '#fbbf24' : '#6ee7b7');
        grassGrad.addColorStop(1, s.eventType === 'fever' ? '#f59e0b' : '#34d399');
        ctx.fillStyle = grassGrad;
        ctx.fillRect(0, GROUND_Y, W, 16);

        // Scalloped grass rim + tufts + cute flowers
        for (let gx = s.groundX - 80; gx < W + 80; gx += 80) {
          ctx.fillStyle = s.eventType === 'fever' ? '#f59e0b' : '#34d399';
          ctx.beginPath();
          ctx.arc(gx + 20, GROUND_Y + 15, 11, 0, Math.PI);
          ctx.arc(gx + 44, GROUND_Y + 15, 9, 0, Math.PI);
          ctx.arc(gx + 66, GROUND_Y + 15, 12, 0, Math.PI);
          ctx.fill();

          // Grass blades
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.moveTo(gx + 14, GROUND_Y + 2);
          ctx.lineTo(gx + 18, GROUND_Y - 7);
          ctx.lineTo(gx + 22, GROUND_Y + 2);
          ctx.fill();

          // Soft pebble on path
          ctx.fillStyle = 'rgba(217, 119, 6, 0.16)';
          ctx.beginPath();
          ctx.ellipse(gx + 30, GROUND_Y + 38, 10, 4, 0, 0, Math.PI * 2);
          ctx.fill();

          // 5-petal mini blossom
          ctx.fillStyle = '#fbcfe8';
          for (let p = 0; p < 5; p++) {
            const a = (p * Math.PI * 2) / 5;
            ctx.beginPath();
            ctx.arc(gx + 60 + Math.cos(a) * 4, GROUND_Y + 32 + Math.sin(a) * 4, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(gx + 60, GROUND_Y + 32, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (s.phase === 'playing') {
          s.frame += dt;
          s.runPhase += speed * 0.068 * dt;
          const scoreMult = s.eventType === 'fever' ? 2 : 1;
          s.distance += speed * 0.032 * scoreMult * dt;
          const liveScore = Math.floor(s.distance) + s.bonus;
          setScore(liveScore);

          // Trigger Dynamic Events!
          if (s.eventType !== 'none') {
            s.eventTimer -= dt;
            if (s.eventTimer <= 0) {
              s.eventType = 'none';
              s.eventBanner = '✨ จบอีเวนต์! ลุยต่อ!';
              s.bannerTimer = 85;
            }
          } else if (liveScore >= s.nextEventScore) {
            const pickFever = Math.random() > 0.45;
            s.eventType = pickFever ? 'fever' : 'storm';
            s.eventTimer = pickFever ? 420 : 380; // ~6.5–7 seconds
            s.eventBanner = pickFever
              ? '🔥 FEVER RUSH! สปีดพุ่ง + ฝนขนม แต้ม x2!'
              : '⛈️ STORM WARNING! ระวังลูกไฟตกจากฟ้า!';
            s.bannerTimer = 150;
            s.nextEventScore = liveScore + 150 + Math.floor(Math.random() * 60);
            playReveal();
          }

          // Event-specific spawns (balanced Fever pacing so scores stay rewarding without inflating)
          if (s.eventType === 'fever') {
            s.feverTreatCooldown -= dt;
            if (s.feverTreatCooldown <= 0) {
              s.treats.push({
                x: W + 20,
                y: GROUND_Y - 45 - Math.random() * 140,
                emoji: Math.random() > 0.5 ? '⭐' : '💖',
                points: 8,
                phase: Math.random() * Math.PI * 2,
                collected: false
              });
              s.feverTreatCooldown = 26;
            }
          } else if (s.eventType === 'storm') {
            s.meteorCooldown -= dt;
            if (s.meteorCooldown <= 0) {
              const targetX = PLAYER_X + 180 + Math.random() * 240;
              s.meteors.push({
                x: targetX + 120,
                y: -30,
                vx: -3.2,
                vy: 7.4,
                warnTimer: 36,
                targetX
              });
              s.meteorCooldown = 52 + Math.random() * 25;
            }
          }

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
              s.squashX = 1.22;
              s.squashY = 0.8;
              spawnParticles(PLAYER_X, GROUND_Y, '#bbf7d0', 5);
            }
          }

          // Spawn obstacles + treats + powerups
          s.nextObsIn -= dt;
          if (s.nextObsIn <= 0) {
            const roll = Math.random();
            let obs: Obstacle;
            if (liveScore > 90 && roll > 0.7) {
              obs = { x: W + 40, w: 54, h: 34, y: GROUND_Y - 110, kind: 'cloud' };
            } else if (roll > 0.45) {
              obs = { x: W + 40, w: 40, h: 52, y: GROUND_Y - 52, kind: 'fence' };
            } else {
              obs = { x: W + 40, w: 48, h: 38, y: GROUND_Y - 38, kind: 'bush' };
            }
            s.obstacles.push(obs);

            // Power-up or treat spawn
            const pRoll = Math.random();
            const phase = Math.random() * Math.PI * 2;
            if (pRoll > 0.9 && !s.hasShield) {
              s.treats.push({
                x: obs.x + 120,
                y: GROUND_Y - 110,
                emoji: '🛡️',
                points: 20,
                phase,
                powerup: 'shield',
                collected: false
              });
            } else if (pRoll > 0.82 && s.magnetTimer <= 0) {
              s.treats.push({
                x: obs.x + 120,
                y: GROUND_Y - 115,
                emoji: '🧲',
                points: 20,
                phase,
                powerup: 'magnet',
                collected: false
              });
            } else if (pRoll > 0.22) {
              const treat: Treat =
                pRoll > 0.65
                  ? { x: obs.x + 18, y: obs.y - 68, emoji: '⭐', points: 25, phase, collected: false }
                  : pRoll > 0.4
                    ? { x: obs.x + 18, y: obs.y - 58, emoji: '💖', points: 15, phase, collected: false }
                    : { x: obs.x + 125, y: GROUND_Y - 46, emoji: '🍓', points: 10, phase, collected: false };
              s.treats.push(treat);
            }

            const minGap = Math.max(40, 74 - liveScore * 0.045);
            s.nextObsIn = minGap + Math.random() * 40;
          }

          const px1 = PLAYER_X - 17;
          const px2 = PLAYER_X + 17;
          const py1 = s.y - PLAYER_SIZE + 12;
          const py2 = s.y - 4;

          // Update obstacles
          for (let i = s.obstacles.length - 1; i >= 0; i--) {
            const o = s.obstacles[i];
            o.x -= speed * dt;
            if (px2 > o.x + 6 && px1 < o.x + o.w - 6 && py2 > o.y + 6 && py1 < o.y + o.h - 6) {
              handleHit(liveScore);
            }
            if (o.x + o.w < -40) s.obstacles.splice(i, 1);
          }

          // Update storm meteors
          for (let i = s.meteors.length - 1; i >= 0; i--) {
            const m = s.meteors[i];
            if (m.warnTimer > 0) {
              m.warnTimer -= dt;
              m.targetX -= speed * 0.25 * dt;
              m.x = m.targetX + 110;
            } else {
              m.x += (m.vx - speed * 0.35) * dt;
              m.y += m.vy * dt;
              const dx = PLAYER_X - m.x;
              const dy = s.y - PLAYER_SIZE / 2 - m.y;
              if (dx * dx + dy * dy < 32 * 32) {
                s.meteors.splice(i, 1);
                handleHit(liveScore);
                continue;
              }
              if (m.y >= GROUND_Y) {
                spawnParticles(m.x, GROUND_Y, '#fb923c', 10);
                s.meteors.splice(i, 1);
              }
            }
          }

          // Update treats & magnet pull
          for (let i = s.treats.length - 1; i >= 0; i--) {
            const t = s.treats[i];
            t.x -= speed * dt;

            if (s.magnetTimer > 0 && !t.collected) {
              const dx = PLAYER_X - t.x;
              const dy = s.y - PLAYER_SIZE / 2 - t.y;
              const dist = Math.hypot(dx, dy);
              if (dist < 230 && dist > 1) {
                t.x += (dx / dist) * 11 * dt;
                t.y += (dy / dist) * 11 * dt;
              }
            }

            if (!t.collected) {
              const dx = PLAYER_X - t.x;
              const dy = s.y - PLAYER_SIZE / 2 - t.y;
              if (dx * dx + dy * dy < 38 * 38) {
                t.collected = true;
                s.happyTimer = 1;
                if (t.powerup === 'shield') {
                  s.hasShield = true;
                  playReveal();
                  spawnParticles(t.x, t.y, '#38bdf8', 14);
                  spawnPopup(t.x, t.y - 14, '🛡️ SHIELD!', '#0284c7');
                } else if (t.powerup === 'magnet') {
                  s.magnetTimer = 360;
                  playReveal();
                  spawnParticles(t.x, t.y, '#a855f7', 14);
                  spawnPopup(t.x, t.y - 14, '🧲 MAGNET!', '#7e22ce');
                } else {
                  s.combo += 1;
                  s.comboDecay = 160;
                  const feverMult = s.eventType === 'fever' ? 2 : 1;
                  const comboBonus = s.combo >= 3 ? Math.min(8, s.combo * 2) : 0;
                  const gained = (t.points + comboBonus) * feverMult;
                  s.bonus += gained;
                  setScore(Math.floor(s.distance) + s.bonus);
                  playLike();
                  spawnParticles(t.x, t.y, '#fde047', 12);
                  spawnPopup(
                    t.x,
                    t.y - 12,
                    s.combo >= 3 ? `+${gained} 🔥x${s.combo}` : `+${gained} ${t.emoji}`,
                    s.eventType === 'fever' ? '#d97706' : '#db2777'
                  );
                }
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

        // Draw Storm Meteors & Warning Markers
        for (const m of s.meteors) {
          ctx.save();
          if (m.warnTimer > 0) {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
            ctx.setLineDash([6, 6]);
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(m.targetX + 110, 20);
            ctx.lineTo(m.targetX, GROUND_Y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(m.targetX + 60, 34, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 18px Prompt, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', m.targetX + 60, 35);
          } else {
            // Fiery meteor ball
            ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
            ctx.beginPath();
            ctx.arc(m.x, m.y, 24, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = '28px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('☄️', m.x, m.y);
          }
          ctx.restore();
        }

        // Draw treats & powerups
        for (const t of s.treats) {
          ctx.save();
          const bob = Math.sin(now * 0.005 + t.phase) * 4.5;
          ctx.fillStyle = t.powerup === 'shield'
            ? 'rgba(56, 189, 248, 0.35)'
            : t.powerup === 'magnet'
              ? 'rgba(168, 85, 247, 0.35)'
              : 'rgba(255, 255, 255, 0.45)';
          ctx.beginPath();
          ctx.arc(t.x, t.y + bob, t.powerup ? 22 : 18, 0, Math.PI * 2);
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

        // Animated Mascot
        const isAirborne = s.y < GROUND_Y - 2;
        const runBob = !isAirborne && s.phase !== 'over' ? Math.abs(Math.sin(s.runPhase)) * 6 : 0;
        const mascotY = s.y - PLAYER_SIZE / 2 - runBob;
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
            : s.happyTimer > 0 || s.eventType === 'fever'
              ? 'happy'
              : isAirborne
                ? 'jump'
                : 'normal';

        ctx.save();
        if (s.invulnTimer > 0 && Math.floor(s.invulnTimer / 4) % 2 === 0) {
          ctx.globalAlpha = 0.5;
        }
        drawAnimatedMascot(ctx, {
          mascot,
          variant: 'runner',
          x: PLAYER_X,
          y: mascotY,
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
        ctx.restore();

        // Shield Bubble Aura
        if (s.hasShield) {
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(PLAYER_X, mascotY, 37 + Math.sin(now * 0.008) * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Magnet Ring Aura
        if (s.magnetTimer > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
          ctx.setLineDash([8, 6]);
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(PLAYER_X, mascotY, 46, now * 0.005, now * 0.005 + Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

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

        // Event Announcement Banner
        if (s.bannerTimer > 0 && s.eventBanner) {
          ctx.save();
          const alpha = Math.min(1, s.bannerTimer / 25);
          ctx.globalAlpha = alpha;
          ctx.fillStyle =
            s.eventType === 'storm'
              ? 'rgba(225, 29, 72, 0.92)'
              : s.eventType === 'fever'
                ? 'rgba(217, 119, 6, 0.94)'
                : 'rgba(147, 51, 234, 0.9)';
          ctx.beginPath();
          ctx.roundRect(W / 2 - 220, 18, 440, 38, 19);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 15px Prompt, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(s.eventBanner, W / 2, 38);
          ctx.restore();
        }

        // Active Buff Badges (Top Left)
        if (s.phase === 'playing') {
          let bx = 18;
          ctx.save();
          ctx.font = '700 12px Prompt, sans-serif';
          if (s.hasShield) {
            ctx.fillStyle = 'rgba(2, 132, 199, 0.88)';
            ctx.beginPath();
            ctx.roundRect(bx, 16, 84, 26, 13);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.fillText('🛡️ โล่พร้อม', bx + 12, 33);
            bx += 92;
          }
          if (s.magnetTimer > 0) {
            ctx.fillStyle = 'rgba(126, 34, 206, 0.88)';
            ctx.beginPath();
            ctx.roundRect(bx, 16, 92, 26, 13);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.fillText(`🧲 ${Math.ceil(s.magnetTimer / 60)}s`, bx + 14, 33);
            bx += 100;
          }
          if (s.eventType === 'fever') {
            ctx.fillStyle = 'rgba(217, 119, 6, 0.92)';
            ctx.beginPath();
            ctx.roundRect(bx, 16, 96, 26, 13);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.fillText(`🔥 x2 (${Math.ceil(s.eventTimer / 60)}s)`, bx + 10, 33);
          }
          ctx.restore();
        }

        // HUD Score + Speed Pill
        const hudScore = Math.floor(s.distance) + s.bonus;
        const speedMult = (speed / 5.8).toFixed(1);
        ctx.save();
        const scoreText = `${hudScore.toLocaleString()} pts`;
        ctx.font = '800 22px Prompt, sans-serif';
        const pillW = Math.max(122, ctx.measureText(scoreText).width + 32);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.strokeStyle =
          s.eventType === 'fever' ? 'rgba(245, 158, 11, 0.85)' : 'rgba(244, 114, 182, 0.65)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(W - pillW - 18, 14, pillW, s.phase === 'playing' ? 54 : 40, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#be185d';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(scoreText, W - 32, 34);

        if (s.phase === 'playing') {
          ctx.font = '700 12px Prompt, sans-serif';
          ctx.fillStyle = s.eventType === 'fever' ? '#d97706' : '#7e22ce';
          ctx.fillText(`⚡ ความเร็ว ${speedMult}x`, W - 32, 54);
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
            <div className="rounded-3xl border-2 border-pink-200 bg-white/95 backdrop-blur-md px-7 py-6 shadow-2xl space-y-3 max-w-sm">
              <p className="text-lg font-extrabold text-pink-700">
                {mascot === 'duck' ? '🐥 น้องเป็ด Dash Runner' : '🐻 น้องหมี Dash Runner'}
              </p>
              <p className="text-xs text-meekor-ink/75">
                กระโดดตีลังกา 2 ชั้น หลบสิ่งกีดขวาง + เก็บ <strong>🛡️ โล่ / 🧲 แม่เหล็ก</strong> และลุ้นด่านพิเศษ <strong>🔥 Fever Rush x2</strong> & <strong>⛈️ พายุลูกไฟ</strong>!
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
        <span>🎮 แตะจอ / Spacebar = กระโดด 2 ชั้น • ↓ = พุ่งลงพื้นไว</span>
        <span>🛡️ โล่กันชน • 🧲 ดูดขนม • 🔥 Fever x2 • ⛈️ พายุลูกไฟ</span>
      </div>
    </div>
  );
}
