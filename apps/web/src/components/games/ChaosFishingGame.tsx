'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { MascotCharacterId } from '@meekor/shared';
import { playClick, playLike, playReveal, playTick, playVictory } from '@/lib/sfx';
import { loadGameImage, prepareHiDpiCanvas } from './spriteUtils';
import { drawAnimatedMascot, type MascotMood } from './mascotRenderer';

interface CatchItem {
  emoji: string;
  name: string;
  rarity: 'COMMON' | 'RARE' | 'SSR' | 'CURSED';
  points: number;
  difficulty: number; // 1..3
}

const CATCH_TABLE: CatchItem[] = [
  { emoji: '💣', name: 'ระเบิดแชทต้องสาป!!', rarity: 'CURSED', points: -30, difficulty: 1.1 },
  { emoji: '⚡', name: 'ปลากระเบนช็อตไฟ!!', rarity: 'CURSED', points: -25, difficulty: 1.2 },
  { emoji: '🥾', name: 'รองเท้าแตะเก่า', rarity: 'COMMON', points: 10, difficulty: 0.7 },
  { emoji: '🐟', name: 'ปลาทูหน้างอ', rarity: 'COMMON', points: 25, difficulty: 0.9 },
  { emoji: '🦐', name: 'กุ้งแม่น้ำตัวโต', rarity: 'COMMON', points: 32, difficulty: 1.0 },
  { emoji: '🧋', name: 'ชานมตกน้ำ (ยังกินได้!)', rarity: 'RARE', points: 48, difficulty: 1.3 },
  { emoji: '🐙', name: 'น้องหมึกยักษ์', rarity: 'RARE', points: 58, difficulty: 1.45 },
  { emoji: '💎', name: 'หีบสมบัติแชท', rarity: 'RARE', points: 75, difficulty: 1.6 },
  { emoji: '👑', name: 'ปลาทองคำจักรพรรดิ', rarity: 'SSR', points: 130, difficulty: 2.0 },
  { emoji: '🐻', name: 'หมีแอบบิดสตรีม!!', rarity: 'SSR', points: 150, difficulty: 2.1 },
  { emoji: '🐥', name: 'เป็ดทองคำในตำนาน!!', rarity: 'SSR', points: 150, difficulty: 2.1 }
];

type FishStage = 'idle' | 'waiting' | 'bite' | 'reeling' | 'caught';

const W = 800;
const H = 450;

