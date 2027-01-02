'use client';

import type { MascotCharacterId } from '@meekor/shared';

export type MascotMood = 'normal' | 'happy' | 'jump' | 'dizzy' | 'sleep' | 'eat' | 'panic';

export interface MascotDrawOptions {
  mascot: MascotCharacterId;
  x: number;
  y: number;
  scale?: number;
  tilt?: number;
  wingAngle?: number; // radians: negative = up, positive = down
  runPhase?: number; // continuous phase for leg/arm stride
  earWiggle?: number; // radians for lively ear/tuft movement
  bellyScale?: number; // 1.0 = normal, up to 2.2 = super chubby!
  faceRedness?: number; // 0..1 for spicy chili / full belly blush
  facingLeft?: boolean;
  isAirborne?: boolean;
  mood?: MascotMood;
  effect?: 'none' | 'fire' | 'angel' | 'sweat' | 'visor';
  squashX?: number;
  squashY?: number;
  timeMs?: number;
}

/**
 * Draws an animated, multi-part kawaii Bear or Duck mascot at 60fps:
 * - Independently articulated flapping wings, wiggling ears/tuft, running legs
 * - Dynamic belly inflation (Chubby Feast!) & face blush/redness
 * - Automatic eye blinking & reactive expressions + special accessories (halo, fire, sweat, mod visor)
 */
