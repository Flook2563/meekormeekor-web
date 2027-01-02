'use client';

import type { MascotCharacterId } from '@meekor/shared';

export type MascotMood = 'normal' | 'happy' | 'jump' | 'dizzy' | 'sleep' | 'eat' | 'panic';

/**
 * Each game gets its own tailor-made outfit, props, and arm/wing animation!
 * - 'flappy': Cute flapping pastel wings + sky scarf
 * - 'runner': Sporty headband + pumping arms & legs (NO wings)
 * - 'feast': Checkered eating bib + chopsticks/spoon lifting to mouth + inflatable belly (NO wings)
 * - 'sneaky': Cute gaming headset + sneaky snacking/napping vs angelic hands (NO wings)
 * - 'fishing': Wide straw fisherman hat + paws gripping fishing rod (NO wings)
 * - 'slap': Mod police cap + neon visor + swinging Ban Hammer / Swatter (NO wings)
 */
export type MascotVariant = 'flappy' | 'runner' | 'feast' | 'sneaky' | 'fishing' | 'slap';

export interface MascotDrawOptions {
  mascot: MascotCharacterId;
  variant?: MascotVariant;
  x: number;
  y: number;
  scale?: number;
  tilt?: number;
  wingAngle?: number; // radians for wings (flappy) or arm swing
  runPhase?: number; // continuous phase for leg/arm stride
  earWiggle?: number; // radians for lively ear/tuft movement
  bellyScale?: number; // 1.0 = normal, up to 2.2 = super chubby!
  faceRedness?: number; // 0..1 for spicy chili / full belly blush
  swingAngle?: number; // for Slap game hammer swing
  facingLeft?: boolean;
  isAirborne?: boolean;
  mood?: MascotMood;
  effect?: 'none' | 'fire' | 'angel' | 'sweat' | 'visor';
  squashX?: number;
  squashY?: number;
  timeMs?: number;
}

