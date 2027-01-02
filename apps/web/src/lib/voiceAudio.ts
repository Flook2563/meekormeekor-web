'use client';

import type { VoiceFilterType, VoiceTapeColor } from '@meekor/shared';

export const MAX_VOICE_SEC = 30;

export const VOICE_TAGS = [
  'อวยพร',
  'ร้องเพลง',
  'ปั่นๆ',
  'ซึ้ง',
  'สารภาพ',
  'เล่าเรื่องผี',
  'มุกตลก',
  'พากย์เสียง',
  'กำลังใจ',
  'ASMR'
] as const;

export const VOICE_FILTERS: Array<{
  id: VoiceFilterType;
  label: string;
  shortLabel: string;
  emoji: string;
  desc: string;
}> = [
  { id: 'normal', label: 'เสียงปกติ', shortLabel: 'ปกติ', emoji: '🎙️', desc: 'เสียงจริงใสๆ' },
  { id: 'chipmunk', label: 'เสียงกระรอก', shortLabel: 'กระรอก', emoji: '🐿️', desc: 'แหลมสูงน่ารัก' },
  { id: 'boss', label: 'เสียงบอสลับ', shortLabel: 'บอสลับ', emoji: '👹', desc: 'ทุ้มต่ำน่าเกรงขาม' },
  { id: 'lofi', label: 'วิทยุ Lo-fi', shortLabel: 'วิทยุ Lo-fi', emoji: '📻', desc: 'วินเทจเหมือนวิทยุเก่า' },
  { id: 'echo', label: 'เสียงก้อง Echo', shortLabel: 'Echo', emoji: '🏔️', desc: 'ก้องกังวานในหุบเขา' },
  { id: 'robot', label: 'เสียงหุ่นยนต์', shortLabel: 'หุ่นยนต์', emoji: '🤖', desc: 'ไซบอร์กสั่นโลหะ' },
  { id: 'alien', label: 'เสียงเอเลี่ยน', shortLabel: 'เอเลี่ยน', emoji: '👽', desc: 'แกว่งล้ำจากนอกโลก' },
  { id: 'megaphone', label: 'เสียงโทรโข่ง', shortLabel: 'โทรโข่ง', emoji: '📣', desc: 'ประกาศเสียงตามสาย' },
  { id: 'reverb', label: 'คอนเสิร์ต/ห้องน้ำ', shortLabel: 'คอนเสิร์ต', emoji: '🎤', desc: 'ก้องนุ่มเหมาะร้องเพลง' },
  { id: 'ghost', label: 'เสียงผีหลอน', shortLabel: 'ผีหลอน', emoji: '👻', desc: 'ทุ้มสั่นชวนขนลุก' }
];

export const TAPE_COLOR_KEYS: VoiceTapeColor[] = [
  'pink',
  'purple',
  'mint',
  'peach',
  'sky',
  'midnight',
  'aurora',
  'lemon',
  'crimson',
  'gold'
];

export const TAPE_COLOR_MAP: Record<
  VoiceTapeColor,
  {
    name: string;
    gradient: string;
    dot: string;
    badge: string;
    border: string;
    ring: string;
  }
> = {
  pink: {
    name: 'ชมพู',
    gradient: 'from-pink-400 via-rose-400 to-fuchsia-400',
    dot: 'bg-pink-400',
    badge: 'bg-pink-100 text-pink-700',
    border: 'border-pink-300',
    ring: 'ring-pink-400'
  },
  purple: {
    name: 'ม่วง',
    gradient: 'from-purple-500 via-violet-400 to-indigo-400',
    dot: 'bg-purple-500',
    badge: 'bg-purple-100 text-purple-700',
    border: 'border-purple-300',
    ring: 'ring-purple-400'
  },
  mint: {
    name: 'มิ้นต์',
    gradient: 'from-emerald-400 via-teal-400 to-cyan-400',
    dot: 'bg-emerald-400',
    badge: 'bg-emerald-100 text-emerald-700',
    border: 'border-emerald-300',
    ring: 'ring-emerald-400'
  },
  peach: {
    name: 'พีช',
    gradient: 'from-amber-400 via-orange-400 to-rose-400',
    dot: 'bg-amber-400',
    badge: 'bg-amber-100 text-amber-800',
    border: 'border-amber-300',
    ring: 'ring-amber-400'
  },
  sky: {
    name: 'ฟ้า',
    gradient: 'from-sky-400 via-blue-400 to-indigo-400',
    dot: 'bg-sky-400',
    badge: 'bg-sky-100 text-sky-700',
    border: 'border-sky-300',
    ring: 'ring-sky-400'
  },
  midnight: {
    name: 'มิดไนท์นีออน',
    gradient: 'from-slate-800 via-purple-900 to-fuchsia-800',
    dot: 'bg-slate-800',
    badge: 'bg-slate-800 text-fuchsia-200',
    border: 'border-purple-500',
    ring: 'ring-purple-500'
  },
  aurora: {
    name: 'ออโรร่าโฮโล',
    gradient: 'from-pink-400 via-sky-400 to-emerald-400',
    dot: 'bg-gradient-to-tr from-pink-400 via-sky-400 to-emerald-400',
    badge: 'bg-cyan-100 text-cyan-800',
    border: 'border-cyan-300',
    ring: 'ring-cyan-400'
  },
  lemon: {
    name: 'เลมอนซันนี่',
    gradient: 'from-yellow-300 via-amber-300 to-orange-300',
    dot: 'bg-yellow-400',
    badge: 'bg-yellow-100 text-amber-800',
    border: 'border-yellow-400',
    ring: 'ring-yellow-400'
  },
  crimson: {
    name: 'สตรอว์เบอร์รี',
    gradient: 'from-rose-600 via-red-500 to-pink-500',
    dot: 'bg-rose-600',
    badge: 'bg-rose-100 text-rose-700',
    border: 'border-rose-400',
    ring: 'ring-rose-500'
  },
  gold: {
    name: 'ทองลิมิเต็ด',
    gradient: 'from-amber-400 via-yellow-500 to-amber-600',
    dot: 'bg-amber-500',
    badge: 'bg-amber-100 text-amber-900',
    border: 'border-amber-400',
    ring: 'ring-amber-500'
  }
};

