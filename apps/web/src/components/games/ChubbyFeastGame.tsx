'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Sparkles, Trophy, Wind } from 'lucide-react';
import type { MascotCharacterId } from '@meekor/shared';
import { playClick, playLike, playReveal, playVictory } from '@/lib/sfx';
import { loadGameImage, prepareHiDpiCanvas } from './spriteUtils';
import { drawAnimatedMascot, type MascotMood } from './mascotRenderer';

interface BeltFood {
  id: number;
  x: number;
  y: number;
  emoji: string;
  label: string;
  points: number;
  fullness: number;
  kind: 'food' | 'tea' | 'chili' | 'hazard' | 'rotten';
  eaten: boolean;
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
const H = 450;
const BELT_Y = 352;
const MASCOT_X = 240;
const MASCOT_Y = 235;
const EAT_ZONE_X = 240;
const EAT_ZONE_W = 145;

const NORMAL_FOODS = [
  { emoji: '🥓', label: 'หมูสามชั้น', points: 15, fullness: 13 },
  { emoji: '🧋', label: 'ชานมไข่มุก', points: 18, fullness: 15 },
  { emoji: '🍰', label: 'เค้กสตรอว์เบอร์รี', points: 20, fullness: 16 },
  { emoji: '🍣', label: 'ซูชิแซลมอน', points: 16, fullness: 12 },
  { emoji: '🍖', label: 'น่องไก่ย่าง', points: 22, fullness: 18 }
];

export function ChubbyFeastGame({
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
  const [timeLeft, setTimeLeft] = useState(45);
  const [overReason, setOverReason] = useState<'pop' | 'starve' | 'time'>('time');
  const [isNewBest, setIsNewBest] = useState(false);

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'over',
    score: 0,
    timeLeft: 45,
    fullness: 0, // 0..100 (>= 100 = POP!)
    starveMeter: 0, // 0..100 (>= 100 = FAINT FROM HUNGER!)
    bellyScale: 1,
    eatAnim: 0,
    burpCooldown: 0,
    chiliTimer: 0, // fire-breath x3 mode!
    buffetTimer: 0, // golden BBQ x2 mode!
    overdriveTimer: 0, // fast conveyor hazard event!
    bannerText: '',
    bannerTimer: 0,
    nextEventAt: 32,
    nextOverdriveAt: 20,
    combo: 0,
    beltOffset: 0,
    spawnIn: 24,
    nextId: 1,
    shake: 0,
    squashX: 1,
    squashY: 1,
    foods: [] as BeltFood[],
    particles: [] as Particle[],
    popups: [] as FloatingText[]
  });