export function drawAnimatedMascot(ctx: CanvasRenderingContext2D, opts: MascotDrawOptions) {
  const {
    mascot,
    variant = 'flappy',
    x,
    y,
    scale = 1,
    tilt = 0,
    wingAngle = 0,
    runPhase = 0,
    earWiggle = 0,
    bellyScale = 1,
    faceRedness = 0,
    swingAngle = 0,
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
    drawBear(ctx, {
      variant,
      wingAngle,
      runPhase,
      earWiggle,
      bellyScale,
      faceRedness,
      swingAngle,
      isAirborne,
      mood,
      isBlinking,
      timeMs
    });
  } else {
    drawDuck(ctx, {
      variant,
      wingAngle,
      runPhase,
      earWiggle,
      bellyScale,
      faceRedness,
      swingAngle,
      isAirborne,
      mood,
      isBlinking,
      timeMs
    });
  }

  // Headgear / Variant-specific Accessories (rendered on top of head!)
  drawHeadAccessory(ctx, variant, bellyScale, timeMs);

  // Optional Mod Visor / Shades
  if (effect === 'visor' || variant === 'slap') {
    ctx.save();
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(1, -20, 17, 8, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(4, -18, 6, 2);
    ctx.restore();
  }

  // Angel Halo (innocent mode!)
  if (effect === 'angel') {
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(2, -39 + Math.sin(timeMs * 0.006) * 2, 15, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Sweat drop
  if (effect === 'sweat') {
    ctx.save();
    const sy = -22 + ((timeMs * 0.02) % 8);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-14, sy - 6);
    ctx.quadraticCurveTo(-19, sy + 2, -14, sy + 5);
    ctx.quadraticCurveTo(-9, sy + 2, -14, sy - 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Spicy Fire Breath!
  if (effect === 'fire') {
    ctx.save();
    const flicker = Math.sin(timeMs * 0.04) * 5;
    const fGrad = ctx.createLinearGradient(18, -10, 68 + flicker, -10);
    fGrad.addColorStop(0, '#fef08a');
    fGrad.addColorStop(0.5, '#fb923c');
    fGrad.addColorStop(1, 'rgba(239, 68, 68, 0.08)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(18, -10);
    ctx.quadraticCurveTo(44, -28 - flicker, 70 + flicker, -12);
    ctx.quadraticCurveTo(46, 8 + flicker, 18, -5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Sleeping Zzz
  if (mood === 'sleep') {
    ctx.save();
    ctx.fillStyle = '#6366f1';
    ctx.font = '900 14px Prompt, sans-serif';
    const lift = (timeMs * 0.02) % 18;
    ctx.globalAlpha = 1 - lift / 18;
    ctx.fillText('Z', 18, -26 - lift);
    ctx.font = '900 10px Prompt, sans-serif';
    ctx.fillText('z', 29, -36 - lift * 0.7);
    ctx.restore();
  }

  // Dizzy spinning stars on Game Over
  if (mood === 'dizzy') {
    const spin = timeMs * 0.008;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 19;
      const sy = -38 + Math.sin(a) * 5;
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawHeadAccessory(
  ctx: CanvasRenderingContext2D,
  variant: MascotVariant,
  bellyScale: number,
  timeMs: number
) {
  const headPuff = 1 + (Math.max(1, Math.min(2.3, bellyScale)) - 1) * 0.16;

  if (variant === 'runner') {
    // Sporty pink headband with fluttering tail!
    ctx.save();
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = '#9d174d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-15, -24, 33, 6.5, 3);
    ctx.fill();
    ctx.stroke();
    // Fluttering ribbon tails on back
    const flutter = Math.sin(timeMs * 0.025) * 4;
    ctx.beginPath();
    ctx.moveTo(-15, -22);
    ctx.quadraticCurveTo(-24, -26 + flutter, -31, -20 + flutter);
    ctx.lineTo(-27, -15 + flutter);
    ctx.quadraticCurveTo(-21, -20 + flutter, -14, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (variant === 'sneaky') {
    // Cute pastel streamer gaming headphones!
    ctx.save();
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(2, -16, 19.5 * headPuff, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    // Ear cup (side)
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(-7, -14, 6.5, 9, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Glowing LED ring on earcup
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-7, -14, 3.5, 5.5, -0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (variant === 'fishing') {
    // Cute wide-brim Straw Fisherman Hat!
    ctx.save();
    // Hat brim
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.ellipse(2, -26, 26, 7.5, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hat dome
    ctx.fillStyle = '#fcd34d';
    ctx.beginPath();
    ctx.arc(2, -27, 14, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red/pink ribbon band
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-11, -30, 26, 4.5);
    ctx.restore();
  } else if (variant === 'slap') {
    // Cool Mod Police / Patrol Cap!
    ctx.save();
    ctx.fillStyle = '#312e81';
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(1, -24, 15, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cap visor bill
    ctx.fillStyle = '#4f46e5';
    ctx.beginPath();
    ctx.ellipse(12, -24, 12, 4, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Gold MOD star emblem
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(5, -31, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawNeckAndBib(
  ctx: CanvasRenderingContext2D,
  variant: MascotVariant,
  bellyScale: number
) {
  const bScale = Math.max(1, Math.min(2.3, bellyScale));
  if (variant === 'feast') {
    // Cute white & pink checkered eating bib!
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.lineTo(14, -4);
    ctx.quadraticCurveTo(18 * Math.min(1.3, bScale), 12, 4, 17);
    ctx.quadraticCurveTo(-11, 13, -10, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Little pink heart/polka on bib
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(3, 6, 3.2, 0, Math.PI * 2);
    ctx.fill();
    // Neck tie ribbon
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.roundRect(-13, -6.5, 27, 5, 2.5);
    ctx.fill();
    ctx.restore();
  } else if (variant === 'flappy') {
    // Cute pink sky scarf
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#9d174d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-14, -6, 28, 7, 3.5);
    ctx.fill();
    ctx.stroke();
  }
}

function drawVariantArmAndProp(
  ctx: CanvasRenderingContext2D,
  p: {
    mascot: MascotCharacterId;
    variant: MascotVariant;
    fur: string;
    outline: string;
    wingAngle: number;
    runPhase: number;
    bellyScale: number;
    swingAngle: number;
    mood: MascotMood;
    timeMs: number;
  }
) {
  const bScale = Math.max(1, Math.min(2.3, p.bellyScale));

  if (p.variant === 'flappy') {
    // Articulated Flappy Wing!
    ctx.save();
    ctx.translate(-5 * bScale * 0.85, 2);
    ctx.rotate(p.wingAngle);
    ctx.fillStyle = p.mascot === 'bear' ? '#fbcfe8' : '#facc15';
    ctx.strokeStyle = p.mascot === 'bear' ? '#db2777' : p.outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(-11, 0, 15, 8.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (p.variant === 'runner') {
    // Sporty pumping paw/wing!
    ctx.save();
    ctx.translate(2, 2);
    ctx.rotate(Math.sin(p.runPhase) * 0.85);
    ctx.fillStyle = p.fur;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-4, -3, 14, 9, 4.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (p.variant === 'feast') {
    // Cute paw holding chopsticks lifting toward mouth when eating!
    const lift = p.mood === 'eat' ? -0.85 : Math.sin(p.timeMs * 0.008) * 0.12;
    ctx.save();
    ctx.translate(8 * bScale * 0.7, 4);
    ctx.rotate(lift);
    // Chopsticks
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(25, -10);
    ctx.moveTo(4, 2);
    ctx.lineTo(25, -4);
    ctx.stroke();
    // Cute round paw gripping chopsticks
    ctx.fillStyle = p.fur;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(4, 0, 7.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (p.variant === 'sneaky') {
    // Paw holding snack when sneaking, or folded neatly when pretending!
    ctx.save();
    if (p.mood === 'eat' || p.mood === 'sleep') {
      const chew = Math.sin(p.timeMs * 0.02) * 3;
      ctx.translate(10, 4 + chew);
      ctx.fillStyle = p.fur;
      ctx.strokeStyle = p.outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 5.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Little snack chip in paw when eating
      if (p.mood === 'eat') {
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(8, -3, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      ctx.translate(9, 8);
      ctx.fillStyle = p.fur;
      ctx.strokeStyle = p.outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 5.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (p.variant === 'fishing') {
    // Paw reaching forward gripping the fishing rod!
    ctx.save();
    ctx.translate(14, 3);
    ctx.fillStyle = p.fur;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.5, 6, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (p.variant === 'slap') {
    // Paw wielding a Ban Hammer / Pink Flyswatter that swings on click!
    ctx.save();
    ctx.translate(11, 2);
    ctx.rotate(-0.45 + p.swingAngle);
    // Hammer handle
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(18, -20);
    ctx.stroke();
    // Cute pastel Ban Hammer head!
    ctx.save();
    ctx.translate(19, -22);
    ctx.rotate(0.75);
    ctx.fillStyle = '#f43f5e';
    ctx.strokeStyle = '#881337';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-11, -7, 22, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-11, -7, 4, 14);
    ctx.fillRect(7, -7, 4, 14);
    ctx.restore();
    // Paw gripping handle
    ctx.fillStyle = p.fur;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawBear(
  ctx: CanvasRenderingContext2D,
  p: {
    variant: MascotVariant;
    wingAngle: number;
    runPhase: number;
    earWiggle: number;
    bellyScale: number;
    faceRedness: number;
    swingAngle: number;
    isAirborne: boolean;
    mood: MascotMood;
    isBlinking: boolean;
    timeMs: number;
  }
) {
  const outline = '#5c3424';
  const fur = '#c08253';
  const furLight = '#f6dfc8';
  const bScale = Math.max(1, Math.min(2.3, p.bellyScale));

  // Back wing ONLY in Flappy!
  if (p.variant === 'flappy') {
    ctx.save();
    ctx.translate(-8 * bScale * 0.85, -2);
    ctx.rotate(-0.35 + p.wingAngle * 0.85);
    ctx.fillStyle = '#f9a8d4';
    ctx.strokeStyle = '#db2777';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(-14, -4, 14, 7.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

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

  // Belly patch
  ctx.fillStyle = p.faceRedness > 0.65 ? '#fecaca' : furLight;
  ctx.beginPath();
  ctx.ellipse(5 * bScale * 0.85, 8 + (bScale - 1) * 4, 10 * bScale, 9.5 * (1 + (bScale - 1) * 0.8), 0, 0, Math.PI * 2);
  ctx.fill();

  drawNeckAndBib(ctx, p.variant, bScale);

  // Back ear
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

  // Front ear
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

  // Head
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
    ctx.arc(14, -7.5, 5.2, 0, Math.PI * 2);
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

  // Rosy cheek
  ctx.fillStyle = `rgba(244, 63, 94, ${0.45 + p.faceRedness * 0.45})`;
  ctx.beginPath();
  ctx.ellipse(7, -8.5, 4.5 * headPuff, 3 * headPuff, 0, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 8, -16, outline, p.mood, p.isBlinking);

  drawVariantArmAndProp(ctx, {
    mascot: 'bear',
    variant: p.variant,
    fur,
    outline,
    wingAngle: p.wingAngle,
    runPhase: p.runPhase,
    bellyScale: bScale,
    swingAngle: p.swingAngle,
    mood: p.mood,
    timeMs: p.timeMs
  });
}

function drawDuck(
  ctx: CanvasRenderingContext2D,
  p: {
    variant: MascotVariant;
    wingAngle: number;
    runPhase: number;
    earWiggle: number;
    bellyScale: number;
    faceRedness: number;
    swingAngle: number;
    isAirborne: boolean;
    mood: MascotMood;
    isBlinking: boolean;
    timeMs: number;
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

  // Back wing ONLY in Flappy!
  if (p.variant === 'flappy') {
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
  }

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

  drawNeckAndBib(ctx, p.variant, bScale);

  const headPuff = 1 + (bScale - 1) * 0.16;
  ctx.fillStyle = bodyYellow;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(3, -12, 17 * headPuff, 15.5 * headPuff, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute bouncing head feather tuft (hide under hats in fishing/slap)
  if (p.variant !== 'fishing' && p.variant !== 'slap') {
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
  }

  // Orange beak (opens wide when eating!)
  ctx.fillStyle = beakOrange;
  ctx.strokeStyle = beakStroke;
  ctx.lineWidth = 2.4;
  const beakH = p.mood === 'eat' ? 7.5 : p.mood === 'happy' || p.mood === 'jump' ? 5.5 : 4.2;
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

  drawVariantArmAndProp(ctx, {
    mascot: 'duck',
    variant: p.variant,
    fur: wingYellow,
    outline,
    wingAngle: p.wingAngle,
    runPhase: p.runPhase,
    bellyScale: bScale,
    swingAngle: p.swingAngle,
    mood: p.mood,
    timeMs: p.timeMs
  });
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