export function getFilterMeta(id: VoiceFilterType) {
  return VOICE_FILTERS.find((f) => f.id === id) ?? VOICE_FILTERS[0];
}

export function formatVoiceTime(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function buildPageNumbers(current: number, total: number): Array<number | '...'> {
  const pages: Array<number | '...'> = [];
  for (let p = 1; p <= total; p++) {
    if (p === 1 || p === total || Math.abs(p - current) <= 1) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...');
    }
  }
  return pages;
}

function makeDistortionCurve(amount = 18): Float32Array<ArrayBuffer> {
  const samples = 2048;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function createReverbImpulse(
  ctx: OfflineAudioContext,
  durationSec: number,
  decay: number
): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * durationSec);
  const impulse = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = impulse.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const env = Math.pow(1 - i / len, decay);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  return impulse;
}

function encodeMonoWav(buffer: AudioBuffer): Blob {
  const sampleRate = buffer.sampleRate;
  const raw = buffer.getChannelData(0);
  const length = raw.length;

  let peak = 0;
  for (let i = 0; i < length; i++) {
    const abs = Math.abs(raw[i]);
    if (abs > peak) peak = abs;
  }
  const gain = peak > 0.01 ? Math.min(2.2, 0.9 / peak) : 1;

  const bytesPerSample = 2;
  const dataSize = length * bytesPerSample;
  const ab = new ArrayBuffer(44 + dataSize);
  const view = new DataView(ab);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const s = Math.max(-1, Math.min(1, raw[i] * gain));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([ab], { type: 'audio/wav' });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('ไม่สามารถแปลงไฟล์เสียงได้'));
    reader.readAsDataURL(blob);
  });
}

