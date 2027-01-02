'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { MascotCharacterId } from '@meekor/shared';
import { playClick, playLike, playReveal, playVictory } from '@/lib/sfx';
import { loadGameImage, prepareHiDpiCanvas } from './spriteUtils';
import { drawAnimatedMascot, type MascotMood } from './mascotRenderer';

interface Target {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  emoji: string;
  label: string;
  kind: 'spam' | 'boss' | 'friendly' | 'bomb';
  hp: number;
  maxHp: number;
  points: number;
  life: number;
  maxLife: number;
  hitFlash: number;
}

interface SlapRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
}

const W = 800;
const H = 450;

const SPAM_TYPES = [
  { emoji: '🤖', label: 'บอทสแปม', points: 15, r: 30 },
  { emoji: '🦟', label: 'ยุงกวนไลฟ์', points: 20, r: 26 },
  { emoji: '😈', label: 'เกรียนสปอยล์', points: 24, r: 29 }
];

export function SlapSpamGame({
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
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'over',
    score: 0,
    hearts: 3,
    timeLeft: 45,
    combo: 0,
    goldenTimer: 0,
    raidTimer: 0,
    nextRaidAt: 28,
    spawnIn: 24,
    nextId: 1,
    mascotX: W / 2,
    mascotTargetX: W / 2,
    mascotMoodTimer: 0,
    mascotBadTimer: 0,
    swingAnim: 0,
    shake: 0,
    bannerText: '',
    bannerTimer: 0,
    targets: [] as Target[],
    rings: [] as SlapRing[],
    popups: [] as Array<{ x: number; y: number; text: string; color: string; life: number }>
  });

  const resetAndStart = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.score = 0;
    s.hearts = 3;
    s.timeLeft = 45;
    s.combo = 0;
    s.goldenTimer = 0;
    s.raidTimer = 0;
    s.nextRaidAt = 28;
    s.spawnIn = 12;
    s.mascotX = W / 2;
    s.mascotTargetX = W / 2;
    s.mascotMoodTimer = 0;
    s.mascotBadTimer = 0;
    s.shake = 0;
    s.bannerText = '🦟 คลิก/แตะตบ 🤖🦟😈 ให้ไว! ห้ามตบ 💖 ชาวแชทน่ารัก!';
    s.bannerTimer = 140;
    s.targets = [];
    s.rings = [];
    s.popups = [];
    setScore(0);
    setIsNewBest(false);
    setPhase('playing');
    onGameStart?.();
    playClick();
  }, [onGameStart]);

  const finishGame = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'over') return;
    s.phase = 'over';
    setPhase('over');
    if (s.score > bestScore && s.score > 0) {
      setIsNewBest(true);
      playVictory();
    }
    onGameOver(s.score);
  }, [bestScore, onGameOver]);

  const handleCanvasPointer = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const s = stateRef.current;
      if (s.phase !== 'playing') {
        resetAndStart();
        return;
      }
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * W;
      const cy = ((e.clientY - rect.top) / rect.height) * H;

      s.mascotTargetX = Math.max(90, Math.min(W - 90, cx));
      s.swingAnim = 1;
      const isGolden = s.goldenTimer > 0;
      const slapRadius = isGolden ? 78 : 42;

      s.rings.push({
        x: cx,
        y: cy,
        r: 12,
        maxR: slapRadius,
        color: isGolden ? '#facc15' : '#ec4899',
        life: 1
      });

      let hitAny = false;
      for (let i = s.targets.length - 1; i >= 0; i--) {
        const t = s.targets[i];
        const dist = Math.hypot(cx - t.x, cy - t.y);
        if (dist <= t.r + (isGolden ? 44 : 16)) {
          hitAny = true;
          if (t.kind === 'friendly' || t.kind === 'bomb') {
            // Slapped a nice viewer or a Bomb trap! (Golden slap protects against accidental friendly hit)
            if (isGolden && t.kind === 'friendly') continue;
            s.targets.splice(i, 1);
            s.hearts -= 1;
            s.combo = 0;
            if (t.kind === 'bomb') {
              s.score = Math.max(0, s.score - 25);
              setScore(s.score);
            }
            s.shake = 16;
            s.mascotBadTimer = 45;
            playClick();
            s.popups.push({
              x: t.x,
              y: t.y - 16,
              text: t.kind === 'bomb' ? '💣 ตบโดนระเบิด! -25 (-1 ❤️)' : '💔 ตบผิดคน! -1 ❤️',
              color: '#e11d48',
              life: 1
            });
            if (s.hearts <= 0) {
              finishGame();
              return;
            }
          } else {
            t.hp -= isGolden ? 2 : 1;
            t.hitFlash = 8;
            if (t.hp <= 0) {
              s.targets.splice(i, 1);
              s.combo += 1;
              s.mascotMoodTimer = 28;
              const mult = isGolden ? 2 : 1;
              const gained = t.points * mult;
              s.score += gained;
              setScore(s.score);
              playLike();
              s.popups.push({
                x: t.x,
                y: t.y - 16,
                text: isGolden ? `เพี๊ยะ! +${gained} ✨` : `เพี๊ยะ! +${gained}`,
                color: isGolden ? '#d97706' : '#db2777',
                life: 1
              });

              // Activate Golden Slap at every 8 combo!
              if (s.combo > 0 && s.combo % 8 === 0 && s.goldenTimer <= 0) {
                s.goldenTimer = 300; // 5s Golden Slap!
                s.bannerText = '✨ โหมดมือทอง (Golden Slap)! ตบวงกว้าง + แต้ม x2!';
                s.bannerTimer = 130;
                playReveal();
              }
            } else {
              playClick();
              s.popups.push({ x: t.x, y: t.y - 16, text: `อีก ${t.hp} ที!`, color: '#7e22ce', life: 1 });
            }
          }
          if (!isGolden) break;
        }
      }

      if (!hitAny) {
        s.combo = 0;
        playClick();
      }
    },
    [finishGame, resetAndStart]
  );

  useEffect(() => {
    let mounted = true;
    loadGameImage('/images/games/slap-bg.jpg')
      .then((img) => {
        if (mounted) bgRef.current = img;
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(2, (now - lastTime) / 16.666);
      lastTime = now;

      const s = stateRef.current;
      const ctx = prepareHiDpiCanvas(canvasRef.current, W, H);

      if (ctx) {
        s.shake = Math.max(0, s.shake - 0.9 * dt);
        s.goldenTimer = Math.max(0, s.goldenTimer - dt);
        s.raidTimer = Math.max(0, s.raidTimer - dt);
        s.bannerTimer = Math.max(0, s.bannerTimer - dt);
        s.mascotMoodTimer = Math.max(0, s.mascotMoodTimer - dt);
        s.mascotBadTimer = Math.max(0, s.mascotBadTimer - dt);
        s.swingAnim = Math.max(0, s.swingAnim - 0.09 * dt);
        s.mascotX += (s.mascotTargetX - s.mascotX) * 0.14 * dt;

        if (s.phase === 'playing') {
          s.timeLeft = Math.max(0, s.timeLeft - dt / 60);
          if (s.timeLeft <= 0) {
            finishGame();
          }

          if (s.timeLeft <= s.nextRaidAt && s.raidTimer <= 0) {
            s.raidTimer = 330; // 5.5s raid!
            s.bannerText = '🚨 บอทบุกไลฟ์! (Spam Raid!) ตบให้เรียบ!';
            s.bannerTimer = 130;
            s.nextRaidAt -= 20;
            playReveal();
          }

          // Spawn targets
          s.spawnIn -= dt;
          if (s.spawnIn <= 0 && s.targets.length < 11) {
            const roll = Math.random();
            const x = 80 + Math.random() * (W - 160);
            const y = 95 + Math.random() * 220;
            const angle = Math.random() * Math.PI * 2;
            const spd = (s.raidTimer > 0 ? 2.8 : 1.7) + Math.random() * 1.4;

            if (roll > 0.89) {
              s.targets.push({
                id: s.nextId++,
                x,
                y,
                vx: Math.cos(angle) * spd * 0.85,
                vy: Math.sin(angle) * spd * 0.85,
                r: 36,
                emoji: '👑',
                label: 'บอสสแปม',
                kind: 'boss',
                hp: 3,
                maxHp: 3,
                points: 55,
                life: 320,
                maxLife: 320,
                hitFlash: 0
              });
            } else if (roll > 0.78 && s.raidTimer <= 0) {
              s.targets.push({
                id: s.nextId++,
                x,
                y,
                vx: Math.cos(angle) * 1.4,
                vy: Math.sin(angle) * 1.4,
                r: 28,
                emoji: '💣',
                label: 'ห้ามตบ!',
                kind: 'bomb',
                hp: 1,
                maxHp: 1,
                points: 0,
                life: 190,
                maxLife: 190,
                hitFlash: 0
              });
            } else if (roll > 0.67 && s.raidTimer <= 0) {
              s.targets.push({
                id: s.nextId++,
                x,
                y,
                vx: Math.cos(angle) * 1.2,
                vy: Math.sin(angle) * 1.2,
                r: 28,
                emoji: '💖',
                label: 'ชาวแชทดี',
                kind: 'friendly',
                hp: 1,
                maxHp: 1,
                points: 0,
                life: 210,
                maxLife: 210,
                hitFlash: 0
              });
            } else {
              const base = SPAM_TYPES[Math.floor(Math.random() * SPAM_TYPES.length)];
              s.targets.push({
                id: s.nextId++,
                x,
                y,
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd,
                r: base.r,
                emoji: base.emoji,
                label: base.label,
                kind: 'spam',
                hp: 1,
                maxHp: 1,
                points: base.points,
                life: 230,
                maxLife: 230,
                hitFlash: 0
              });
            }

            s.spawnIn = s.raidTimer > 0 ? 16 : Math.max(20, 38 - (45 - s.timeLeft) * 0.35);
          }

          // Update targets
          for (let i = s.targets.length - 1; i >= 0; i--) {
            const t = s.targets[i];
            t.x += t.vx * dt;
            t.y += t.vy * dt;
            t.life -= dt;
            t.hitFlash = Math.max(0, t.hitFlash - dt);

            if (t.x < 50 || t.x > W - 50) t.vx *= -1;
            if (t.y < 85 || t.y > 325) t.vy *= -1;
            if (t.life <= 0) {
              // Escaping spam/boss damages channel & subtracts score! (Anti-AFK!)
              if (t.kind === 'spam' || t.kind === 'boss') {
                s.hearts -= 1;
                s.combo = 0;
                s.score = Math.max(0, s.score - 15);
                setScore(s.score);
                s.shake = 12;
                s.mascotBadTimer = 35;
                playClick();
                s.popups.push({
                  x: t.x,
                  y: t.y - 12,
                  text: '💥 ปล่อยบอทหลุด! -1 ❤️ (-15)',
                  color: '#e11d48',
                  life: 1
                });
                s.targets.splice(i, 1);
                if (s.hearts <= 0) {
                  finishGame();
                  break;
                }
              } else {
                s.targets.splice(i, 1);
              }
            }
          }
        }

        ctx.save();
        if (s.shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
        }

        // Custom AI-Generated Cyber-Kawaii Stream Studio Background!
        if (bgRef.current) {
          ctx.drawImage(bgRef.current, 0, 0, W, H);
          if (s.goldenTimer > 0) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
            ctx.fillRect(0, 0, W, H);
          } else if (s.raidTimer > 0) {
            ctx.fillStyle = 'rgba(225, 29, 72, 0.16)';
            ctx.fillRect(0, 0, W, H);
          }
        } else {
          const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
          bgGrad.addColorStop(0, '#fdf2f8');
          bgGrad.addColorStop(1, '#ede9fe');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, W, H);
        }

        // Draw targets as cute chat bubbles!
        for (const t of s.targets) {
          ctx.save();
          ctx.translate(t.x, t.y);
          const scale = t.hitFlash > 0 ? 1.18 : 1;
          ctx.scale(scale, scale);

          ctx.fillStyle =
            t.kind === 'friendly'
              ? 'rgba(255, 241, 242, 0.95)'
              : t.kind === 'bomb'
                ? 'rgba(254, 226, 226, 0.96)'
                : t.kind === 'boss'
                  ? 'rgba(254, 243, 199, 0.96)'
                  : 'rgba(255, 255, 255, 0.94)';
          ctx.strokeStyle =
            t.kind === 'friendly'
              ? '#fb7185'
              : t.kind === 'bomb'
                ? '#dc2626'
                : t.kind === 'boss'
                  ? '#d97706'
                  : '#7c3aed';
          ctx.lineWidth = t.kind === 'boss' ? 3.5 : 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, t.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Countdown danger ring on spam & boss so players see when it's about to escape!
          if (t.kind === 'spam' || t.kind === 'boss') {
            const ratio = Math.max(0, t.life / t.maxLife);
            ctx.strokeStyle = ratio < 0.35 ? '#ef4444' : '#a855f7';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(0, 0, t.r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
            ctx.stroke();
          }

          // Glossy specular highlight on top of holographic bubble
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.ellipse(-t.r * 0.25, -t.r * 0.38, t.r * 0.35, t.r * 0.18, -0.45, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = `${t.kind === 'boss' ? 34 : 28}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(t.emoji, 0, -1);

          // Crisp pill label under bubble (high contrast against cyber background!)
          ctx.fillStyle =
            t.kind === 'friendly'
              ? 'rgba(225, 29, 72, 0.9)'
              : t.kind === 'bomb'
                ? 'rgba(185, 28, 28, 0.95)'
                : t.kind === 'boss'
                  ? 'rgba(217, 119, 6, 0.95)'
                  : 'rgba(76, 29, 149, 0.9)';
          ctx.beginPath();
          ctx.roundRect(-34, t.r + 4, 68, 17, 8);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 9.5px Prompt, sans-serif';
          ctx.fillText(t.label, 0, t.r + 12.5);

          // Boss HP dots
          if (t.kind === 'boss') {
            for (let h = 0; h < t.maxHp; h++) {
              ctx.fillStyle = h < t.hp ? '#ef4444' : '#e2e8f0';
              ctx.beginPath();
              ctx.arc(-12 + h * 12, -t.r - 8, 4.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }

        // Slap shockwave rings
        for (let i = s.rings.length - 1; i >= 0; i--) {
          const rg = s.rings[i];
          rg.r += (rg.maxR - rg.r) * 0.28 * dt;
          rg.life -= 0.065 * dt;
          if (rg.life <= 0) {
            s.rings.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, rg.life);
          ctx.strokeStyle = rg.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Sleek Translucent Neon Stage Floor Glow (NO ugly solid white bar covering the studio!)
        const floorGrad = ctx.createLinearGradient(0, 368, 0, H);
        floorGrad.addColorStop(0, 'rgba(244, 114, 182, 0.08)');
        floorGrad.addColorStop(1, 'rgba(236, 72, 153, 0.22)');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, 368, W, H - 368);

        // Soft neon shadow under patrolling mascot
        ctx.fillStyle = 'rgba(126, 34, 206, 0.25)';
        ctx.beginPath();
        ctx.ellipse(s.mascotX, 424, 34, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        const movingLeft = s.mascotTargetX < s.mascotX - 3;
        const mascotSpeed = Math.abs(s.mascotTargetX - s.mascotX);
        const mood: MascotMood =
          s.mascotBadTimer > 0
            ? 'panic'
            : s.mascotMoodTimer > 0 || s.goldenTimer > 0
              ? 'happy'
              : 'normal';

        drawAnimatedMascot(ctx, {
          mascot,
          variant: 'slap',
          x: s.mascotX,
          y: 394,
          scale: 1.22,
          facingLeft: movingLeft,
          runPhase: mascotSpeed > 2 ? now * 0.025 : 0,
          swingAngle: s.swingAnim > 0 ? Math.sin(s.swingAnim * Math.PI) * 1.45 : 0,
          earWiggle: Math.sin(now * 0.01) * 0.16,
          mood,
          effect: 'visor',
          timeMs: now
        });

        // Popups
        for (let i = s.popups.length - 1; i >= 0; i--) {
          const pop = s.popups[i];
          pop.y -= 1.3 * dt;
          pop.life -= 0.03 * dt;
          if (pop.life <= 0) {
            s.popups.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, pop.life);
          ctx.font = '900 18px Prompt, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#ffffff';
          ctx.strokeText(pop.text, pop.x, pop.y);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, pop.y);
          ctx.restore();
        }

        // Top Left: Hearts + Combo
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(18, 16, 215, 44, 16);
        ctx.fill();
        ctx.stroke();
        ctx.font = '700 18px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('❤️'.repeat(Math.max(0, s.hearts)) + '🖤'.repeat(Math.max(0, 3 - s.hearts)), 30, 39);
        ctx.fillStyle = s.goldenTimer > 0 ? '#d97706' : '#7e22ce';
        ctx.font = '800 13px Prompt, sans-serif';
        ctx.fillText(
          s.goldenTimer > 0 ? `✨ มือทอง ${Math.ceil(s.goldenTimer / 60)}s` : `Combo x${s.combo}`,
          122,
          39
        );
        ctx.restore();

        // Top Right: Score + Timer
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(W - 190, 16, 172, 48, 16);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#be185d';
        ctx.font = '800 20px Prompt, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${s.score.toLocaleString()} pts`, W - 32, 36);
        ctx.fillStyle = s.timeLeft <= 10 ? '#e11d48' : '#7e22ce';
        ctx.font = '700 12px Prompt, sans-serif';
        ctx.fillText(`⏱️ เหลือ ${Math.ceil(s.timeLeft)} วิ`, W - 32, 54);
        ctx.restore();

        if (s.bannerTimer > 0 && s.bannerText) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, s.bannerTimer / 25);
          ctx.fillStyle = s.goldenTimer > 0 ? 'rgba(217, 119, 6, 0.94)' : 'rgba(225, 29, 72, 0.92)';
          ctx.beginPath();
          ctx.roundRect(W / 2 - 220, 70, 440, 34, 17);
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
  }, [finishGame, mascot]);

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl border-2 border-pink-300/80 bg-pink-100 shadow-neon-pink select-none">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={handleCanvasPointer}
          className="block w-full h-auto cursor-crosshair touch-none"
        />

        {phase === 'ready' && (
          <div
            onClick={resetAndStart}
            className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center bg-pink-950/20 backdrop-blur-[1px] p-4 text-center"
          >
            <div className="rounded-3xl border-2 border-pink-200 bg-white/95 backdrop-blur-md px-7 py-6 shadow-2xl space-y-3 max-w-sm">
              <p className="text-lg font-extrabold text-pink-700">🦟 ตบสแปมป่วนแชท (Slap the Spam!)</p>
              <p className="text-xs text-meekor-ink/75">
                คลิกหรือแตะตบ <strong>🤖 บอท / 🦟 ยุง / 😈 เกรียน / 👑 บอส (3 ที)</strong> ให้ไวที่สุดใน 45 วิ! ระวัง <strong>ห้ามตบ 💖 ชาวแชทดี</strong> • ตบติดกัน 8 คอมโบเปิดโหมด <strong>✨ มือทอง x2</strong>!
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 to-purple-500 px-5 py-2.5 text-xs font-extrabold text-white shadow">
                <Play className="h-3.5 w-3.5 fill-white" /> เริ่มตบสแปม 45 วิ!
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
              <h3 className="text-xl font-black text-pink-700">จบกะ Mod แล้ว! 🦟</h3>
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-purple-500 py-2.5 text-sm font-extrabold text-white shadow-md hover:brightness-105"
              >
                <RotateCcw className="h-4 w-4" /> ตบสแปมอีกรอบ
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-meekor-ink/70 px-1">
        <span>🎮 คลิก/แตะตบ 🤖🦟😈👑 • ห้ามตบ 💖 ชาวแชทดี!</span>
        <span>✨ 8 คอมโบ = โหมดมือทองตบวงกว้าง x2 • 🚨 ระวังบอทบุกไลฟ์!</span>
      </div>
    </div>
  );
}