export function drawAnimatedMascot(ctx: CanvasRenderingContext2D, opts: MascotDrawOptions) {
  const {
    mascot,
    x,
    y,
    scale = 1,
    tilt = 0,
    wingAngle = 0,
    runPhase = 0,
    earWiggle = 0,
    bellyScale = 1,
    faceRedness = 0,
    facingLeft = false,
    isAirborne = false,
    mood = 'normal',
    effect = 'none',
    squashX = 1,
    squashY = 1,
    timeMs = 0
  } = opts;

  const isBlinking = mood === 'normal' && timeMs % 3400 > 3260;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale((facingLeft ? -1 : 1) * scale * squashX, scale * squashY);

  if (mascot === 'bear') {
    drawBear(ctx, { wingAngle, runPhase, earWiggle, bellyScale, faceRedness, isAirborne, mood, isBlinking });
  } else {
    drawDuck(ctx, { wingAngle, runPhase, earWiggle, bellyScale, faceRedness, isAirborne, mood, isBlinking });
  }

  // Optional Mod Visor / Shades
  if (effect === 'visor') {
    ctx.save();
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(1, -20, 17, 8, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(4, -18, 6, 2);
    ctx.restore();
  }

  // Angel Halo (innocent mode!)
  if (effect === 'angel') {
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(2, -37 + Math.sin(timeMs * 0.006) * 2, 14, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Sweat drop
  if (effect === 'sweat') {
    ctx.save();
    const sy = -22 + ((timeMs * 0.02) % 8);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-14, sy - 6);
    ctx.quadraticCurveTo(-19, sy + 2, -14, sy + 5);
    ctx.quadraticCurveTo(-9, sy + 2, -14, sy - 6);
    ctx.fill();
    ctx.restore();
  }

  // Spicy Fire Breath!
  if (effect === 'fire') {
    ctx.save();
    const flicker = Math.sin(timeMs * 0.04) * 5;
    const fGrad = ctx.createLinearGradient(18, -10, 62 + flicker, -10);
    fGrad.addColorStop(0, '#fef08a');
    fGrad.addColorStop(0.5, '#fb923c');
    fGrad.addColorStop(1, 'rgba(239, 68, 68, 0.1)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(18, -10);
    ctx.quadraticCurveTo(42, -26 - flicker, 64 + flicker, -12);
    ctx.quadraticCurveTo(44, 6 + flicker, 18, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Sleeping Zzz
  if (mood === 'sleep') {
    ctx.save();
    ctx.fillStyle = '#6366f1';
    ctx.font = '800 13px Prompt, sans-serif';
    const lift = (timeMs * 0.02) % 16;
    ctx.globalAlpha = 1 - lift / 16;
    ctx.fillText('Z', 16, -26 - lift);
    ctx.font = '800 10px Prompt, sans-serif';
    ctx.fillText('z', 26, -34 - lift * 0.7);
    ctx.restore();
  }

  // Dizzy spinning stars on Game Over
  if (mood === 'dizzy') {
    const spin = timeMs * 0.008;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 18;
      const sy = -36 + Math.sin(a) * 5;
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawBear(
  ctx: CanvasRenderingContext2D,
  p: {
    wingAngle: number;
    runPhase: number;
    earWiggle: number;
    bellyScale: number;
    faceRedness: number;
    isAirborne: boolean;
    mood: MascotMood;
    isBlinking: boolean;
  }
) {
  const outline = '#5c3424';
  const fur = '#c08253';
  const furLight = '#f6dfc8';
  const wingFill = '#fbcfe8';
  const wingStroke = '#db2777';
  const bScale = Math.max(1, Math.min(2.3, p.bellyScale));

  // Back wing (behind body)
  ctx.save();
  ctx.translate(-8 * bScale * 0.85, -2);
  ctx.rotate(-0.35 + p.wingAngle * 0.85);
  ctx.fillStyle = '#f9a8d4';
  ctx.strokeStyle = wingStroke;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-14, -4, 14, 7.5, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Animated legs
  const legSwing = p.isAirborne ? 0.55 : Math.sin(p.runPhase) * 0.65;
  ctx.save();
  ctx.translate(-5, 16 + (bScale - 1) * 10);
  ctx.rotate(-legSwing);
  ctx.fillStyle = '#a4693e';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-5, -2, 10, 14, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(6, 16 + (bScale - 1) * 10);
  ctx.rotate(legSwing);
  ctx.fillStyle = fur;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-5, -2, 10, 14, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Cute round tail
  ctx.fillStyle = fur;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(-19 * bScale * 0.9, 10, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Chubby inflatable body!
  ctx.fillStyle = p.faceRedness > 0.5 ? '#ef6c57' : fur;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, 6 + (bScale - 1) * 4, 19 * bScale, 16 * (1 + (bScale - 1) * 0.85), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly patch (scales with chubbiness!)
  ctx.fillStyle = p.faceRedness > 0.65 ? '#fecaca' : furLight;
  ctx.beginPath();
  ctx.ellipse(5 * bScale * 0.85, 8 + (bScale - 1) * 4, 10 * bScale, 9.5 * (1 + (bScale - 1) * 0.8), 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute pink scarf
  ctx.fillStyle = '#f472b6';
  ctx.strokeStyle = '#9d174d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-14, -6, 28, 7, 3.5);
  ctx.fill();
  ctx.stroke();

  // Back ear (wiggles!)
  ctx.save();
  ctx.translate(10, -24);
  ctx.rotate(p.earWiggle);
  ctx.fillStyle = '#a4693e';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Front ear (wiggles!)
  ctx.save();
  ctx.translate(-8, -24);
  ctx.rotate(-p.earWiggle);
  ctx.fillStyle = fur;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f9a8d4';
  ctx.beginPath();
  ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Head (puffs slightly when super full!)
  const headPuff = 1 + (bScale - 1) * 0.18;
  ctx.fillStyle = p.faceRedness > 0.5 ? '#ef6c57' : fur;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(2, -13, 18.5 * headPuff, 16 * headPuff, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snout
  ctx.fillStyle = furLight;
  ctx.beginPath();
  ctx.ellipse(13, -10, 7.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Little nose
  ctx.fillStyle = outline;
  ctx.beginPath();
  ctx.ellipse(16, -12, 3, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mouth
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  if (p.mood === 'eat') {
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(14, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    if (p.mood === 'happy' || p.mood === 'jump') {
      ctx.arc(14, -8.5, 3.2, 0.1, Math.PI - 0.1);
    } else if (p.mood === 'dizzy' || p.mood === 'panic') {
      ctx.arc(14, -6.5, 2.8, Math.PI + 0.3, -0.3);
    } else {
      ctx.moveTo(15.5, -10);
      ctx.quadraticCurveTo(14.5, -7.5, 12, -8);
    }
    ctx.stroke();
  }

  // Rosy cheek (grows redder & puffier when eating/blushing!)
  ctx.fillStyle = `rgba(244, 63, 94, ${0.45 + p.faceRedness * 0.45})`;
  ctx.beginPath();
  ctx.ellipse(7, -8.5, 4.5 * headPuff, 3 * headPuff, 0, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 8, -16, outline, p.mood, p.isBlinking);

  // Front articulated wing
  ctx.save();
  ctx.translate(-5 * bScale * 0.85, 2);
  ctx.rotate(p.wingAngle);
  ctx.fillStyle = wingFill;
  ctx.strokeStyle = wingStroke;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-12, 0, 15, 8.5, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(219, 39, 119, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(-19, -2);
  ctx.moveTo(-7, 3);
  ctx.lineTo(-17, 3);
  ctx.stroke();
  ctx.restore();
}

function drawDuck(
  ctx: CanvasRenderingContext2D,
  p: {
    wingAngle: number;
    runPhase: number;
    earWiggle: number;
    bellyScale: number;
    faceRedness: number;
    isAirborne: boolean;
    mood: MascotMood;
    isBlinking: boolean;
  }
) {
  const outline = '#713f12';
  const bodyYellow = p.faceRedness > 0.55 ? '#fb923c' : '#fde047';
  const wingYellow = '#facc15';
  const beakOrange = '#fb923c';
  const beakStroke = '#c2410c';
  const bScale = Math.max(1, Math.min(2.3, p.bellyScale));

  const legSwing = p.isAirborne ? 0.5 : Math.sin(p.runPhase) * 0.7;
  ctx.save();
  ctx.translate(-4, 17 + (bScale - 1) * 10);
  ctx.rotate(-legSwing);
  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = beakStroke;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-3, -2, 12, 8, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(6, 17 + (bScale - 1) * 10);
  ctx.rotate(legSwing);
  ctx.fillStyle = beakOrange;
  ctx.strokeStyle = beakStroke;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-3, -2, 13, 8, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Tail tuft
  ctx.fillStyle = bodyYellow;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-16 * bScale * 0.85, 4);
  ctx.quadraticCurveTo(-28 * bScale * 0.85, -2, -23 * bScale * 0.85, 9);
  ctx.quadraticCurveTo(-26 * bScale * 0.85, 14, -15 * bScale * 0.85, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Back wing
  ctx.save();
  ctx.translate(-2 * bScale * 0.85, -1);
  ctx.rotate(-0.3 + p.wingAngle * 0.85);
  ctx.fillStyle = '#eab308';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(-11, -3, 13, 7, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Plump inflatable duck body
  ctx.fillStyle = bodyYellow;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, 6 + (bScale - 1) * 4, 20 * bScale, 15.5 * (1 + (bScale - 1) * 0.85), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.ellipse(6 * bScale * 0.85, 9 + (bScale - 1) * 4, 11 * bScale, 8.5 * (1 + (bScale - 1) * 0.8), 0, 0, Math.PI * 2);
  ctx.fill();

  const headPuff = 1 + (bScale - 1) * 0.16;
  ctx.fillStyle = bodyYellow;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(3, -12, 17 * headPuff, 15.5 * headPuff, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute bouncing head feather tuft!
  ctx.save();
  ctx.translate(1, -27);
  ctx.rotate(Math.sin(p.runPhase * 0.5) * 0.15 + p.wingAngle * 0.2 + p.earWiggle);
  ctx.fillStyle = bodyYellow;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.quadraticCurveTo(-5, -10, 3, -9);
  ctx.quadraticCurveTo(6, -13, 9, -4);
  ctx.quadraticCurveTo(4, 0, 0, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Orange beak (opens wide when eating!)
  ctx.fillStyle = beakOrange;
  ctx.strokeStyle = beakStroke;
  ctx.lineWidth = 2.4;
  const beakH = p.mood === 'eat' ? 7 : p.mood === 'happy' || p.mood === 'jump' ? 5.5 : 4.2;
  ctx.beginPath();
  ctx.ellipse(21, -10, 8.5, beakH, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(16, -9.5);
  ctx.lineTo(28, -9.5);
  ctx.stroke();

  ctx.fillStyle = `rgba(251, 113, 133, ${0.5 + p.faceRedness * 0.4})`;
  ctx.beginPath();
  ctx.ellipse(10, -8, 4.5 * headPuff, 2.8 * headPuff, 0, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 10, -15, outline, p.mood, p.isBlinking);

  // Front articulated wing
  ctx.save();
  ctx.translate(-3 * bScale * 0.85, 4);
  ctx.rotate(p.wingAngle);
  ctx.fillStyle = wingYellow;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(-9, 1, 14.5, 8.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  ex: number,
  ey: number,
  color: string,
  mood: MascotMood,
  isBlinking: boolean
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';

  if (mood === 'dizzy') {
    ctx.beginPath();
    ctx.moveTo(ex - 3.5, ey - 3.5);
    ctx.lineTo(ex + 3.5, ey + 3.5);
    ctx.moveTo(ex + 3.5, ey - 3.5);
    ctx.lineTo(ex - 3.5, ey + 3.5);
    ctx.stroke();
  } else if (mood === 'sleep') {
    // Closed peaceful sleeping eye (u curve)
    ctx.beginPath();
    ctx.arc(ex, ey - 1, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else if (mood === 'happy' || mood === 'eat' || isBlinking) {
    ctx.beginPath();
    ctx.arc(ex, ey + 1, 4, Math.PI + 0.25, -0.25);
    ctx.stroke();
  } else if (mood === 'panic') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, ey, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ex + 1, ey, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(ex, ey, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 1.4, ey - 1.4, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex - 1.2, ey + 1.4, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