  const spawnParticles = (x: number, y: number, color: string, count = 10) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 4.2;
      stateRef.current.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.2,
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
    s.score = 0;
    s.timeLeft = 45;
    s.fullness = 0;
    s.starveMeter = 0;
    s.bellyScale = 1;
    s.eatAnim = 0;
    s.burpCooldown = 0;
    s.chiliTimer = 0;
    s.buffetTimer = 0;
    s.overdriveTimer = 0;
    s.bannerText = '🍜 รีบงับของอร่อยก่อนหิวเป็นลม • ระวังหิน🪨 & หมูบูด🤢!';
    s.bannerTimer = 140;
    s.nextEventAt = 31;
    s.nextOverdriveAt = 19;
    s.combo = 0;
    s.spawnIn = 12;
    s.shake = 0;
    s.squashX = 1;
    s.squashY = 1;
    s.foods = [];
    s.particles = [];
    s.popups = [];
    setScore(0);
    setTimeLeft(45);
    setOverReason('time');
    setIsNewBest(false);
    setPhase('playing');
    onGameStart?.();
    playClick();
  }, [onGameStart]);

  const finishGame = useCallback(
    (reason: 'pop' | 'starve' | 'time') => {
      const s = stateRef.current;
      if (s.phase === 'over') return;
      s.phase = 'over';
      setOverReason(reason);
      setPhase('over');
      if (reason === 'pop' || reason === 'starve') {
        s.shake = 18;
        spawnParticles(MASCOT_X, MASCOT_Y, reason === 'pop' ? '#fb7185' : '#94a3b8', 32);
        spawnParticles(MASCOT_X, MASCOT_Y, '#fde047', 18);
      }
      if (s.score > bestScore && s.score > 0) {
        setIsNewBest(true);
        playVictory();
      }
      onGameOver(s.score);
    },
    [bestScore, onGameOver]
  );

  const doBurp = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.burpCooldown > 0 || s.fullness <= 5) return;
    s.fullness = Math.max(0, s.fullness - 34);
    s.burpCooldown = 75; // ~1.25s cooldown
    s.squashX = 0.82;
    s.squashY = 1.18;
    playReveal();
    spawnParticles(MASCOT_X + 34, MASCOT_Y - 12, '#86efac', 14);
    spawnPopup(MASCOT_X + 40, MASCOT_Y - 46, '🍵 เรอโล่งพุง! -34%', '#16a34a');
  }, []);

  const tryEat = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'ready' || s.phase === 'over') {
      resetAndStart();
      return;
    }

    // Find closest uneaten item in eat zone
    let target: BeltFood | null = null;
    let bestDist = Infinity;
    for (const f of s.foods) {
      if (f.eaten) continue;
      const dist = Math.abs(f.x - EAT_ZONE_X);
      if (dist <= EAT_ZONE_W / 2 + 22 && dist < bestDist) {
        bestDist = dist;
        target = f;
      }
    }

    if (!target) {
      // Missed bite
      s.combo = 0;
      s.squashX = 1.08;
      s.squashY = 0.92;
      playClick();
      spawnPopup(EAT_ZONE_X, BELT_Y - 44, 'งับลม! 💨', '#94a3b8');
      return;
    }

    target.eaten = true;
    s.eatAnim = 18;
    s.squashX = 1.16;
    s.squashY = 0.88;

    if (target.kind === 'hazard' || target.kind === 'rotten') {
      if (s.chiliTimer > 0) {
        // Fire breath burns the hazard!
        s.score += 25;
        setScore(s.score);
        playLike();
        spawnParticles(target.x, target.y, '#fb923c', 14);
        spawnPopup(target.x, target.y - 26, '🔥 เผาของปลอม! +25', '#ea580c');
      } else if (target.kind === 'rotten') {
        s.combo = 0;
        s.score = Math.max(0, s.score - 25);
        s.fullness = Math.min(100, s.fullness + 18);
        s.shake = 13;
        setScore(s.score);
        playClick();
        spawnParticles(target.x, target.y, '#84cc16', 14);
        spawnPopup(target.x, target.y - 26, '🤢 หมูบูด! -25 แต้ม', '#65a30d');
      } else {
        s.combo = 0;
        s.score = Math.max(0, s.score - 15);
        s.fullness = Math.min(100, s.fullness + 22);
        s.shake = 10;
        setScore(s.score);
        playClick();
        spawnParticles(target.x, target.y, '#64748b', 12);
        spawnPopup(target.x, target.y - 26, '🪨 เคี้ยวหิน! -15 แต้ม', '#e11d48');
      }
    } else if (target.kind === 'tea') {
      s.starveMeter = Math.max(0, s.starveMeter - 25);
      s.fullness = Math.max(0, s.fullness - 38);
      s.score += 15;
      setScore(s.score);
      playReveal();
      spawnParticles(target.x, target.y, '#4ade80', 14);
      spawnPopup(target.x, target.y - 26, '🍵 ชาเขียว! พุงยุบ -38%', '#16a34a');
    } else if (target.kind === 'chili') {
      s.starveMeter = 0;
      s.chiliTimer = 240; // 4s fire breath x3!
      s.score += 30;
      s.fullness = Math.min(100, s.fullness + 10);
      setScore(s.score);
      playReveal();
      spawnParticles(MASCOT_X + 30, MASCOT_Y - 10, '#f97316', 18);
      spawnPopup(MASCOT_X + 20, MASCOT_Y - 58, '🌶️ พ่นไฟ แต้ม x3!', '#ea580c');
    } else {
      s.starveMeter = 0;
      s.combo += 1;
      const mult = (s.chiliTimer > 0 ? 3 : 1) * (s.buffetTimer > 0 ? 2 : 1);
      const comboBonus = s.combo >= 4 ? Math.min(12, s.combo * 2) : 0;
      const gained = (target.points + comboBonus) * mult;
      s.score += gained;
      s.fullness = Math.min(100, s.fullness + target.fullness);
      setScore(s.score);
      playLike();
      spawnParticles(target.x, target.y, '#fde047', 10);
      spawnPopup(
        target.x,
        target.y - 26,
        mult > 1 ? `+${gained} 🔥x${mult}` : `+${gained} ${target.emoji}`,
        mult > 1 ? '#d97706' : '#db2777'
      );
    }

    if (s.fullness >= 100) {
      finishGame('pop');
    }
  }, [finishGame, resetAndStart]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.key.toLowerCase() === 'f') {
        e.preventDefault();
        tryEat();
      } else if (e.code === 'ArrowDown' || e.key.toLowerCase() === 'b' || e.key === 'Shift') {
        e.preventDefault();
        doBurp();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tryEat, doBurp]);

  useEffect(() => {
    let mounted = true;
    loadGameImage('/images/games/feast-bg.jpg')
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
        const baseBelt =
          s.phase === 'playing'
            ? s.buffetTimer > 0
              ? 6.2
              : 4.2 + (45 - s.timeLeft) * 0.06
            : 1.4;
        const beltSpeed = s.overdriveTimer > 0 ? baseBelt * 1.45 : baseBelt;

        s.beltOffset = (s.beltOffset - beltSpeed * dt) % 48;
        s.eatAnim = Math.max(0, s.eatAnim - dt);
        s.burpCooldown = Math.max(0, s.burpCooldown - dt);
        s.chiliTimer = Math.max(0, s.chiliTimer - dt);
        s.buffetTimer = Math.max(0, s.buffetTimer - dt);
        s.overdriveTimer = Math.max(0, s.overdriveTimer - dt);
        s.bannerTimer = Math.max(0, s.bannerTimer - dt);
        s.shake = Math.max(0, s.shake - 0.9 * dt);
        s.squashX += (1 - s.squashX) * 0.16 * dt;
        s.squashY += (1 - s.squashY) * 0.16 * dt;

        // Smoothly inflate belly based on fullness (1.0 -> 2.15!)
        const targetBelly = 1 + (s.fullness / 100) * 1.15;
        s.bellyScale += (targetBelly - s.bellyScale) * 0.14 * dt;

        if (s.phase === 'playing') {
          s.timeLeft = Math.max(0, s.timeLeft - dt / 60);
          setTimeLeft(Math.ceil(s.timeLeft));
          // Gentle natural digestion + Hunger pressure (forces eating!)
          s.fullness = Math.max(0, s.fullness - 0.065 * dt);
          s.starveMeter = Math.min(100, s.starveMeter + 0.19 * dt);
          if (s.starveMeter >= 100) {
            finishGame('starve');
          }

          if (s.timeLeft <= 0) {
            finishGame('time');
          }

          // Trigger VIP BBQ Buffet Event
          if (s.timeLeft <= s.nextEventAt && s.buffetTimer <= 0) {
            s.buffetTimer = 360; // 6 seconds
            s.bannerText = '🔥 หมูกระทะบุฟเฟต์ VIP! ของกินรัวๆ แต้ม x2!';
            s.bannerTimer = 140;
            s.nextEventAt -= 18;
            playReveal();
          }

          // Trigger Conveyor Overdrive Hazard Event!
          if (s.timeLeft <= s.nextOverdriveAt && s.overdriveTimer <= 0) {
            s.overdriveTimer = 300; // 5 seconds fast belt + rotten traps!
            s.bannerText = '⚡ สายพานคลั่ง! เร็วจัด + ระวังหมูบูด 🤢 & หิน 🪨!';
            s.bannerTimer = 140;
            s.nextOverdriveAt -= 22;
            playReveal();
          }

          // Spawn belt foods
          s.spawnIn -= dt;
          if (s.spawnIn <= 0) {
            const roll = Math.random();
            let item: Omit<BeltFood, 'id' | 'x' | 'y' | 'eaten'>;
            if (roll > 0.87) {
              item = { emoji: '🍵', label: 'ชาเขียว', points: 15, fullness: -35, kind: 'tea' };
            } else if (roll > 0.79) {
              item = { emoji: '🌶️', label: 'พริกนรก', points: 30, fullness: 10, kind: 'chili' };
            } else if (roll > 0.69 && s.buffetTimer <= 0) {
              item = { emoji: '🤢', label: 'หมูบูด!', points: 0, fullness: 18, kind: 'rotten' };
            } else if (roll > 0.59 && s.buffetTimer <= 0) {
              item = { emoji: '🪨', label: 'จานเปล่า/หิน', points: 0, fullness: 22, kind: 'hazard' };
            } else {
              const base = NORMAL_FOODS[Math.floor(Math.random() * NORMAL_FOODS.length)];
              item = { ...base, kind: 'food' };
            }
            s.foods.push({
              id: s.nextId++,
              x: W + 40,
              y: BELT_Y - 24,
              ...item,
              eaten: false
            });
            s.spawnIn = s.buffetTimer > 0 ? 22 + Math.random() * 14 : 32 + Math.random() * 22;
          }

          for (let i = s.foods.length - 1; i >= 0; i--) {
            const f = s.foods[i];
            f.x -= beltSpeed * dt;
            if (f.x < -50 || f.eaten) {
              // Missed a good food dish -> hunger rises & combo breaks!
              if (!f.eaten && f.kind === 'food') {
                s.combo = 0;
                s.starveMeter = Math.min(100, s.starveMeter + 16);
                spawnPopup(95, BELT_Y - 46, '😢 พลาดของอร่อย!', '#f97316');
                if (s.starveMeter >= 100) {
                  finishGame('starve');
                }
              }
              s.foods.splice(i, 1);
            }
          }
        }

        ctx.save();
        if (s.shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
        }

        // Custom AI-Generated Kawaii Mookata Restaurant Background!
        if (bgRef.current) {
          ctx.drawImage(bgRef.current, 0, 0, W, H);
          if (s.buffetTimer > 0) {
            ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
            ctx.fillRect(0, 0, W, H);
          } else if (s.chiliTimer > 0) {
            ctx.fillStyle = 'rgba(249, 115, 22, 0.18)';
            ctx.fillRect(0, 0, W, H);
          }
        } else {
          const wallGrad = ctx.createLinearGradient(0, 0, 0, H);
          wallGrad.addColorStop(0, '#fff1f2');
          wallGrad.addColorStop(1, '#fce7f3');
          ctx.fillStyle = wallGrad;
          ctx.fillRect(0, 0, W, H);
        }

        // Cozy Warm Wooden Counter Table
        const tableGrad = ctx.createLinearGradient(0, 290, 0, H);
        tableGrad.addColorStop(0, '#fde68a');
        tableGrad.addColorStop(1, '#f59e0b');
        ctx.fillStyle = tableGrad;
        ctx.fillRect(0, 294, W, H - 294);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(0, 294, W, 6);

        // Detailed Thai Mookata Brass Dome Grill on the right!
        ctx.save();
        // Grill base & glowing embers
        ctx.fillStyle = '#7c2d12';
        ctx.beginPath();
        ctx.ellipse(635, 292, 86, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        // Broth moat
        ctx.fillStyle = '#fef3c7';
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(635, 280, 82, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Brass grill dome
        const domeGrad = ctx.createRadialGradient(620, 255, 8, 635, 270, 58);
        domeGrad.addColorStop(0, '#fef08a');
        domeGrad.addColorStop(0.6, '#f59e0b');
        domeGrad.addColorStop(1, '#b45309');
        ctx.fillStyle = domeGrad;
        ctx.beginPath();
        ctx.ellipse(635, 272, 54, 24, 0, Math.PI, 0);
        ctx.quadraticCurveTo(635, 286, 581, 272);
        ctx.fill();
        // Sizzling pork strips on dome
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.roundRect(606, 258, 22, 7, 3);
        ctx.roundRect(640, 262, 24, 7, 3);
        ctx.fill();
        // Rising aromatic steam wisps
        ctx.strokeStyle = 'rgba(255,255,255,0.78)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (let k = 0; k < 4; k++) {
          const sx = 595 + k * 27;
          const prog = ((now * 0.035 + k * 19) % 52) / 52;
          const sy = 248 - prog * 52;
          ctx.globalAlpha = (1 - prog) * 0.85;
          ctx.beginPath();
          ctx.moveTo(sx + Math.sin(now * 0.006 + k) * 6, sy + 10);
          ctx.quadraticCurveTo(sx - 6, sy, sx + Math.cos(now * 0.006 + k) * 6, sy - 10);
          ctx.stroke();
        }
        ctx.restore();

        // Soft shadow under mascot
        ctx.fillStyle = 'rgba(120, 53, 15, 0.22)';
        ctx.beginPath();
        ctx.ellipse(MASCOT_X, 290, 46 * Math.min(1.5, s.bellyScale), 11, 0, 0, Math.PI * 2);
        ctx.fill();

        // Animated Chubby Mascot with Bib & Chopsticks! (NO wings!)
        const dangerTremble =
          s.fullness > 78 && s.phase === 'playing' ? (Math.random() - 0.5) * 6 : 0;
        const mood: MascotMood =
          s.phase === 'over' && overReason === 'pop'
            ? 'dizzy'
            : s.eatAnim > 0
              ? 'eat'
              : s.fullness > 80
                ? 'panic'
                : s.chiliTimer > 0 || s.buffetTimer > 0
                  ? 'happy'
                  : 'normal';

        drawAnimatedMascot(ctx, {
          mascot,
          variant: 'feast',
          x: MASCOT_X + dangerTremble,
          y: MASCOT_Y - (s.bellyScale - 1) * 14,
          scale: 1.5,
          wingAngle: s.eatAnim > 0 ? -0.6 : Math.sin(now * 0.008) * 0.35,
          earWiggle: Math.sin(now * 0.012) * 0.22,
          bellyScale: s.bellyScale,
          faceRedness: s.chiliTimer > 0 ? 0.95 : Math.max(0, (s.fullness - 55) / 45),
          mood,
          effect: s.chiliTimer > 0 ? 'fire' : s.fullness > 75 ? 'sweat' : 'none',
          squashX: s.squashX,
          squashY: s.squashY,
          timeMs: now
        });

        // Sleek Metallic Conveyor Belt
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, BELT_Y - 8, W, 48);
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, BELT_Y - 4, W, 40);
        ctx.fillStyle = '#475569';
        for (let bx = s.beltOffset - 48; bx < W + 48; bx += 48) {
          ctx.beginPath();
          ctx.roundRect(bx, BELT_Y + 2, 26, 28, 6);
          ctx.fill();
        }
        // Metallic rails
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, BELT_Y - 8, W, 4);
        ctx.fillRect(0, BELT_Y + 36, W, 4);

        // Glowing Eat Zone Target Box + Clean Pill Label below belt
        ctx.save();
        ctx.fillStyle = 'rgba(244, 114, 182, 0.24)';
        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(EAT_ZONE_X - EAT_ZONE_W / 2, BELT_Y - 52, EAT_ZONE_W, 86, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#be185d';
        ctx.beginPath();
        ctx.roundRect(EAT_ZONE_X - 78, BELT_Y + 46, 156, 24, 12);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 11.5px Prompt, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✨ โซนงับ! (Space / แตะ)', EAT_ZONE_X, BELT_Y + 58);
        ctx.restore();

        // Draw Food Plates on Conveyor
        for (const f of s.foods) {
          ctx.save();
          // Plate
          ctx.fillStyle = f.kind === 'hazard' ? '#cbd5e1' : '#ffffff';
          ctx.strokeStyle = f.kind === 'chili' ? '#ea580c' : f.kind === 'tea' ? '#22c55e' : '#f472b6';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(f.x, f.y + 14, 28, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Emoji
          ctx.font = '34px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(f.emoji, f.x, f.y - 4);
          ctx.restore();
        }

        // Fullness & Hunger Warning Meter (Top Left)
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = s.fullness > 78 || s.starveMeter > 70 ? '#e11d48' : '#f472b6';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(18, 16, 248, 68, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = s.fullness > 78 ? '#e11d48' : '#9d174d';
        ctx.font = '800 11.5px Prompt, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(
          s.fullness > 78 ? `⚠️ พุงจะแตก! (${Math.round(s.fullness)}%)` : `🫃 ความอิ่ม (${Math.round(s.fullness)}%)`,
          30,
          32
        );
        ctx.fillStyle = '#fce7f3';
        ctx.beginPath();
        ctx.roundRect(30, 38, 224, 10, 5);
        ctx.fill();
        const barColor = s.fullness > 78 ? '#e11d48' : s.fullness > 50 ? '#f59e0b' : '#ec4899';
        ctx.fillStyle = barColor;
        ctx.beginPath();
        ctx.roundRect(30, 38, Math.max(4, (224 * s.fullness) / 100), 10, 5);
        ctx.fill();

        // Hunger / Starve Bar (beneath fullness!)
        ctx.fillStyle = s.starveMeter > 70 ? '#e11d48' : '#b45309';
        ctx.font = '800 10.5px Prompt, sans-serif';
        ctx.fillText(
          s.starveMeter > 70 ? `😵 หิวจะเป็ลมแล้ว! รีบกิน!` : `🍽️ ความหิว (${Math.round(s.starveMeter)}%)`,
          30,
          61
        );
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.roundRect(30, 66, 224, 8, 4);
        ctx.fill();
        ctx.fillStyle = s.starveMeter > 70 ? '#ef4444' : '#f59e0b';
        ctx.beginPath();
        ctx.roundRect(30, 66, Math.max(4, (224 * s.starveMeter) / 100), 8, 4);
        ctx.fill();
        ctx.restore();

        // HUD Score & Timer Pill (Top Right)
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
          pop.y -= 1.3 * dt;
          pop.life -= 0.025 * dt;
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

        // Banner
        if (s.bannerTimer > 0 && s.bannerText) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, s.bannerTimer / 25);
          ctx.fillStyle = 'rgba(217, 119, 6, 0.94)';
          ctx.beginPath();
          ctx.roundRect(W / 2 - 220, 76, 440, 34, 17);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 13px Prompt, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(s.bannerText, W / 2, 94);
          ctx.restore();
        }

        ctx.restore();
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [finishGame, mascot, overReason]);

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl border-2 border-pink-300/80 bg-pink-100 shadow-neon-pink select-none">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => {
            e.preventDefault();
            tryEat();
          }}
          className="block w-full h-auto cursor-pointer touch-none"
        />

        {/* Quick Mobile/Mouse Burp Button during gameplay */}
        {phase === 'playing' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              doBurp();
            }}
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-2xl border-2 border-emerald-300 bg-emerald-500 px-4 py-2 text-xs font-extrabold text-white shadow-lg transition hover:bg-emerald-600 active:scale-95"
          >
            <Wind className="h-4 w-4" />
            <span>เรอ / ระบายพุง (↓)</span>
          </button>
        )}

        {phase === 'ready' && (
          <div
            onClick={resetAndStart}
            className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center bg-pink-950/20 backdrop-blur-[1px] p-4 text-center"
          >
            <div className="rounded-3xl border-2 border-pink-200 bg-white/95 backdrop-blur-md px-7 py-6 shadow-2xl space-y-3 max-w-sm">
              <p className="text-lg font-extrabold text-pink-700">
                🍜 แข่งกินหมูกระทะพุงกาง!
              </p>
              <p className="text-xs text-meekor-ink/75">
                กด <strong>Space / แตะจอ</strong> เพื่อป้อนอาหารเมื่อเข้าโซนชมพู ยิ่งกินตัวจะยิ่งอ้วนกลม! ระวังพุงแตก — กดปุ่ม <strong>🍵 เรอ (↓)</strong> หรือกินชาเขียวระบายพุง หลีกเลี่ยงหิน 🪨 และกินพริก 🌶️ เพื่อพ่นไฟ x3!
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-500 to-amber-500 px-5 py-2.5 text-xs font-extrabold text-white shadow">
                <Play className="h-3.5 w-3.5 fill-white" /> เริ่มกินบุฟเฟต์ 45 วิ!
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
                {overReason === 'pop'
                  ? '💥 พุงแตกแล้วจ้า!!'
                  : overReason === 'starve'
                    ? '😵 หิวตาลายเป็นลม!!'
                    : '⏱️ หมดเวลาบุฟเฟต์!'}
              </h3>
              <p className="text-xs text-meekor-ink/65">
                {overReason === 'pop'
                  ? 'กินเพลินเกินไปจนตัวกลมระเบิด! คราวหน้าอย่าลืมกดเรอนะ 🍵'
                  : overReason === 'starve'
                    ? 'ปล่อยอาหารไหลทิ้งนานเกินไปจนน้องหิวเป็นลม! ต้องรีบงับนะ!'
                    : `อิ่มจุกๆ ครบ 45 วินาที! ทำคะแนนได้สุดยอดมาก!`}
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-amber-500 py-2.5 text-sm font-extrabold text-white shadow-md hover:brightness-105"
              >
                <RotateCcw className="h-4 w-4" /> กินใหม่อีกครั้ง (Space)
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-meekor-ink/70 px-1">
        <span>🎮 แตะจอ / Spacebar = งับอาหาร • ↓ / ปุ่มเขียว = เรอระบายพุง</span>
        <span>🌶️ พริก = พ่นไฟ x3 • 🍵 ชาเขียว = ยุบพุง • 🪨 หิน = จุก!</span>
      </div>
    </div>
  );
}
