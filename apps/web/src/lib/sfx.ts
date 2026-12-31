let audioCtx: AudioContext | null = null;
const SFX_MUTE_KEY = 'meekor_sfx_muted';

let cachedMuted: boolean | null = null;
let lastTypeAt = 0;
let lastDrawAt = 0;

export function isSfxMuted(): boolean {
  if (typeof window === 'undefined') return false;
  if (cachedMuted === null) {
    try {
      cachedMuted = localStorage.getItem(SFX_MUTE_KEY) === '1';
    } catch {
      cachedMuted = false;
    }
  }
  return cachedMuted;
}

export function setSfxMuted(muted: boolean): void {
  cachedMuted = muted;
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SFX_MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || isSfxMuted()) return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  volume = 0.14,
  delaySec = 0,
  endFreq?: number
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + durationSec);
  }

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/** Cute bubbly UI click */
export function playClick() {
  playTone(620, 0.06, 'sine', 0.09, 0, 820);
}

/** Soft kawaii mechanical keycap pop for typing in Message Wall / Q&A */
export function playTypePop() {
  const now = Date.now();
  if (now - lastTypeAt < 55) return;
  lastTypeAt = now;
  const pitch = 460 + Math.random() * 140;
  playTone(pitch, 0.04, 'triangle', 0.06, 0, pitch * 1.18);
}

/** Gentle pastel brush bloop while drawing on Doodle Canvas */
export function playDrawDot(brushSize = 5) {
  const now = Date.now();
  if (now - lastDrawAt < 95) return;
  lastDrawAt = now;
  const base = brushSize >= 10 ? 340 : brushSize >= 6 ? 480 : 620;
  playTone(base + Math.random() * 80, 0.055, 'sine', 0.05, 0, base + 120);
}

/** Sweet rising pop for Likes / Votes / Reactions */
export function playLike() {
  playTone(587.33, 0.08, 'sine', 0.11, 0, 740);
  playTone(880, 0.12, 'sine', 0.12, 0.06, 1046.5);
}

/** Sparkly send success chime */
export function playSendSuccess() {
  playTone(523.25, 0.1, 'triangle', 0.12, 0);
  playTone(659.25, 0.1, 'triangle', 0.12, 0.07);
  playTone(783.99, 0.12, 'triangle', 0.13, 0.14);
  playTone(1046.5, 0.22, 'sine', 0.14, 0.21);
}

/** Capsule / Envelope rattle shake sound for Gacha & Souvenir Card */
export function playShake() {
  playTone(320 + Math.random() * 160, 0.06, 'triangle', 0.1, 0, 520);
  playTone(460 + Math.random() * 140, 0.05, 'sine', 0.08, 0.07, 680);
}

/** Countdown tick for Quiz & Lucky Wheel */
export function playTick(urgent = false) {
  playTone(urgent ? 980 : 720, 0.09, 'triangle', 0.15);
}

/** Reveal chime */
export function playReveal() {
  playTone(523.25, 0.14, 'triangle', 0.15, 0);
  playTone(659.25, 0.14, 'triangle', 0.15, 0.1);
  playTone(783.99, 0.25, 'triangle', 0.17, 0.2);
}

/** Leaderboard chime */
export function playLeaderboard() {
  playTone(440, 0.12, 'sine', 0.14, 0);
  playTone(554.37, 0.12, 'sine', 0.14, 0.09);
  playTone(659.25, 0.22, 'sine', 0.16, 0.18);
}

/** Grand fanfare for SSR/Secret Gacha, Card Reveal, Quiz Podium, Wheel Winner */
export function playVictory() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, idx === notes.length - 1 ? 0.5 : 0.16, 'triangle', 0.17, idx * 0.12);
  });
}

/** Crisp bubbly live-chat message pop */
export function playChatPop() {
  playTone(540, 0.065, 'sine', 0.11, 0, 760);
  playTone(880, 0.08, 'triangle', 0.09, 0.055, 1020);
}

/** Soft descending UI back click */
export function playBackClick() {
  playTone(620, 0.075, 'sine', 0.09, 0, 420);
}

/** Magical twinkling calculation arpeggio while analyzing persona */
export function playAnalyzing() {
  const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, 0.11, 'sine', 0.1, idx * 0.11, n * 1.06);
  });
}

/** Cute camera shutter + sparkle when saving PNG card */
export function playShutter() {
  playTone(1200, 0.04, 'triangle', 0.12, 0, 480);
  playTone(987.77, 0.1, 'sine', 0.11, 0.06);
  playTone(1318.5, 0.18, 'sine', 0.12, 0.13);
}
