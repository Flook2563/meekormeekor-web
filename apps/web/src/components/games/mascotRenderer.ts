'use client';

import type { MascotCharacterId } from '@meekor/shared';

export type MascotMood = 'normal' | 'happy' | 'jump' | 'dizzy';

export interface MascotDrawOptions {
  mascot: MascotCharacterId;
  x: number;
  y: number;
  scale?: number;
  tilt?: number;
  wingAngle?: number; // radians: negative = up, positive = down
  runPhase?: number; // continuous phase for leg/arm stride
  isAirborne?: boolean;
  mood?: MascotMood;
  squashX?: number;
  squashY?: number;
  timeMs?: number;
}

/**
 * Draws an animated, multi-part kawaii Bear or Duck mascot at 60fps:
 * - Independently articulated flapping wings
 * - Animated running legs & arms
 * - Automatic eye blinking & reactive facial expressions (normal / happy / jump / dizzy)
 * - Squash-and-stretch support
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
    isAirborne = false,
    mood = 'normal',
    squashX = 1,
    squashY = 1,
    timeMs = 0
  } = opts;

  const isBlinking = mood === 'normal' && timeMs % 3400 > 3260;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale * squashX, scale * squashY);

  if (mascot === 'bear') {
    drawBear(ctx, { wingAngle, runPhase, isAirborne, mood, isBlinking });
  } else {
    drawDuck(ctx, { wingAngle, runPhase, isAirborne, mood, isBlinking });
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

  // Back wing (behind body)
  ctx.save();
  ctx.translate(-8, -2);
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
  // Back leg
  ctx.save();
  ctx.translate(-5, 16);
  ctx.rotate(-legSwing);
  ctx.fillStyle = '#a4693e';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-5, -2, 10, 14, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Front leg
  ctx.save();
  ctx.translate(6, 16);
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
  ctx.arc(-19, 10, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Chubby body
  ctx.fillStyle = fur;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, 6, 19, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly patch
  ctx.fillStyle = furLight;
  ctx.beginPath();
  ctx.ellipse(5, 8, 10, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute pink scarf
  ctx.fillStyle = '#f472b6';
  ctx.strokeStyle = '#9d174d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-14, -6, 28, 7, 3.5);
  ctx.fill();
  ctx.stroke();

  // Back ear
  ctx.fillStyle = '#a4693e';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(10, -24, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front ear
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.arc(-8, -24, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f9a8d4';
  ctx.beginPath();
  ctx.arc(-8, -24, 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = fur;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(2, -13, 18.5, 16, 0, 0, Math.PI * 2);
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
  ctx.beginPath();
  if (p.mood === 'happy' || p.mood === 'jump') {
    ctx.arc(14, -8.5, 3.2, 0.1, Math.PI - 0.1);
  } else if (p.mood === 'dizzy') {
    ctx.arc(14, -6.5, 2.5, Math.PI + 0.3, -0.3);
  } else {
    ctx.moveTo(15.5, -10);
    ctx.quadraticCurveTo(14.5, -7.5, 12, -8);
  }
  ctx.stroke();

  // Rosy cheek
  ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
  ctx.beginPath();
  ctx.ellipse(7, -8.5, 4.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (facing right)
  drawEyes(ctx, 8, -16, outline, p.mood, p.isBlinking);

  // Front articulated wing (flaps up & down!)
  ctx.save();
  ctx.translate(-5, 2);
  ctx.rotate(p.wingAngle);
  ctx.fillStyle = wingFill;
  ctx.strokeStyle = wingStroke;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-12, 0, 15, 8.5, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Inner wing feather detail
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
    isAirborne: boolean;
    mood: MascotMood;
    isBlinking: boolean;
  }
) {
  const outline = '#713f12';
  const bodyYellow = '#fde047';
  const wingYellow = '#facc15';
  const beakOrange = '#fb923c';
  const beakStroke = '#c2410c';

  // Animated webbed feet
  const legSwing = p.isAirborne ? 0.5 : Math.sin(p.runPhase) * 0.7;
  // Back foot
  ctx.save();
  ctx.translate(-4, 17);
  ctx.rotate(-legSwing);
  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = beakStroke;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-3, -2, 12, 8, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Front foot
  ctx.save();
  ctx.translate(6, 17);
  ctx.rotate(legSwing);
  ctx.fillStyle = beakOrange;
  ctx.strokeStyle = beakStroke;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-3, -2, 13, 8, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Cute tail tuft
  ctx.fillStyle = bodyYellow;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-16, 4);
  ctx.quadraticCurveTo(-28, -2, -23, 9);
  ctx.quadraticCurveTo(-26, 14, -15, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Back wing
  ctx.save();
  ctx.translate(-2, -1);
  ctx.rotate(-0.3 + p.wingAngle * 0.85);
  ctx.fillStyle = '#eab308';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(-11, -3, 13, 7, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Plump duck body
  ctx.fillStyle = bodyYellow;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, 6, 20, 15.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft cream belly highlight
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.ellipse(6, 9, 11, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = bodyYellow;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(3, -12, 17, 15.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute head feather tuft (bounces with wing/run!)
  ctx.save();
  ctx.translate(1, -27);
  ctx.rotate(Math.sin(p.runPhase * 0.5) * 0.15 + p.wingAngle * 0.2);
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

  // Orange beak (opens slightly when happy/jumping!)
  ctx.fillStyle = beakOrange;
  ctx.strokeStyle = beakStroke;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(21, -10, 8.5, p.mood === 'happy' || p.mood === 'jump' ? 5.5 : 4.2, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(16, -9.5);
  ctx.lineTo(28, -9.5);
  ctx.stroke();

  // Rosy cheek
  ctx.fillStyle = 'rgba(251, 113, 133, 0.5)';
  ctx.beginPath();
  ctx.ellipse(10, -8, 4.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  drawEyes(ctx, 10, -15, outline, p.mood, p.isBlinking);

  // Front articulated wing (flaps vigorously!)
  ctx.save();
  ctx.translate(-3, 4);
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
    // > < dizzy eye
    ctx.beginPath();
    ctx.moveTo(ex - 3.5, ey - 3.5);
    ctx.lineTo(ex + 3.5, ey + 3.5);
    ctx.moveTo(ex + 3.5, ey - 3.5);
    ctx.lineTo(ex - 3.5, ey + 3.5);
    ctx.stroke();
  } else if (mood === 'happy' || isBlinking) {
    // Cute curved ^ eye
    ctx.beginPath();
    ctx.arc(ex, ey + 1, 4, Math.PI + 0.25, -0.25);
    ctx.stroke();
  } else {
    // Big sparkling kawaii eye
    ctx.beginPath();
    ctx.arc(ex, ey, 4.3, 0, Math.PI * 2);
    ctx.fill();
    // Main white sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 1.4, ey - 1.4, 1.7, 0, Math.PI * 2);
    ctx.fill();
    // Tiny secondary sparkle
    ctx.beginPath();
    ctx.arc(ex - 1.2, ey + 1.4, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