export function ChaosFishingGame({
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
  const [overReason, setOverReason] = useState<'time' | 'lines'>('time');
  const [isNewBest, setIsNewBest] = useState(false);

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'over',
    stage: 'idle' as FishStage,
    holding: false,
    score: 0,
    linesLeft: 3, // 3 fishing lines (lives!)
    idleSec: 0, // AFK pressure if player doesn't cast!
    timeLeft: 60,
    waitTimer: 0,
    biteTimer: 0,
    caughtShowTimer: 0,
    lastCatch: null as CatchItem | null,
    currentFish: null as CatchItem | null,
    // Tug-of-war reel state
    barPos: 0.5, // 0..1 player sweet-spot bar center
    barVel: 0,
    fishPos: 0.5, // 0..1 fish target position
    fishTarget: 0.5,
    fishMoveTimer: 30,
    catchProgress: 35, // 0..100
    frenzyTimer: 0,
    nextFrenzyAt: 36,
    bannerText: '',
    bannerTimer: 0,
    shake: 0,
    particles: [] as Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }>,
    popups: [] as Array<{ x: number; y: number; text: string; color: string; life: number }>
  });

  const spawnParticles = (x: number, y: number, color: string, count = 12) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 4;
      stateRef.current.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.5,
        life: 1,
        color,
        size: 3 + Math.random() * 4
      });
    }
  };

  const pickCatch = (isFrenzy: boolean): CatchItem => {
    const r = Math.random();
    const ssrChance = isFrenzy ? 0.28 : 0.14;
    const rareChance = isFrenzy ? 0.65 : 0.45;
    const cursedChance = isFrenzy ? 0.72 : 0.6;
    if (r < ssrChance) {
      const ssrs = CATCH_TABLE.filter((c) => c.rarity === 'SSR');
      return ssrs[Math.floor(Math.random() * ssrs.length)];
    }
    if (r < rareChance) {
      const rares = CATCH_TABLE.filter((c) => c.rarity === 'RARE');
      return rares[Math.floor(Math.random() * rares.length)];
    }
    if (r < cursedChance) {
      const cursed = CATCH_TABLE.filter((c) => c.rarity === 'CURSED');
      return cursed[Math.floor(Math.random() * cursed.length)];
    }
    const commons = CATCH_TABLE.filter((c) => c.rarity === 'COMMON');
    return commons[Math.floor(Math.random() * commons.length)];
  };

  const resetAndStart = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.stage = 'idle';
    s.holding = false;
    s.score = 0;
    s.linesLeft = 3;
    s.idleSec = 0;
    s.timeLeft = 60;
    s.waitTimer = 0;
    s.biteTimer = 0;
    s.caughtShowTimer = 0;
    s.lastCatch = null;
    s.currentFish = null;
    s.frenzyTimer = 0;
    s.nextFrenzyAt = 36;
    s.bannerText = '🎣 รีบเหวี่ยงเบ็ด! ระวังสายเบ็ดขาด 3 เส้น (🧵) & ระเบิด 💣!';
    s.bannerTimer = 140;
    s.shake = 0;
    s.particles = [];
    s.popups = [];
    setScore(0);
    setOverReason('time');
    setIsNewBest(false);
    setPhase('playing');
    onGameStart?.();
    playClick();
  }, [onGameStart]);

  const handleActionDown = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing') {
      resetAndStart();
      return;
    }
    s.holding = true;

    if (s.stage === 'idle' || s.stage === 'caught') {
      // Cast the fishing line!
      s.stage = 'waiting';
      s.waitTimer = (s.frenzyTimer > 0 ? 35 : 65) + Math.random() * 75;
      playClick();
      spawnParticles(470, 315, '#bae6fd', 10);
    } else if (s.stage === 'bite') {
      // Hooked the fish! Start Tug-of-War!
      s.stage = 'reeling';
      s.currentFish = pickCatch(s.frenzyTimer > 0);
      s.barPos = 0.45;
      s.barVel = 0;
      s.fishPos = 0.5;
      s.fishTarget = 0.5;
      s.catchProgress = 34;
      playReveal();
      spawnParticles(470, 315, '#fde047', 14);
    }
  }, [resetAndStart]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (!e.repeat) handleActionDown();
        else stateRef.current.holding = true;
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
  }, [handleActionDown]);

  useEffect(() => {
    let mounted = true;
    loadGameImage('/images/games/fishing-bg.jpg')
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

    const finishGame = (reason: 'time' | 'lines' = 'time') => {
      const s = stateRef.current;
      if (s.phase === 'over') return;
      s.phase = 'over';
      s.holding = false;
      setOverReason(reason);
      setPhase('over');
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
        s.shake = Math.max(0, s.shake - 0.85 * dt);
        s.bannerTimer = Math.max(0, s.bannerTimer - dt);
        s.frenzyTimer = Math.max(0, s.frenzyTimer - dt);

        if (s.phase === 'playing') {
          s.timeLeft = Math.max(0, s.timeLeft - dt / 60);
          if (s.timeLeft <= 0) {
            finishGame('time');
          }

          // Anti-AFK idle check: if player doesn't cast for > 6s, lose score & warn!
          if (s.stage === 'idle') {
            s.idleSec += dt / 60;
            if (s.idleSec >= 6.5) {
              s.idleSec = 0;
              s.score = Math.max(0, s.score - 15);
              setScore(s.score);
              s.shake = 6;
              playClick();
              s.popups.push({
                x: 400,
                y: 230,
                text: '⚠️ รีบเหวี่ยงเบ็ด! ปลาหนี -15 แต้ม',
                color: '#e11d48',
                life: 1
              });
            }
          } else {
            s.idleSec = 0;
          }

          if (s.timeLeft <= s.nextFrenzyAt && s.frenzyTimer <= 0) {
            s.frenzyTimer = 480; // 8s frenzy!
            s.bannerText = '🌊 น้ำขึ้นปลาชุก! โอกาสตก SSR พุ่ง + คะแนน x2!';
            s.bannerTimer = 150;
            s.nextFrenzyAt -= 26;
            playReveal();
          }

          if (s.stage === 'waiting') {
            s.waitTimer -= dt;
            if (s.waitTimer <= 0) {
              s.stage = 'bite';
              s.biteTimer = 68; // ~1.1s reaction window
              playTick(true);
              spawnParticles(470, 315, '#ffffff', 12);
            }
          } else if (s.stage === 'bite') {
            s.biteTimer -= dt;
            if (s.biteTimer <= 0) {
              s.stage = 'idle';
              s.linesLeft -= 1;
              s.score = Math.max(0, s.score - 15);
              setScore(s.score);
              s.shake = 9;
              playClick();
              s.popups.push({ x: 470, y: 280, text: '💨 ปลาหนี! -1 🧵 (-15 แต้ม)', color: '#e11d48', life: 1 });
              if (s.linesLeft <= 0) {
                finishGame('lines');
              }
            }
          } else if (s.stage === 'reeling' && s.currentFish) {
            // Player bar physics (Stardew-style smooth tug-of-war!)
            s.barVel += (s.holding ? 0.0024 : -0.0021) * dt;
            s.barVel *= Math.pow(0.92, dt);
            s.barPos += s.barVel * dt;
            if (s.barPos < 0.14) {
              s.barPos = 0.14;
              s.barVel = Math.max(0, s.barVel * -0.3);
            }
            if (s.barPos > 0.86) {
              s.barPos = 0.86;
              s.barVel = Math.min(0, s.barVel * -0.3);
            }

            // Fish AI movement
            s.fishMoveTimer -= dt;
            if (s.fishMoveTimer <= 0) {
              s.fishTarget = 0.12 + Math.random() * 0.76;
              s.fishMoveTimer = Math.max(18, 48 - s.currentFish.difficulty * 12) + Math.random() * 25;
            }
            s.fishPos += (s.fishTarget - s.fishPos) * (0.025 + s.currentFish.difficulty * 0.018) * dt;

            // Check if fish is inside player's sweet-spot bar (+/- 0.15)
            const inZone = Math.abs(s.fishPos - s.barPos) <= 0.16;
            if (inZone) {
              s.catchProgress = Math.min(100, s.catchProgress + 0.82 * dt);
              if (Math.random() < 0.18) spawnParticles(470, 315, '#fde047', 1);
            } else {
              s.catchProgress = Math.max(0, s.catchProgress - 0.52 * dt);
            }

            if (s.catchProgress >= 100) {
              // Caught!!
              const isCursed = s.currentFish.rarity === 'CURSED';
              const mult = !isCursed && s.frenzyTimer > 0 ? 2 : 1;
              const gained = s.currentFish.points * mult;
              s.score = Math.max(0, s.score + gained);
              setScore(s.score);
              s.lastCatch = s.currentFish;
              s.currentFish = null;
              s.stage = 'caught';
              s.caughtShowTimer = 95;
              s.shake = isCursed || s.lastCatch.rarity === 'SSR' ? 12 : 4;
              if (isCursed) {
                s.linesLeft -= 1;
                playClick();
                spawnParticles(470, 260, '#ef4444', 24);
                s.popups.push({
                  x: 470,
                  y: 230,
                  text: `💥 โดนของต้องสาป! ${gained} (-1 🧵)`,
                  color: '#e11d48',
                  life: 1
                });
                if (s.linesLeft <= 0) {
                  finishGame('lines');
                }
              } else {
                if (s.lastCatch.rarity === 'SSR') playVictory();
                else playLike();
                spawnParticles(470, 260, s.lastCatch.rarity === 'SSR' ? '#facc15' : '#f472b6', 22);
                s.popups.push({
                  x: 470,
                  y: 230,
                  text: `+${gained} ${s.lastCatch.emoji}`,
                  color: s.lastCatch.rarity === 'SSR' ? '#d97706' : '#db2777',
                  life: 1
                });
              }
            } else if (s.catchProgress <= 0) {
              // Line snapped!
              s.currentFish = null;
              s.stage = 'idle';
              s.linesLeft -= 1;
              s.score = Math.max(0, s.score - 15);
              setScore(s.score);
              s.shake = 10;
              playClick();
              s.popups.push({ x: 470, y: 270, text: '💦 สายเบ็ดขาด! -1 🧵 (-15)', color: '#e11d48', life: 1 });
              if (s.linesLeft <= 0) {
                finishGame('lines');
              }
            }
          } else if (s.stage === 'caught') {
            s.caughtShowTimer -= dt;
            if (s.caughtShowTimer <= 0) {
              s.stage = 'idle';
            }
          }
        }

        ctx.save();
        if (s.shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
        }

        // Custom AI-Generated Lakeside Fishing Pier & Crystal Pond Background!
        if (bgRef.current) {
          ctx.drawImage(bgRef.current, 0, 0, W, H);
          if (s.frenzyTimer > 0) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
            ctx.fillRect(0, 0, W, H);
          }
        } else {
          const skyGrad = ctx.createLinearGradient(0, 0, 0, 240);
          skyGrad.addColorStop(0, '#bae6fd');
          skyGrad.addColorStop(1, '#fce7f3');
          ctx.fillStyle = skyGrad;
          ctx.fillRect(0, 0, W, 240);
          const waterGrad = ctx.createLinearGradient(0, 240, 0, H);
          waterGrad.addColorStop(0, '#7dd3fc');
          waterGrad.addColorStop(1, '#3b82f6');
          ctx.fillStyle = waterGrad;
          ctx.fillRect(0, 240, W, H - 240);
        }

        // Animated underwater fish silhouettes & rising bubbles!
        ctx.save();
        for (let f = 0; f < 4; f++) {
          const dir = f % 2 === 0 ? 1 : -1;
          const fx =
            dir === 1
              ? ((now * (0.04 + f * 0.012) + f * 210) % (W + 100)) - 50
              : W + 50 - ((now * (0.035 + f * 0.01) + f * 180) % (W + 100));
          const fy = 285 + f * 36 + Math.sin(now * 0.004 + f) * 6;
          ctx.save();
          ctx.translate(fx, fy);
          ctx.scale(dir, 1);
          ctx.fillStyle = s.frenzyTimer > 0 ? 'rgba(253, 224, 71, 0.35)' : 'rgba(14, 116, 144, 0.25)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-16, 0);
          ctx.lineTo(-26, -7);
          ctx.lineTo(-26, 7);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        // Subtle water surface shimmer
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
          const wx = ((i * 170 + now * 0.025) % (W + 80)) - 40;
          const wy = 232 + (i % 2) * 14;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 48, wy);
          ctx.stroke();
        }
        ctx.restore();

        // Soft shadow anchoring Bear/Duck onto the native anime wooden pier on the left! (NO ugly flat brown rectangle!)
        ctx.fillStyle = 'rgba(61, 35, 53, 0.22)';
        ctx.beginPath();
        ctx.ellipse(172, 198, 30, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Animated Bear/Duck Fisherman with Straw Hat seated on the native anime Pier! (NO wings!)
        const isReeling = s.stage === 'reeling';
        const leanBack = isReeling ? -0.22 - (s.holding ? 0.12 : 0) : Math.sin(now * 0.003) * 0.04;
        const mood: MascotMood =
          s.stage === 'caught'
            ? 'happy'
            : s.stage === 'bite'
              ? 'panic'
              : isReeling
                ? 'jump'
                : 'normal';

        drawAnimatedMascot(ctx, {
          mascot,
          variant: 'fishing',
          x: 172,
          y: 172,
          scale: 1.24,
          tilt: leanBack,
          earWiggle: Math.sin(now * 0.01) * 0.14,
          mood,
          effect: isReeling ? 'sweat' : 'none',
          timeMs: now
        });

        // Detailed Bamboo Fishing Rod + Metallic Reel + Dynamic Bending Line!
        const rodTipX = isReeling ? 340 : 350;
        const rodTipY = isReeling ? 114 + (s.holding ? -18 : 14) : 96;
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(190, 174);
        ctx.quadraticCurveTo(274, 102, rodTipX, rodTipY);
        ctx.stroke();
        // Metallic fishing reel
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(212, 164, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Visible AFK Cast Countdown if player sits idle > 2.5s!
        if (s.phase === 'playing' && s.stage === 'idle' && s.idleSec >= 2.5) {
          const remain = Math.max(1, Math.ceil(6.5 - s.idleSec));
          ctx.save();
          ctx.fillStyle = 'rgba(225, 29, 72, 0.92)';
          ctx.beginPath();
          ctx.roundRect(W / 2 - 150, 118, 300, 36, 18);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 13.5px Prompt, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`⚠️ รีบเหวี่ยงเบ็ดใน ${remain} วิ! ไม่งั้นโดนหักแต้ม!`, W / 2, 136);
          ctx.restore();
        }

        // Bobber & Line
        if (s.stage === 'waiting' || s.stage === 'bite' || s.stage === 'reeling') {
          const bobX = 470 + (isReeling ? Math.sin(now * 0.04) * 14 : 0);
          const bobY =
            315 +
            (s.stage === 'bite'
              ? Math.sin(now * 0.06) * 12
              : Math.sin(now * 0.005) * 4);

          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(rodTipX, rodTipY);
          ctx.lineTo(bobX, bobY);
          ctx.stroke();

          // Water ripple
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 2;
          const rRad = 14 + ((now * 0.03) % 20);
          ctx.beginPath();
          ctx.ellipse(bobX, bobY + 4, rRad, rRad * 0.35, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Red-white bobber
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(bobX, bobY, 10, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(bobX, bobY, 10, 0, Math.PI);
          ctx.fill();

          if (s.stage === 'bite') {
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.roundRect(bobX - 82, bobY - 62, 164, 34, 17);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 15px Prompt, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡ ปลากินเบ็ด! กดเลย!', bobX, bobY - 45);
          }
        }

        // Tug-of-War Reeling Gauge (Right side of pond!)
        if (s.stage === 'reeling') {
          const gx = 690;
          const gy = 95;
          const gh = 270;

          ctx.save();
          // Outer panel
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.strokeStyle = '#f472b6';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(gx - 34, gy - 16, 86, gh + 32, 20);
          ctx.fill();
          ctx.stroke();

          // Water track
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.roundRect(gx - 18, gy, 36, gh, 14);
          ctx.fill();

          // Green sweet-spot bar (player controlled)
          const barH = gh * 0.32;
          const barY = gy + (1 - s.barPos) * gh - barH / 2;
          ctx.fillStyle = 'rgba(52, 211, 153, 0.85)';
          ctx.strokeStyle = '#059669';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(gx - 16, Math.max(gy, Math.min(gy + gh - barH, barY)), 32, barH, 10);
          ctx.fill();
          ctx.stroke();

          // Fish target icon
          const fy = gy + (1 - s.fishPos) * gh;
          ctx.font = '24px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(s.currentFish?.emoji ?? '🐟', gx, fy);

          // Catch Progress bar beside track
          ctx.fillStyle = '#fce7f3';
          ctx.beginPath();
          ctx.roundRect(gx + 26, gy, 14, gh, 7);
          ctx.fill();
          const progH = (gh * s.catchProgress) / 100;
          ctx.fillStyle = s.catchProgress > 70 ? '#22c55e' : '#ec4899';
          ctx.beginPath();
          ctx.roundRect(gx + 26, gy + gh - progH, 14, progH, 7);
          ctx.fill();
          ctx.restore();
        }

        // Caught Showcase Card
        if (s.stage === 'caught' && s.lastCatch) {
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.strokeStyle = s.lastCatch.rarity === 'SSR' ? '#f59e0b' : '#ec4899';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(W / 2 - 145, 110, 290, 96, 22);
          ctx.fill();
          ctx.stroke();
          ctx.font = '38px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(s.lastCatch.emoji, W / 2, 152);
          ctx.fillStyle = s.lastCatch.rarity === 'SSR' ? '#d97706' : '#be185d';
          ctx.font = '900 15px Prompt, sans-serif';
          ctx.fillText(`[${s.lastCatch.rarity}] ${s.lastCatch.name}`, W / 2, 188);
          ctx.restore();
        }

        // Particles & Popups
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

        for (let i = s.popups.length - 1; i >= 0; i--) {
          const pop = s.popups[i];
          pop.y -= 1.2 * dt;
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

        // HUD Score & Timer Pill
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(W - 190, 16, 172, 50, 16);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#be185d';
        ctx.font = '800 20px Prompt, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${s.score.toLocaleString()} pts`, W - 32, 38);
        ctx.fillStyle = s.timeLeft <= 10 ? '#e11d48' : '#7e22ce';
        ctx.font = '700 12px Prompt, sans-serif';
        ctx.fillText(`⏱️ เหลือ ${Math.ceil(s.timeLeft)} วิ`, W - 32, 56);
        ctx.restore();

        // Hint & Fishing Lines Pill (Top Left)
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = s.linesLeft <= 1 ? '#e11d48' : '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(18, 16, 275, 58, 18);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0369a1';
        ctx.font = '800 12.5px Prompt, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const hint =
          s.stage === 'idle' || s.stage === 'caught'
            ? '🎣 แตะจอ / Space เพื่อเหวี่ยงเบ็ด!'
            : s.stage === 'waiting'
              ? '⏳ รอปลากินเบ็ดสักครู่...'
              : s.stage === 'bite'
                ? '⚡ กดตวัดเบ็ดด่วน!!'
                : '💪 กดค้าง/ปล่อย เลี้ยงปลาในแถบเขียว!';
        ctx.fillText(hint, 30, 34);
        ctx.fillStyle = s.linesLeft <= 1 ? '#e11d48' : '#64748b';
        ctx.font = '800 12px Prompt, sans-serif';
        ctx.fillText(
          `สายเบ็ด: ${'🧵'.repeat(Math.max(0, s.linesLeft))}${'✖️'.repeat(Math.max(0, 3 - s.linesLeft))}`,
          30,
          57
        );
        ctx.restore();

        if (s.bannerTimer > 0 && s.bannerText) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, s.bannerTimer / 25);
          ctx.fillStyle = 'rgba(2, 132, 199, 0.92)';
          ctx.beginPath();
          ctx.roundRect(W / 2 - 220, 68, 440, 34, 17);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 13px Prompt, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(s.bannerText, W / 2, 86);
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
      <div className="relative overflow-hidden rounded-3xl border-2 border-pink-300/80 bg-sky-100 shadow-neon-pink select-none">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => {
            e.preventDefault();
            handleActionDown();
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
              <p className="text-lg font-extrabold text-pink-700">🎣 ตกปลาในบ่อแชท (Chaos Fishing)</p>
              <p className="text-xs text-meekor-ink/75">
                เหวี่ยงเบ็ด → รอปลากิน → <strong>กดค้าง/ปล่อย Space (หรือแตะจอ)</strong> เพื่อเลี้ยงปลาให้อยู่ในแถบสีเขียว! ลุ้นตกของหายากระดับ SSR ภายใน 60 วินาที!
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-500 to-pink-500 px-5 py-2.5 text-xs font-extrabold text-white shadow">
                <Play className="h-3.5 w-3.5 fill-white" /> เริ่มตกปลา 60 วิ!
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
              <h3 className="text-xl font-black text-pink-700">
                {overReason === 'lines' ? '💦 สายเบ็ดขาดหมดแล้ว!' : 'หมดเวลาตกปลา! 🎣'}
              </h3>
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 py-2.5 text-sm font-extrabold text-white shadow-md hover:brightness-105"
              >
                <RotateCcw className="h-4 w-4" /> ตกปลาอีกรอบ (Space)
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-meekor-ink/70 px-1">
        <span>🎮 แตะจอ / Space = เหวี่ยงเบ็ด • กดค้าง/ปล่อย = ดึงสู้ปลาให้อยู่แถบเขียว</span>
        <span>🌊 ช่วงน้ำขึ้นปลาชุก โอกาส SSR พุ่ง + แต้ม x2!</span>
      </div>
    </div>
  );
}
