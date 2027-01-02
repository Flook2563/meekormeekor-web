'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { MascotCharacterId } from '@meekor/shared';
import { playClick, playLike, playReveal, playTick, playVictory } from '@/lib/sfx';
import { loadGameImage, loadTransparentSprite, prepareHiDpiCanvas } from './spriteUtils';
import { drawAnimatedMascot, type MascotMood } from './mascotRenderer';

type BossState = 'away' | 'warning' | 'looking' | 'bathroom';

const W = 800;
const H = 450;

export function SneakyNapGame({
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
  const bgRef = useRef<HTMLImageElement | null>(null);
  const modAwayRef = useRef<HTMLCanvasElement | null>(null);
  const modLookRef = useRef<HTMLCanvasElement | null>(null);
  const modBoyLookRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [overReason, setOverReason] = useState<'caught' | 'exhausted'>('caught');
  const [isNewBest, setIsNewBest] = useState(false);

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'over',
    holding: false,
    score: 0,
    energy: 100, // Drains while awake -> forces sneaky naps!
    streakSec: 0,
    bossState: 'away' as BossState,
    bossTimer: 130,
    activeMod: 'girl' as 'girl' | 'boy',
    bossX: 618,
    bossTargetX: 618,
    bossHopY: 0,
    bossHopVy: 0,
    bossTurnAnim: 0, // 0..1 smooth squash-flip animation when turning!
    bossSquashX: 1,
    bossSquashY: 1,
    isFakeout: false,
    hammerY: -120,
    hammerHit: false,
    caughtFlash: 0,
    shake: 0,
    squashX: 1,
    squashY: 1,
    bannerText: '',
    bannerTimer: 0,
    roundCount: 0,
    particles: [] as Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }>
  });

  const spawnParticles = (x: number, y: number, color: string, count = 8) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 3.5;
      stateRef.current.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1,
        life: 1,
        color,
        size: 3 + Math.random() * 4
      });
    }
  };

  const resetAndStart = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.holding = false;
    s.score = 0;
    s.energy = 100;
    s.streakSec = 0;
    s.bossState = 'away';
    s.bossTimer = 110 + Math.random() * 70;
    s.activeMod = Math.random() > 0.5 ? 'girl' : 'boy';
    s.bossX = 760;
    s.bossTargetX = 618;
    s.bossHopY = 0;
    s.bossHopVy = -6;
    s.bossTurnAnim = 0;
    s.bossSquashX = 1;
    s.bossSquashY = 1;
    s.isFakeout = false;
    s.hammerY = -120;
    s.hammerHit = false;
    s.caughtFlash = 0;
    s.shake = 0;
    s.squashX = 1;
    s.squashY = 1;
    s.bannerText = '💤 กดค้างแอบงีบเติมพลังก่อนง่วงน็อก • ปล่อยมือทันทีตอน Mod จะหันมา!';
    s.bannerTimer = 140;
    s.roundCount = 0;
    s.particles = [];
    setScore(0);
    setOverReason('caught');
    setIsNewBest(false);
    setPhase('playing');
    onGameStart?.();
    playClick();
  }, [onGameStart]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (stateRef.current.phase !== 'playing') {
          resetAndStart();
        } else {
          stateRef.current.holding = true;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        stateRef.current.holding = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [resetAndStart]);

  useEffect(() => {
    let mounted = true;
    loadGameImage('/images/games/sneaky-bg.jpg')
      .then((img) => {
        if (mounted) bgRef.current = img;
      })
      .catch(() => {});
    loadTransparentSprite('/images/games/mod-girl-away.jpg')
      .then((sprite) => {
        if (mounted) modAwayRef.current = sprite;
      })
      .catch(() => {});
    loadTransparentSprite('/images/games/mod-girl-looking.jpg')
      .then((sprite) => {
        if (mounted) modLookRef.current = sprite;
      })
      .catch(() => {});
    loadTransparentSprite('/images/games/mod-boy-looking.jpg')
      .then((sprite) => {
        if (mounted) modBoyLookRef.current = sprite;
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();

    const triggerCaught = (reason: 'caught' | 'exhausted' = 'caught') => {
      const s = stateRef.current;
      if (s.phase === 'over') return;
      s.phase = 'over';
      s.holding = false;
      s.hammerHit = reason === 'caught';
      s.hammerY = 230;
      s.squashX = reason === 'caught' ? 1.75 : 1.15;
      s.squashY = reason === 'caught' ? 0.38 : 0.85;
      s.shake = 18;
      s.caughtFlash = 1;
      setOverReason(reason);
      setPhase('over');
      spawnParticles(280, 290, '#f43f5e', 24);
      const finalScore = Math.floor(s.score);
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
      const ctx = prepareHiDpiCanvas(canvasRef.current, W, H);

      if (ctx) {
        s.shake = Math.max(0, s.shake - 0.9 * dt);
        s.bannerTimer = Math.max(0, s.bannerTimer - dt);
        s.caughtFlash = Math.max(0, s.caughtFlash - 0.03 * dt);
        if (s.phase !== 'over') {
          s.squashX += (1 - s.squashX) * 0.16 * dt;
          s.squashY += (1 - s.squashY) * 0.16 * dt;
        }

        // Smooth Mod Character Physics (walk-in/out, lunge, hop, turn-around squash-and-stretch!)
        s.bossX += (s.bossTargetX - s.bossX) * 0.14 * dt;
        s.bossHopVy += 0.55 * dt;
        s.bossHopY += s.bossHopVy * dt;
        if (s.bossHopY > 0) {
          if (s.bossHopVy > 3) {
            s.bossSquashX = 1.16;
            s.bossSquashY = 0.86;
          }
          s.bossHopY = 0;
          s.bossHopVy = 0;
        }
        s.bossSquashX += (1 - s.bossSquashX) * 0.18 * dt;
        s.bossSquashY += (1 - s.bossSquashY) * 0.18 * dt;
        if (s.bossTurnAnim > 0) {
          s.bossTurnAnim = Math.max(0, s.bossTurnAnim - 0.11 * dt);
        }

        if (s.phase === 'playing') {
          // Boss AI cycle
          s.bossTimer -= dt;
          if (s.bossTimer <= 0) {
            if (s.bossState === 'away') {
              s.roundCount += 1;
              // Every 5th round: Mod goes to bathroom = 4.5s SAFE BONUS RUSH!
              if (s.roundCount % 5 === 0) {
                s.bossState = 'bathroom';
                s.bossTargetX = 870; // Smooth walk-out offscreen!
                s.bossTimer = 270;
                s.bannerText = '🚽 Mod ไปห้องน้ำ! กดค้างรัวๆ แต้ม x2 ปลอดภัย 100%!';
                s.bannerTimer = 150;
                playReveal();
              } else {
                s.bossState = 'warning';
                s.bossHopVy = -7.5; // Surprise hop!
                s.bossSquashX = 0.88;
                s.bossSquashY = 1.15;
                // Warning shrinks slightly as score grows (minimum 28 frames ~0.46s)
                s.bossTimer = Math.max(28, 52 - Math.floor(s.score / 60));
                s.isFakeout = s.roundCount >= 2 && Math.random() > 0.72;
                playTick(true);
              }
            } else if (s.bossState === 'warning') {
              if (s.isFakeout) {
                // Fakeout! Boss stays away!
                s.bossState = 'away';
                s.bossTargetX = 618;
                s.bossTimer = 65 + Math.random() * 55;
                s.bannerText = '😜 แกล้งหันหลอกเฉยๆ! หลอกให้ตกใจเล่น!';
                s.bannerTimer = 80;
                playClick();
              } else {
                s.bossState = 'looking';
                s.bossTargetX = 568; // Dramatic lunge toward desk!
                s.bossTurnAnim = 1; // Smooth spin-turn animation!
                s.bossSquashX = 1.18;
                s.bossSquashY = 0.88;
                s.bossTimer = 75 + Math.random() * 65;
                playTick(true);
              }
            } else {
              // Looking or Bathroom finished -> back to away (and tag-team switch Mod Girl <-> Mod Boy!)
              const wasBathroom = s.bossState === 'bathroom';
              s.bossState = 'away';
              s.bossTurnAnim = 1;
              if (wasBathroom || s.roundCount % 2 === 0) {
                s.activeMod = s.activeMod === 'girl' ? 'boy' : 'girl';
                s.bossX = 860; // Walk in fresh from the right!
                s.bossHopVy = -6;
                s.bannerText =
                  s.activeMod === 'boy'
                    ? '😎 พี่ชาย Mod ผมส้มมาเฝ้าแทนแล้ว!'
                    : '👩 พี่สาว Mod ผมเปียทองมาเฝ้าแทนแล้ว!';
                s.bannerTimer = 105;
              }
              s.bossTargetX = 618;
              s.bossTimer = Math.max(55, 115 - Math.floor(s.score / 35)) + Math.random() * 65;
              if (s.roundCount > 0) playLike();
            }
          }

          // Check caught!
          if (s.bossState === 'looking' && s.holding) {
            triggerCaught('caught');
          }

          // Score & Energy management (Energy drains when awake -> forces risking a nap!)
          if (s.holding && s.bossState !== 'looking') {
            s.streakSec += dt / 60;
            s.energy = Math.min(100, s.energy + 0.48 * dt);
            const mult = s.bossState === 'bathroom' ? 2 : 1 + Math.min(1.5, Math.floor(s.streakSec / 3) * 0.25);
            s.score += 0.42 * mult * dt;
            setScore(Math.floor(s.score));
            if (Math.random() < 0.14) {
              spawnParticles(295, 270, s.bossState === 'bathroom' ? '#fde047' : '#f472b6', 1);
            }
          } else {
            s.streakSec = Math.max(0, s.streakSec - 0.04 * dt);
            const drainRate = s.bossState === 'looking' ? 0.08 : 0.18 + Math.min(0.12, s.score * 0.0004);
            s.energy = Math.max(0, s.energy - drainRate * dt);
            if (s.energy <= 0) {
              triggerCaught('exhausted');
            }
          }
        }

        ctx.save();
        if (s.shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
        }

        // Custom AI-Generated Streamer Bedroom Background (with native anime desk, keyboard, boba & popcorn!)
        if (bgRef.current) {
          ctx.drawImage(bgRef.current, 0, 0, W, H);
          if (s.bossState === 'looking') {
            ctx.fillStyle = 'rgba(225, 29, 72, 0.14)';
            ctx.fillRect(0, 0, W, H);
          } else if (s.bossState === 'bathroom') {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.12)';
            ctx.fillRect(0, 0, W, H);
          }
        } else {
          const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
          bgGrad.addColorStop(0, '#f5f3ff');
          bgGrad.addColorStop(1, '#fce7f3');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, W, H);
        }

        // Animated Mascot seated neatly behind the native anime gaming desk! (NO ugly flat box!)
        const isSneaking = s.holding && s.phase === 'playing';
        const mood: MascotMood =
          s.phase === 'over'
            ? 'dizzy'
            : isSneaking
              ? now % 1200 > 600
                ? 'eat'
                : 'sleep'
              : s.bossState === 'looking'
                ? 'happy'
                : s.energy < 30
                  ? 'panic'
                  : 'normal';

        drawAnimatedMascot(ctx, {
          mascot,
          variant: 'sneaky',
          x: 205,
          y: s.phase === 'over' ? 316 : 292 + (isSneaking ? Math.sin(now * 0.015) * 3 : 0),
          scale: 1.55,
          wingAngle: isSneaking ? Math.sin(now * 0.025) * 0.45 : 0.15,
          earWiggle: isSneaking ? Math.sin(now * 0.02) * 0.25 : 0,
          mood,
          effect:
            s.phase === 'over'
              ? 'none'
              : !isSneaking && s.bossState === 'looking'
                ? 'angel'
                : s.bossState === 'warning' && isSneaking
                  ? 'sweat'
                  : 'none',
          squashX: s.squashX,
          squashY: s.squashY,
          timeMs: now
        });

        // Ban Hammer when caught!
        if (s.hammerHit) {
          ctx.save();
          ctx.translate(275, s.hammerY);
          ctx.rotate(-0.4);
          ctx.font = '68px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('🔨', 0, 0);
          ctx.restore();
        }

        // Pulsing red danger edge when energy is critically low (AFK countdown!)
        if (s.phase === 'playing' && s.energy < 32) {
          const pulse = 0.22 + Math.abs(Math.sin(now * 0.014)) * 0.25;
          ctx.save();
          ctx.strokeStyle = `rgba(225, 29, 72, ${pulse})`;
          ctx.lineWidth = 14;
          ctx.strokeRect(0, 0, W, H);
          ctx.restore();
        }

        // Boss / Mod Watch Character on the right side! (Tag-Team Chibi Blonde Girl <-> Red-Haired Boy with fluid animations!)
        if (s.bossState !== 'bathroom' || s.bossX < 840) {
          ctx.save();
          const bossX = s.bossX;
          const bossY = 290;
          const isMoving = Math.abs(s.bossTargetX - s.bossX) > 6;
          const walkStep = isMoving ? Math.abs(Math.sin(now * 0.025)) * -10 : 0;
          const walkTilt = isMoving ? Math.sin(now * 0.025) * 0.07 : Math.sin(now * 0.0035) * 0.025;

          // Red sight cone when looking!
          if (s.bossState === 'looking') {
            const coneGrad = ctx.createLinearGradient(bossX - 24, bossY - 40, 150, bossY - 20);
            coneGrad.addColorStop(0, 'rgba(244, 63, 94, 0.42)');
            coneGrad.addColorStop(1, 'rgba(244, 63, 94, 0.04)');
            ctx.fillStyle = coneGrad;
            ctx.beginPath();
            ctx.moveTo(bossX - 26, bossY - 52);
            ctx.lineTo(130, 110);
            ctx.lineTo(130, 405);
            ctx.closePath();
            ctx.fill();
          }

          // Floor shadow under Mod (scales softly with hop!)
          const hopRatio = Math.max(0.65, 1 + (s.bossHopY + walkStep) / 60);
          ctx.fillStyle = 'rgba(61, 35, 53, 0.22)';
          ctx.beginPath();
          ctx.ellipse(bossX, bossY + 84, 48 * hopRatio, 12 * hopRatio, 0, 0, Math.PI * 2);
          ctx.fill();

          const bossShake = s.bossState === 'warning' ? (Math.random() - 0.5) * 7 : 0;
          const breathWave = Math.sin(now * 0.0055);
          const breathScaleX = 1 - breathWave * 0.018;
          const breathScaleY = 1 + breathWave * 0.024;
          const turnFlipScaleX = s.bossTurnAnim > 0 ? Math.max(0.18, Math.abs(Math.cos(s.bossTurnAnim * Math.PI))) : 1;

          ctx.translate(bossX + bossShake, bossY + s.bossHopY + walkStep + breathWave * 2);
          ctx.rotate(walkTilt);

          // Select sprite: Mod Girl has dedicated away+looking; Mod Boy flips looking sprite smoothly when turned away!
          const isBoy = s.activeMod === 'boy';
          const boyFlipAway = isBoy && s.bossState !== 'looking' ? -1 : 1;
          ctx.scale(
            boyFlipAway * s.bossSquashX * breathScaleX * turnFlipScaleX,
            s.bossSquashY * breathScaleY
          );

          const sprite = isBoy
            ? modBoyLookRef.current
            : s.bossState === 'looking'
              ? modLookRef.current
              : modAwayRef.current;

          if (sprite) {
            const targetH = 182;
            const aspect = sprite.width / Math.max(1, sprite.height);
            const drawW = targetH * aspect;
            ctx.drawImage(sprite, -drawW / 2, -targetH / 2, drawW, targetH);
          } else {
            ctx.fillStyle = s.bossState === 'looking' ? '#e11d48' : '#6366f1';
            ctx.beginPath();
            ctx.roundRect(-30, -35, 60, 90, 22);
            ctx.fill();
          }

          // Undo horizontal flip before drawing text/badges above head!
          ctx.scale(boyFlipAway / (s.bossSquashX * breathScaleX * turnFlipScaleX), 1 / (s.bossSquashY * breathScaleY));
          ctx.rotate(-walkTilt);

          if (s.bossState === 'away') {
            ctx.fillStyle = '#475569';
            ctx.font = '800 18px Prompt, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('🎵', 0, -104 + Math.sin(now * 0.008) * 3);
          }

          // Big warning exclamation badge
          if (s.bossState === 'warning') {
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, -114, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 26px Prompt, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', 0, -113);
          } else if (s.bossState === 'looking') {
            ctx.fillStyle = '#e11d48';
            ctx.beginPath();
            ctx.roundRect(-72, -126, 144, 30, 15);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = '800 13px Prompt, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(isBoy ? '😎 จ้องอยู่นะ!' : '👁️ จับตาดูอยู่!', 0, -111);
          }
          ctx.restore();
        }
        if (s.bossState === 'bathroom') {
          // Empty chair while Mod is in bathroom!
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.strokeStyle = '#eab308';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(535, 210, 175, 62, 18);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#a16207';
          ctx.font = '800 15px Prompt, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('🚽 Mod ไปห้องน้ำ!', 622, 236);
          ctx.font = '700 12px Prompt, sans-serif';
          ctx.fillText('กดค้างปั๊มแต้ม x2 เลย!', 622, 256);
          ctx.restore();
        }

        // Particles
        for (let i = s.particles.length - 1; i >= 0; i--) {
          const pt = s.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= 0.035 * dt;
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

        // Status Pill (Top Left)
        ctx.save();
        const statusBg =
          s.bossState === 'looking'
            ? 'rgba(225, 29, 72, 0.92)'
            : s.bossState === 'warning'
              ? 'rgba(245, 158, 11, 0.94)'
              : s.bossState === 'bathroom'
                ? 'rgba(22, 163, 74, 0.92)'
                : 'rgba(99, 102, 241, 0.9)';
        ctx.fillStyle = statusBg;
        ctx.beginPath();
        ctx.roundRect(18, 16, 225, 40, 20);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 14px Prompt, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const statusLabel =
          s.bossState === 'looking'
            ? '🛑 ห้ามขยับ! Mod มองอยู่'
            : s.bossState === 'warning'
              ? '⚠️ ระวัง! กำลังจะหันมา!'
              : s.bossState === 'bathroom'
                ? '🚽 ปลอดภัย x2! กดค้างเลย'
                : '✅ ปลอดภัย! กดค้างแอบงีบได้';
        ctx.fillText(statusLabel, 130, 36);
        ctx.restore();

        // Energy / Sleepiness Gauge right below Status Pill (Top Left)
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = s.energy < 28 ? '#e11d48' : '#a855f7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(18, 62, 225, 34, 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = s.energy < 28 ? '#e11d48' : '#6b21a8';
        ctx.font = '800 10.5px Prompt, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(
          s.energy < 28 ? `😵 ง่วงจะน็อกแล้ว! (${Math.round(s.energy)}%)` : `⚡ พลังงาน (${Math.round(s.energy)}%)`,
          28,
          75
        );
        ctx.fillStyle = '#f3e8ff';
        ctx.beginPath();
        ctx.roundRect(28, 82, 205, 8, 4);
        ctx.fill();
        ctx.fillStyle = s.energy < 28 ? '#ef4444' : s.energy < 55 ? '#f59e0b' : '#22c55e';
        ctx.beginPath();
        ctx.roundRect(28, 82, Math.max(4, (205 * s.energy) / 100), 8, 4);
        ctx.fill();
        ctx.restore();

        // Score Pill (Top Right)
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(W - 175, 16, 157, 46, 18);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#be185d';
        ctx.font = '800 22px Prompt, sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.floor(s.score).toLocaleString()} pts`, W - 32, 39);
        ctx.restore();

        // Banner
        if (s.bannerTimer > 0 && s.bannerText) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, s.bannerTimer / 25);
          ctx.fillStyle = 'rgba(126, 34, 206, 0.9)';
          ctx.beginPath();
          ctx.roundRect(W / 2 - 225, 70, 450, 34, 17);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 13px Prompt, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(s.bannerText, W / 2, 88);
          ctx.restore();
        }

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
            if (stateRef.current.phase !== 'playing') resetAndStart();
            else stateRef.current.holding = true;
          }}
          onPointerUp={() => {
            stateRef.current.holding = false;
          }}
          onPointerLeave={() => {
            stateRef.current.holding = false;
          }}
          onPointerCancel={() => {
            stateRef.current.holding = false;
          }}
          className="block w-full h-auto cursor-pointer touch-none"
        />

        {phase === 'ready' && (
          <div
            onClick={resetAndStart}
            className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center bg-pink-950/20 backdrop-blur-[1px] p-4 text-center"
          >
            <div className="rounded-3xl border-2 border-pink-200 bg-white/95 backdrop-blur-md px-7 py-6 shadow-2xl space-y-3 max-w-sm">
              <p className="text-lg font-extrabold text-pink-700">
                💤 แอบงีบ / แอบกินขนมไม่ให้ Mod จับได้!
              </p>
              <p className="text-xs text-meekor-ink/75">
                <strong>กดค้าง (Space / แตะจอค้าง)</strong> เพื่อแอบกินขนม-งีบปั๊มคะแนน แต่เมื่อ Mod ขึ้นเตือน <strong>!</strong> ต้องรีบ <strong>ปล่อยมือ</strong> ทำหน้าเนียนก่อนโดนค้อนแบน 🔨!
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-500 to-pink-500 px-5 py-2.5 text-xs font-extrabold text-white shadow">
                <Play className="h-3.5 w-3.5 fill-white" /> เริ่มแอบอู้งาน!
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
              <h3 className="text-xl font-black text-rose-600">
                {overReason === 'exhausted' ? '😵 ง่วงน็อกหลับคาโต๊ะ!' : 'โดน Mod จับได้! 🔨'}
              </h3>
              <p className="text-xs text-meekor-ink/65">
                {overReason === 'exhausted'
                  ? 'ฝืนไม่ยอมแอบงีบนานเกินไปจนพลังงานหมดเกลี้ยง!'
                  : 'โดนค้อนแบนทุบหัวแบนเป็นแพนเค้กเลย!'}
              </p>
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-pink-500 py-2.5 text-sm font-extrabold text-white shadow-md hover:brightness-105"
              >
                <RotateCcw className="h-4 w-4" /> เล่นใหม่อีกครั้ง (Space)
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-meekor-ink/70 px-1">
        <span>🎮 กดค้าง Space / แตะจอค้าง = แอบงีบ-กินขนม • ปล่อยมือ = ทำหน้าเนียน 😇</span>
        <span>😜 ระวัง Mod แกล้งหันหลอก • 🚽 ช่วงไปห้องน้ำ แต้ม x2!</span>
      </div>
    </div>
  );
}
