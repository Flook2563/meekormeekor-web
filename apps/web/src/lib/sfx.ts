let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
  delaySec = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playTick(urgent = false) {
  playTone(urgent ? 980 : 720, 0.09, 'triangle', 0.16);
}

export function playReveal() {
  playTone(523.25, 0.14, 'triangle', 0.16, 0);
  playTone(659.25, 0.14, 'triangle', 0.16, 0.1);
  playTone(783.99, 0.25, 'triangle', 0.18, 0.2);
}

export function playLeaderboard() {
  playTone(440, 0.12, 'sine', 0.14, 0);
  playTone(554.37, 0.12, 'sine', 0.14, 0.09);
  playTone(659.25, 0.22, 'sine', 0.16, 0.18);
}

export function playVictory() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, idx === notes.length - 1 ? 0.5 : 0.16, 'triangle', 0.18, idx * 0.12);
  });
}