export async function renderVoiceWithFilter(
  rawBlob: Blob,
  filter: VoiceFilterType
): Promise<{ blob: Blob; dataUrl: string; durationSec: number }> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const decodeCtx = new AudioCtx();
  try {
    const arrBuf = await rawBlob.arrayBuffer();
    const decoded = await decodeCtx.decodeAudioData(arrBuf.slice(0));

    const targetRate = 22050;
    const playbackRate =
      filter === 'chipmunk'
        ? 1.45
        : filter === 'boss'
          ? 0.74
          : filter === 'alien'
            ? 1.16
            : filter === 'ghost'
              ? 0.86
              : 1.0;
    const tailSec =
      filter === 'echo'
        ? 0.8
        : filter === 'reverb'
          ? 1.4
          : filter === 'ghost'
            ? 1.6
            : filter === 'alien'
              ? 0.5
              : 0.08;

    const outDuration = Math.min(35, Math.max(0.5, decoded.duration / playbackRate + tailSec));
    const frameCount = Math.ceil(outDuration * targetRate);

    const offline = new OfflineAudioContext(1, frameCount, targetRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.playbackRate.value = playbackRate;

    if (filter === 'chipmunk') {
      const shelf = offline.createBiquadFilter();
      shelf.type = 'highshelf';
      shelf.frequency.value = 2400;
      shelf.gain.value = 3.5;
      source.connect(shelf);
      shelf.connect(offline.destination);
    } else if (filter === 'boss') {
      const low = offline.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 240;
      low.gain.value = 6.5;
      source.connect(low);
      low.connect(offline.destination);
    } else if (filter === 'lofi') {
      const hp = offline.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 420;
      const lp = offline.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2500;
      const shaper = offline.createWaveShaper();
      shaper.curve = makeDistortionCurve(18);
      shaper.oversample = '2x';
      const gain = offline.createGain();
      gain.gain.value = 1.15;

      source.connect(hp);
      hp.connect(lp);
      lp.connect(shaper);
      shaper.connect(gain);
      gain.connect(offline.destination);
    } else if (filter === 'echo') {
      const dry = offline.createGain();
      dry.gain.value = 0.85;
      const delay = offline.createDelay(1.0);
      delay.delayTime.value = 0.22;
      const feedback = offline.createGain();
      feedback.gain.value = 0.44;
      const wet = offline.createGain();
      wet.gain.value = 0.55;

      source.connect(dry);
      dry.connect(offline.destination);
      source.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(wet);
      wet.connect(offline.destination);
    } else if (filter === 'robot') {
      // Ring modulation at 52Hz for classic cyborg/robot voice
      const ringGain = offline.createGain();
      ringGain.gain.value = 0.35;
      const osc = offline.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 52;
      const oscDepth = offline.createGain();
      oscDepth.gain.value = 0.65;
      osc.connect(oscDepth);
      oscDepth.connect(ringGain.gain);
      osc.start(0);

      const bp = offline.createBiquadFilter();
      bp.type = 'peaking';
      bp.frequency.value = 1200;
      bp.gain.value = 5;

      source.connect(ringGain);
      ringGain.connect(bp);
      bp.connect(offline.destination);
    } else if (filter === 'alien') {
      // Modulated delay wobble + subtle sci-fi echo
      const delay = offline.createDelay(0.5);
      delay.delayTime.value = 0.024;
      const lfo = offline.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 6.5;
      const lfoGain = offline.createGain();
      lfoGain.gain.value = 0.008;
      lfo.connect(lfoGain);
      lfoGain.connect(delay.delayTime);
      lfo.start(0);

      const fb = offline.createGain();
      fb.gain.value = 0.32;
      delay.connect(fb);
      fb.connect(delay);

      const hp = offline.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 260;

      source.connect(delay);
      delay.connect(hp);
      hp.connect(offline.destination);
    } else if (filter === 'megaphone') {
      const hp = offline.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 760;
      const lp = offline.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2700;
      const peak = offline.createBiquadFilter();
      peak.type = 'peaking';
      peak.frequency.value = 1600;
      peak.Q.value = 1.8;
      peak.gain.value = 8;
      const shaper = offline.createWaveShaper();
      shaper.curve = makeDistortionCurve(48);
      shaper.oversample = '2x';

      source.connect(hp);
      hp.connect(lp);
      lp.connect(peak);
      peak.connect(shaper);
      shaper.connect(offline.destination);
    } else if (filter === 'reverb') {
      const convolver = offline.createConvolver();
      convolver.buffer = createReverbImpulse(offline, 1.5, 2.4);
      const dry = offline.createGain();
      dry.gain.value = 0.72;
      const wet = offline.createGain();
      wet.gain.value = 0.58;

      source.connect(dry);
      dry.connect(offline.destination);
      source.connect(convolver);
      convolver.connect(wet);
      wet.connect(offline.destination);
    } else if (filter === 'ghost') {
      // Eerie tremolo + dark reverb tail
      const tremolo = offline.createGain();
      tremolo.gain.value = 0.72;
      const lfo = offline.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 4.5;
      const lfoGain = offline.createGain();
      lfoGain.gain.value = 0.28;
      lfo.connect(lfoGain);
      lfoGain.connect(tremolo.gain);
      lfo.start(0);

      const lp = offline.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2100;

      const convolver = offline.createConvolver();
      convolver.buffer = createReverbImpulse(offline, 1.9, 1.8);
      const dry = offline.createGain();
      dry.gain.value = 0.55;
      const wet = offline.createGain();
      wet.gain.value = 0.75;

      source.connect(tremolo);
      tremolo.connect(lp);
      lp.connect(dry);
      dry.connect(offline.destination);
      lp.connect(convolver);
      convolver.connect(wet);
      wet.connect(offline.destination);
    } else {
      source.connect(offline.destination);
    }

    source.start(0);
    const rendered = await offline.startRendering();
    const wavBlob = encodeMonoWav(rendered);
    const dataUrl = await blobToDataUrl(wavBlob);
    return {
      blob: wavBlob,
      dataUrl,
      durationSec: Math.max(1, Math.min(MAX_VOICE_SEC, Math.round(decoded.duration / playbackRate)))
    };
  } finally {
    await decodeCtx.close().catch(() => {});
  }
}
