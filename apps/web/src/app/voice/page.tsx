'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Play,
  Pause,
  RotateCcw,
  Send,
  Heart,
  Sparkles,
  Disc3,
  Volume2,
  Loader2,
  Clock,
  Pin,
  Flame,
  Search,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Trophy
} from 'lucide-react';
import type { VoiceFilterType, VoiceTapeColor, VoiceTapeItem } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { AdminStageButton } from '@/components/AdminStageButton';
import { useApp } from '@/context/AppContext';
import { BRAND } from '@/lib/brand';
import { API_URL, apiFetch } from '@/lib/api';
import { playClick, playLike, playSendSuccess } from '@/lib/sfx';
import {
  MAX_VOICE_SEC,
  TAPE_COLOR_KEYS,
  TAPE_COLOR_MAP,
  VOICE_FILTERS,
  VOICE_TAGS,
  buildPageNumbers,
  formatVoiceTime,
  getFilterMeta,
  renderVoiceWithFilter
} from '@/lib/voiceAudio';

const VOICE_PER_PAGE = 12;

function resolveAudioUrl(url: string) {
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

export default function VoiceBoothPage() {
  const { guest, settings, socket } = useApp();
  const guestToken = guest?.sessionToken;

  // Recorder form state
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState<string>(VOICE_TAGS[0]);
  const [tapeColor, setTapeColor] = useState<VoiceTapeColor>('pink');
  const [voiceFilter, setVoiceFilter] = useState<VoiceFilterType>('normal');
  const [isMystery, setIsMystery] = useState(false);

  // Recording & preview state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [rawBlob, setRawBlob] = useState<Blob | null>(null);
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);
  const [processedDataUrl, setProcessedDataUrl] = useState<string | null>(null);
  const [processedDuration, setProcessedDuration] = useState(0);
  const [processingFilter, setProcessingFilter] = useState(false);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [micLevels, setMicLevels] = useState<number[]>(() => Array(24).fill(14));

  // Submission & feedback
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Shelf state
  const [tapes, setTapes] = useState<VoiceTapeItem[]>([]);
  const [tagFilter, setTagFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'latest' | 'popular'>('latest');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [page, setPage] = useState(1);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [likingIds, setLikingIds] = useState<Record<string, boolean>>({});

  // Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const meterCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const shelfAudioRef = useRef<HTMLAudioElement | null>(null);

  const loadTapes = useCallback(async () => {
    try {
      const list = await apiFetch<VoiceTapeItem[]>('/api/voice', { guestToken });
      setTapes(list);
    } catch {
      // ignore
    }
  }, [guestToken]);

  useEffect(() => {
    loadTapes();
  }, [loadTapes]);

  useEffect(() => {
    if (!socket) return;
    const onNew = (item: VoiceTapeItem) => {
      setTapes((prev) => [item, ...prev.filter((t) => t.id !== item.id)]);
    };
    const onUpdated = (list: VoiceTapeItem[]) => {
      setTapes((prev) => {
        const likedMap = new Map(prev.map((t) => [t.id, t.likedByMe]));
        return list.map((item) => ({
          ...item,
          likedByMe: likedMap.get(item.id) ?? item.likedByMe ?? false
        }));
      });
    };
    const onLiked = (payload: { id: string; likesCount: number }) => {
      setTapes((prev) =>
        prev.map((t) => (t.id === payload.id ? { ...t, likesCount: payload.likesCount } : t))
      );
    };
    socket.on('voice:new', onNew);
    socket.on('voice:updated', onUpdated);
    socket.on('voice:liked', onLiked);
    return () => {
      socket.off('voice:new', onNew);
      socket.off('voice:updated', onUpdated);
      socket.off('voice:liked', onLiked);
    };
  }, [socket]);

  // Re-render audio whenever rawBlob or voiceFilter changes
  useEffect(() => {
    if (!rawBlob) return;
    let cancelled = false;
    setProcessingFilter(true);
    setError('');
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPreviewPlaying(false);
    }

    renderVoiceWithFilter(rawBlob, voiceFilter)
      .then((res) => {
        if (cancelled) return;
        setProcessedUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(res.blob);
        });
        setProcessedDataUrl(res.dataUrl);
        setProcessedDuration(res.durationSec);
      })
      .catch(() => {
        if (!cancelled) {
          setError('ไม่สามารถประมวลผลเอฟเฟกต์เสียงได้ ลองอัดใหม่อีกครั้งนะ');
        }
      })
      .finally(() => {
        if (!cancelled) setProcessingFilter(false);
      });

    return () => {
      cancelled = true;
    };
  }, [rawBlob, voiceFilter]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      meterCtxRef.current?.close().catch(() => {});
      shelfAudioRef.current?.pause();
    };
  }, []);

  function stopMicMeter() {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (meterCtxRef.current) {
      meterCtxRef.current.close().catch(() => {});
      meterCtxRef.current = null;
    }
    setMicLevels(Array(24).fill(14));
  }

  async function startRecording() {
    setError('');
    setNotice('');
    if (!guest) {
      setError('กรุณาตั้งชื่อเล่นก่อนอัดเสียงนะ');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('เบราว์เซอร์นี้ไม่รองรับการอัดเสียง (ต้องเปิดผ่าน HTTPS หรือ localhost)');
      return;
    }

    try {
      if (shelfAudioRef.current) {
        shelfAudioRef.current.pause();
        setPlayingId(null);
      }
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        setPreviewPlaying(false);
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      meterCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      const dataArr = new Uint8Array(analyser.frequencyBinCount);

      const updateMeter = () => {
        analyser.getByteFrequencyData(dataArr);
        const bars: number[] = [];
        for (let i = 0; i < 24; i++) {
          const val = dataArr[i % dataArr.length] ?? 0;
          bars.push(Math.max(14, Math.min(100, Math.round((val / 255) * 100))));
        }
        setMicLevels(bars);
        rafRef.current = requestAnimationFrame(updateMeter);
      };
      updateMeter();

      const preferredMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(
        (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
      );
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stopMicMeter();
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 200) {
          setRawBlob(blob);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(150);
      setIsRecording(true);
      setRecordSec(0);
      playClick();

      const startedAt = Date.now();
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setRecordSec(elapsed);
        if (elapsed >= MAX_VOICE_SEC) {
          stopRecording();
        }
      }, 250);
    } catch {
      stopMicMeter();
      setError('ไม่สามารถเข้าถึงไมโครโฟนได้ กรุณากดอนุญาตไมค์ในเบราว์เซอร์');
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    playClick();
  }

  function resetRecording() {
    playClick();
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPreviewPlaying(false);
    }
    setRawBlob(null);
    setProcessedDataUrl(null);
    setProcessedDuration(0);
    setRecordSec(0);
    setProcessedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }

  function togglePreviewPlay() {
    const el = previewAudioRef.current;
    if (!el || !processedUrl) return;
    if (shelfAudioRef.current) {
      shelfAudioRef.current.pause();
      setPlayingId(null);
    }
    if (previewPlaying) {
      el.pause();
      setPreviewPlaying(false);
    } else {
      el.currentTime = 0;
      el.play().then(() => setPreviewPlaying(true)).catch(() => {});
    }
  }

  async function handleSubmit() {
    if (!guestToken || !processedDataUrl) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const created = await apiFetch<VoiceTapeItem>('/api/voice', {
        method: 'POST',
        guestToken,
        body: JSON.stringify({
          dataUrl: processedDataUrl,
          title:
            title.trim() ||
            (isMystery ? 'เทปปริศนาชวนทาย 🎭' : `เทปจาก ${guest?.displayName ?? 'ชาวแชท'}`),
          tag,
          tapeColor,
          voiceFilter,
          isMystery,
          durationSec: processedDuration || Math.max(1, recordSec)
        })
      });
      playSendSuccess();
      resetRecording();
      setTitle('');
      if (created.status === 'PENDING') {
        setNotice('ส่งม้วนเทปเรียบร้อย! รอแอดมินตรวจสอบก่อนขึ้นชั้นวางนะ 📼✨');
      } else {
        setNotice('เสียบม้วนเทปขึ้นชั้นวางเรียบร้อยแล้ว! 📼💖');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  function toggleShelfPlay(item: VoiceTapeItem) {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPreviewPlaying(false);
    }
    if (playingId === item.id) {
      shelfAudioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    if (shelfAudioRef.current) {
      shelfAudioRef.current.pause();
    }
    const audio = new Audio(resolveAudioUrl(item.audioUrl));
    shelfAudioRef.current = audio;
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => setPlayingId(null);
    audio
      .play()
      .then(() => setPlayingId(item.id))
      .catch(() => setPlayingId(null));
  }

  async function handleLike(id: string) {
    if (!guestToken || likingIds[id]) return;
    playLike();
    setLikingIds((prev) => ({ ...prev, [id]: true }));
    try {
      const updated = await apiFetch<VoiceTapeItem>(`/api/voice/${id}/like`, {
        method: 'POST',
        guestToken
      });
      setTapes((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, likesCount: updated.likesCount, likedByMe: updated.likedByMe }
            : t
        )
      );
    } catch {
      // ignore
    } finally {
      setLikingIds((prev) => ({ ...prev, [id]: false }));
    }
  }

  // Top 3 most-liked tapes (only tapes with > 0 likes)
  const topTapes = useMemo(() => {
    return [...tapes]
      .filter((t) => (t.likesCount ?? 0) > 0)
      .sort((a, b) => {
        const diff = (b.likesCount ?? 0) - (a.likesCount ?? 0);
        if (diff !== 0) return diff;
        return a.createdAt.localeCompare(b.createdAt);
      })
      .slice(0, 3);
  }, [tapes]);

  const topRankMap = useMemo(() => {
    const map = new Map<string, 1 | 2 | 3>();
    topTapes.forEach((t, idx) => map.set(t.id, (idx + 1) as 1 | 2 | 3));
    return map;
  }, [topTapes]);

  const filteredAndSortedTapes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tapes.filter((t) => {
      if (tagFilter !== 'ALL' && t.tag !== tagFilter) return false;
      if (onlyMine && guest && t.guestId !== guest.id) return false;
      if (q) {
        const authorForSearch = t.isMystery ? 'เทปปริศนา' : t.authorName;
        if (
          !t.title.toLowerCase().includes(q) &&
          !authorForSearch.toLowerCase().includes(q) &&
          !t.tag.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'popular') {
        const diff = (b.likesCount ?? 0) - (a.likesCount ?? 0);
        if (diff !== 0) return diff;
      }
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [tapes, tagFilter, onlyMine, guest, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedTapes.length / VOICE_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const visibleTapes = filteredAndSortedTapes.slice(
    (safePage - 1) * VOICE_PER_PAGE,
    safePage * VOICE_PER_PAGE
  );
  const pageNums = useMemo(() => buildPageNumbers(safePage, totalPages), [safePage, totalPages]);

  const activeColor = TAPE_COLOR_MAP[tapeColor];

  function displayAuthor(item: VoiceTapeItem) {
    if (!item.isMystery) return item.authorName;
    if (guest && item.guestId === guest.id) return '🎭 เทปปริศนา (ของคุณ)';
    return '🎭 เทปปริศนา';
  }

  if (settings.voiceEnabled === false) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <main className="mx-auto max-w-2xl px-4 py-16 text-center">
          <div className="glass-card rounded-3xl p-8">
            <p className="text-4xl">📼</p>
            <h1 className="mt-3 text-xl font-bold text-pink-700">ตู้เทปฝากเสียงปิดชั่วคราว</h1>
            <p className="mt-1 text-sm text-meekor-ink/70">รอแอดมินเปิดกิจกรรมสักครู่นะ</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6">
        <AdminStageButton href="/stage/voice" label="เปิด OBS Stage: ตู้เทปฝากเสียง" />

        {/* Header */}
        <section className="glass-card neon-border relative overflow-hidden rounded-3xl p-5 sm:p-6">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-pink-200/60 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3 py-0.5 text-xs font-bold text-pink-600">
                <Disc3 className="h-3.5 w-3.5 animate-spin" style={{ animationDuration: '5s' }} />
                <span>Voice Tape Booth • 10 ฟิลเตอร์ • 10 สีเทป</span>
              </div>
              <h1 className="mt-2 text-2xl font-extrabold text-pink-700 sm:text-3xl">
                📼 ตู้เทปคาสเซ็ตต์ฝากเสียง
              </h1>
              <p className="mt-1 text-sm text-meekor-ink/75">
                อัดข้อความเสียง ร้องเพลง หรือฝากคำอวยพร (สูงสุด {MAX_VOICE_SEC} วิ) เลือกสีเทป ใส่เอฟเฟกต์เปลี่ยนเสียง โหวตให้คะแนนเทปที่ชอบได้เลย!
              </p>
            </div>
            <div className="flex items-center gap-2 self-start rounded-2xl border border-pink-200 bg-white/80 px-4 py-2 text-xs font-bold text-pink-700 sm:self-center">
              <Volume2 className="h-4 w-4 text-pink-500" />
              <span>ทั้งหมด {tapes.length} ม้วน</span>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left: Cassette Recorder Studio */}
          <section className="lg:col-span-5 glass-card rounded-3xl p-5 space-y-4">
            {/* Live Cassette Visual */}
            <div
              className={`rounded-2xl bg-gradient-to-br ${activeColor.gradient} p-3.5 text-white shadow-md transition-all`}
            >
              <div className="rounded-xl bg-white/95 p-3.5 text-meekor-ink space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-pink-600">
                  <span>{isMystery ? '🎭 MYSTERY TAPE' : 'SIDE A • MEEKOR TAPE'}</span>
                  <span className={`rounded-full px-2 py-0.5 ${activeColor.badge}`}>#{tag}</span>
                </div>
                <div className="truncate border-b border-dashed border-pink-200 pb-1.5 text-sm font-extrabold">
                  {title.trim() ||
                    (isMystery ? 'เทปปริศนาชวนทาย 🎭' : `เทปจาก ${guest?.displayName ?? 'ชาวแชท'}`)}
                </div>
                <div className="flex items-center justify-center gap-6 rounded-xl bg-slate-900 py-2.5 px-4">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-white/80 ${
                      isRecording || previewPlaying ? 'animate-spin' : ''
                    }`}
                    style={{ animationDuration: '2s' }}
                  >
                    <div className="h-2.5 w-2.5 rounded-full bg-pink-300" />
                  </div>
                  <div className="flex h-6 min-w-[86px] items-center justify-center rounded-md bg-slate-800 px-2 font-mono text-[11px] font-bold text-pink-200">
                    {isRecording
                      ? `● REC ${formatVoiceTime(recordSec)}`
                      : processingFilter
                        ? 'FILTER...'
                        : processedUrl
                          ? `READY ${formatVoiceTime(processedDuration)}`
                          : 'STANDBY'}
                  </div>
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-white/80 ${
                      isRecording || previewPlaying ? 'animate-spin' : ''
                    }`}
                    style={{ animationDuration: '2s' }}
                  >
                    <div className="h-2.5 w-2.5 rounded-full bg-pink-300" />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-meekor-ink/60">
                  <span>
                    โดย {isMystery ? '🎭 เทปปริศนา (ซ่อนชื่อ)' : (guest?.displayName ?? 'ยังไม่ได้ตั้งชื่อ')}
                  </span>
                  <span>
                    {getFilterMeta(voiceFilter).emoji} {getFilterMeta(voiceFilter).shortLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* 10 Tape Colors */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-pink-800">สีตลับเทป (10 แบบ)</span>
                <span className="text-[11px] font-semibold text-pink-600">{activeColor.name}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {TAPE_COLOR_KEYS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      playClick();
                      setTapeColor(c);
                    }}
                    title={TAPE_COLOR_MAP[c].name}
                    className={`h-7 w-7 rounded-full ${TAPE_COLOR_MAP[c].dot} transition ${
                      tapeColor === c
                        ? 'scale-110 ring-2 ring-pink-600 ring-offset-2'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Tape Title */}
            <div>
              <label className="mb-1 block text-xs font-bold text-pink-800">
                ชื่อม้วนเทป / ข้อความสั้นๆ บนปก
              </label>
              <input
                type="text"
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`เช่น สุขสันต์ส่งท้ายปีนะ${BRAND.hostName}!`}
                className="w-full rounded-xl border border-pink-200 bg-white px-3.5 py-2 text-sm text-meekor-ink placeholder:text-meekor-ink/40 focus:border-pink-400 focus:outline-none"
              />
            </div>

            {/* Mystery Tape Toggle */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-purple-200 bg-purple-50/70 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-purple-800">
                  <EyeOff className="h-3.5 w-3.5 text-purple-600" />
                  โหมดเทปปริศนา (ซ่อนชื่อคนส่ง)
                </p>
                <p className="text-[11px] text-purple-700/75">
                  ซ่อนชื่อไว้ให้สตรีมเมอร์กดเฉลยบน Stage ทีหลัง!
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isMystery}
                onClick={() => {
                  playClick();
                  setIsMystery((v) => !v);
                }}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  isMystery ? 'bg-purple-600' : 'bg-pink-200'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    isMystery ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {/* 10 Mood Tags */}
            <div>
              <span className="mb-1.5 block text-xs font-bold text-pink-800">แท็กอารมณ์ (10 แท็ก)</span>
              <div className="flex flex-wrap gap-1.5">
                {VOICE_TAGS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      playClick();
                      setTag(t);
                    }}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                      tag === t
                        ? 'bg-pink-600 text-white shadow-sm'
                        : 'border border-pink-200 bg-pink-50 text-pink-700 hover:bg-pink-100'
                    }`}
                  >
                    #{t}
                  </button>
                ))}
              </div>
            </div>

            {/* 10 Voice Filters */}
            <div>
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-pink-800">
                <Sparkles className="h-3.5 w-3.5 text-purple-500" />
                เอฟเฟกต์เปลี่ยนเสียง 10 แบบ (สลับลองฟังหลังอัดได้!)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {VOICE_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    disabled={isRecording}
                    onClick={() => {
                      playClick();
                      setVoiceFilter(f.id);
                    }}
                    className={`rounded-xl border px-2.5 py-1.5 text-left text-xs transition ${
                      voiceFilter === f.id
                        ? 'border-purple-400 bg-purple-600 text-white shadow-sm'
                        : 'border-pink-200 bg-white text-meekor-ink hover:bg-pink-50'
                    } disabled:opacity-50`}
                  >
                    <div className="font-bold truncate">
                      {f.emoji} {f.shortLabel}
                    </div>
                    <div
                      className={`text-[10px] truncate ${
                        voiceFilter === f.id ? 'text-purple-100' : 'text-meekor-ink/55'
                      }`}
                    >
                      {f.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Live Waveform + Record / Preview Controls */}
            <div className="rounded-2xl border border-pink-200 bg-pink-50/70 p-4 space-y-3">
              <div className="flex h-12 items-center justify-center gap-1 rounded-xl bg-white/90 px-3 border border-pink-100">
                {micLevels.map((lvl, idx) => (
                  <div
                    key={idx}
                    className={`w-1.5 rounded-full transition-all duration-75 ${
                      isRecording
                        ? 'bg-gradient-to-t from-pink-500 to-purple-400'
                        : previewPlaying
                          ? 'bg-gradient-to-t from-purple-500 to-pink-400 animate-pulse'
                          : 'bg-pink-300/60'
                    }`}
                    style={{
                      height: `${isRecording ? lvl : previewPlaying ? 35 + ((idx * 23) % 55) : 18}%`
                    }}
                  />
                ))}
              </div>

              {processedUrl && (
                <audio
                  ref={previewAudioRef}
                  src={processedUrl}
                  onEnded={() => setPreviewPlaying(false)}
                  className="hidden"
                />
              )}

              {!processedUrl ? (
                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    disabled={processingFilter}
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-extrabold text-white shadow-md transition ${
                      isRecording
                        ? 'bg-rose-600 hover:bg-rose-700 animate-pulse'
                        : 'bg-gradient-to-r from-pink-500 to-purple-500 hover:brightness-105'
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <Square className="h-4 w-4 fill-white" />
                        <span>หยุดอัด ({formatVoiceTime(recordSec)} / 0:{MAX_VOICE_SEC})</span>
                      </>
                    ) : processingFilter ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>กำลังแต่งเสียง...</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4" />
                        <span>กดเริ่มอัดเสียง</span>
                      </>
                    )}
                  </button>
                  <p className="text-[11px] text-meekor-ink/60">
                    {isRecording
                      ? 'กำลังอัดเสียง... พูดได้เลย แล้วกดหยุดเมื่อเสร็จ'
                      : 'กดปุ่มแล้วอนุญาตไมโครโฟนเพื่อเริ่มอัดเสียง (สูงสุด 30 วิ)'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={processingFilter}
                      onClick={togglePreviewPlay}
                      className="inline-flex items-center gap-1.5 rounded-full bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-purple-700 disabled:opacity-50"
                    >
                      {processingFilter ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : previewPlaying ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {processingFilter
                          ? 'กำลังใส่ฟิลเตอร์...'
                          : previewPlaying
                            ? 'หยุดฟังตัวอย่าง'
                            : `ฟังตัวอย่าง (${formatVoiceTime(processedDuration)})`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={resetRecording}
                      className="inline-flex items-center gap-1 rounded-full border border-pink-300 bg-white px-3.5 py-2 text-xs font-bold text-pink-700 hover:bg-pink-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      อัดใหม่
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={submitting || processingFilter || !processedDataUrl}
                    onClick={handleSubmit}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-purple-500 py-3 text-sm font-extrabold text-white shadow-md transition hover:brightness-105 disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>กำลังส่งม้วนเทป...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>ส่งเข้าตู้เทป 📼</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}
            {notice && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
                {notice}
              </div>
            )}
          </section>

          {/* Right: Top 3 Popular + Cassette Shelf with Pagination */}
          <section className="lg:col-span-7 space-y-4">
            {/* Top 3 Popular Tapes Showcase */}
            {topTapes.length > 0 && (
              <div className="glass-card rounded-3xl border border-amber-300/70 bg-gradient-to-br from-amber-50/90 via-pink-50/80 to-purple-50/80 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-amber-500" />
                    <h2 className="text-sm font-extrabold text-amber-900">
                      🔥 เทปยอดฮิต Top {topTapes.length} (คะแนนโหวตสูงสุด)
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold text-amber-800/75">
                    กด ❤️ เพื่อให้คะแนน
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {topTapes.map((item, idx) => {
                    const rank = (idx + 1) as 1 | 2 | 3;
                    const col = TAPE_COLOR_MAP[item.tapeColor] ?? TAPE_COLOR_MAP.pink;
                    const isPlaying = playingId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-amber-200/80 bg-white/90 p-3 shadow-sm space-y-2"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-black text-white ${
                              rank === 1
                                ? 'bg-gradient-to-r from-amber-400 to-yellow-500'
                                : rank === 2
                                  ? 'bg-gradient-to-r from-slate-400 to-slate-500'
                                  : 'bg-gradient-to-r from-orange-400 to-amber-600'
                            }`}
                          >
                            {rank === 1 ? '👑 #1' : rank === 2 ? '🥈 #2' : '🥉 #3'}
                          </span>
                          <span className="font-mono text-[10px] font-bold text-pink-600">
                            {formatVoiceTime(item.durationSec)}
                          </span>
                        </div>
                        <p className="truncate text-xs font-extrabold text-meekor-ink">
                          {item.title}
                        </p>
                        <p className="truncate text-[11px] text-meekor-ink/60">
                          {displayAuthor(item)}
                        </p>
                        <div className="flex items-center justify-between gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => toggleShelfPlay(item)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-white ${
                              isPlaying ? 'bg-rose-500' : `bg-gradient-to-r ${col.gradient}`
                            }`}
                          >
                            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                            <span>{isPlaying ? 'หยุด' : 'ฟัง'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={!guest}
                            onClick={() => handleLike(item.id)}
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-bold transition active:scale-95 ${
                              item.likedByMe
                                ? 'border-rose-300 bg-rose-50 text-rose-600'
                                : 'border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
                            }`}
                          >
                            <Heart
                              className={`h-3 w-3 ${item.likedByMe ? 'fill-rose-500 text-rose-500' : ''}`}
                            />
                            <span>{(item.likesCount ?? 0).toLocaleString()}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Search, Sort & Tag Filters */}
            <div className="glass-card rounded-3xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pink-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="ค้นหาชื่อเทป ชื่อคนส่ง หรือแท็ก..."
                    className="w-full rounded-xl border border-pink-200 bg-white py-2 pl-9 pr-3 text-xs text-meekor-ink focus:border-pink-400 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setSortBy('latest');
                      setPage(1);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      sortBy === 'latest'
                        ? 'bg-pink-600 text-white shadow-sm'
                        : 'border border-pink-200 bg-white text-pink-700 hover:bg-pink-50'
                    }`}
                  >
                    ล่าสุด
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setSortBy('popular');
                      setPage(1);
                    }}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      sortBy === 'popular'
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-sm'
                        : 'border border-pink-200 bg-white text-pink-700 hover:bg-pink-50'
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5" />
                    ยอดฮิต
                  </button>
                  {guest && (
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setOnlyMine((v) => !v);
                        setPage(1);
                      }}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        onlyMine
                          ? 'bg-purple-600 text-white'
                          : 'border border-pink-200 bg-white text-pink-700 hover:bg-pink-50'
                      }`}
                    >
                      ของฉัน
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setTagFilter('ALL');
                    setPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    tagFilter === 'ALL'
                      ? 'bg-pink-600 text-white'
                      : 'border border-pink-200 bg-white text-pink-700 hover:bg-pink-50'
                  }`}
                >
                  ทั้งหมด ({tapes.length})
                </button>
                {VOICE_TAGS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTagFilter(t);
                      setPage(1);
                    }}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                      tagFilter === t
                        ? 'bg-pink-600 text-white'
                        : 'border border-pink-200 bg-white text-pink-700 hover:bg-pink-50'
                    }`}
                  >
                    #{t}
                  </button>
                ))}
              </div>
            </div>

            {/* Cassette Shelf Cards */}
            {visibleTapes.length === 0 ? (
              <div className="glass-card rounded-3xl p-10 text-center">
                <p className="text-4xl">📼</p>
                <p className="mt-2 text-sm font-bold text-pink-700">ไม่พบม้วนเทปที่ค้นหา</p>
                <p className="mt-1 text-xs text-meekor-ink/60">
                  ลองเปลี่ยนตัวกรอง หรืออัดเสียงม้วนแรกได้เลย!
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {visibleTapes.map((item) => {
                    const col = TAPE_COLOR_MAP[item.tapeColor] ?? TAPE_COLOR_MAP.pink;
                    const fMeta = getFilterMeta(item.voiceFilter);
                    const isPlaying = playingId === item.id;
                    const rank = topRankMap.get(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`glass-card overflow-hidden rounded-2xl border transition ${
                          isPlaying ? `${col.border} ring-2 ${col.ring}` : 'border-pink-200/70'
                        }`}
                      >
                        <div className={`h-2 w-full bg-gradient-to-r ${col.gradient}`} />
                        <div className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {rank && (
                                  <span
                                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-black text-white shadow-sm ${
                                      rank === 1
                                        ? 'bg-gradient-to-r from-amber-400 to-yellow-500'
                                        : rank === 2
                                          ? 'bg-gradient-to-r from-slate-400 to-slate-500'
                                          : 'bg-gradient-to-r from-orange-400 to-amber-600'
                                    }`}
                                  >
                                    {rank === 1 ? '👑 #1 ยอดฮิต' : rank === 2 ? '🥈 #2 ยอดฮิต' : '🥉 #3 ยอดฮิต'}
                                  </span>
                                )}
                                {item.isPinned && (
                                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                    <Pin className="h-2.5 w-2.5" /> ปักหมุด
                                  </span>
                                )}
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${col.badge}`}>
                                  #{item.tag}
                                </span>
                                <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                                  {fMeta.emoji} {fMeta.shortLabel}
                                </span>
                              </div>
                              <h3 className="mt-1.5 truncate text-sm font-extrabold text-meekor-ink">
                                {item.title}
                              </h3>
                              <p className="text-xs text-meekor-ink/60">{displayAuthor(item)}</p>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-pink-50 px-2 py-0.5 font-mono text-[11px] font-bold text-pink-700">
                              <Clock className="h-3 w-3" />
                              {formatVoiceTime(item.durationSec)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => toggleShelfPlay(item)}
                              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold text-white shadow-sm transition ${
                                isPlaying
                                  ? 'bg-rose-500 hover:bg-rose-600'
                                  : `bg-gradient-to-r ${col.gradient} hover:brightness-105`
                              }`}
                            >
                              {isPlaying ? (
                                <>
                                  <Pause className="h-3.5 w-3.5" />
                                  <span>กำลังเล่น...</span>
                                </>
                              ) : (
                                <>
                                  <Play className="h-3.5 w-3.5" />
                                  <span>เปิดฟังเทป</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={!guest}
                              onClick={() => handleLike(item.id)}
                              title="กดหัวใจให้คะแนนเทปนี้"
                              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                                item.likedByMe
                                  ? 'border-rose-300 bg-rose-50 text-rose-600'
                                  : 'border-pink-200 bg-white text-meekor-ink/70 hover:border-pink-300 hover:text-pink-600'
                              }`}
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${item.likedByMe ? 'fill-rose-500 text-rose-500' : ''}`}
                              />
                              <span>{(item.likesCount ?? 0).toLocaleString()}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination Bar */}
                {totalPages > 1 && (
                  <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
                    <span className="text-meekor-ink/65 font-medium">
                      หน้า <strong>{safePage}</strong> / {totalPages} (ทั้งหมด{' '}
                      {filteredAndSortedTapes.length} ม้วน)
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => {
                          playClick();
                          setPage(safePage - 1);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-pink-200 bg-white px-2.5 py-1.5 font-bold text-pink-700 hover:bg-pink-50 disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" /> ก่อนหน้า
                      </button>
                      {pageNums.map((p, idx) =>
                        p === '...' ? (
                          <span key={`dots-${idx}`} className="px-1.5 text-meekor-ink/40">
                            ...
                          </span>
                        ) : (
                          <button
                            key={p}
                            type="button"
                            onClick={() => {
                              playClick();
                              setPage(p);
                            }}
                            className={`h-8 min-w-[32px] rounded-xl px-2 font-bold transition ${
                              p === safePage
                                ? 'bg-pink-600 text-white shadow-sm'
                                : 'border border-pink-200 bg-white text-pink-700 hover:bg-pink-50'
                            }`}
                          >
                            {p}
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => {
                          playClick();
                          setPage(safePage + 1);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-pink-200 bg-white px-2.5 py-1.5 font-bold text-pink-700 hover:bg-pink-50 disabled:opacity-40"
                      >
                        ถัดไป <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
