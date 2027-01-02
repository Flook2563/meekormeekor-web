'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Play,
  SkipForward,
  Eye,
  Trophy,
  Flag,
  RotateCcw,
  Plus,
  Trash2,
  Tv,
  Lock,
  Unlock,
  ArrowLeft,
  Pencil,
  ImagePlus,
  Clock,
  X,
  Shuffle,
  ArrowUp,
  ArrowDown,
  Download,
  Upload,
  FileSpreadsheet
} from 'lucide-react';
import * as XLSX from 'xlsx';
import type { LiveQuizStatePublic, Quiz, QuizQuestionType } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { API_URL, apiFetch } from '@/lib/api';

interface DraftQuestion {
  questionType: QuizQuestionType;
  questionText: string;
  imageUrl?: string | null;
  options: string[];
  correctIndex: number;
  timeLimitSec: number;
  basePoints: number;
}

function emptyQuestion(): DraftQuestion {
  return {
    questionType: 'MULTIPLE_CHOICE',
    questionText: '',
    imageUrl: null,
    options: ['', '', '', ''],
    correctIndex: 0,
    timeLimitSec: 20,
    basePoints: 500
  };
}

function resolveImg(url?: string | null) {
  if (!url) return '';
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

const CSV_HEADERS = [
  'quizTitle',
  'quizDescription',
  'questionText',
  'optionA',
  'optionB',
  'optionC',
  'optionD',
  'correctOption',
  'timeLimitSec',
  'basePoints',
  'imageUrl',
  'questionType'
] as const;

function parseCsvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }
  return rows;
}

function triggerXlsxDownload(filename: string, rows: Array<Array<string | number>>) {
  const aoa: Array<Array<string | number>> = [[...CSV_HEADERS], ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 28 },
    { wch: 32 },
    { wch: 42 },
    { wch: 22 },
    { wch: 22 },
    { wch: 22 },
    { wch: 22 },
    { wch: 14 },
    { wch: 13 },
    { wch: 12 },
    { wch: 28 }
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Quiz');
  XLSX.writeFile(wb, filename);
}

function parseCorrectIndex(raw: string): number {
  const v = raw.trim().toUpperCase();
  if (v === 'A' || v === '1' || v === '0') return 0;
  if (v === 'B' || v === '2') return 1;
  if (v === 'C' || v === '3') return 2;
  if (v === 'D' || v === '4') return 3;
  return 0;
}

export default function AdminQuizPage() {
  const { adminToken, socket } = useApp();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [liveState, setLiveState] = useState<LiveQuizStatePublic | null>(null);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Quiz Builder / Editor state
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);

  async function loadQuizzes() {
    if (!adminToken) return;
    const data = await apiFetch<Quiz[]>('/api/admin/quizzes', { adminToken });
    setQuizzes(data);
  }

  useEffect(() => {
    loadQuizzes().catch(() => {});
  }, [adminToken]);

  useEffect(() => {
    if (!socket) return;
    socket.emit('quiz:subscribe');
    const onState = (s: LiveQuizStatePublic) => {
      setLiveState(s);
      setPinEnabled(s.pinEnabled);
    };
    const onStats = (stats: { playerCount: number; answeredCount: number }) => {
      setLiveState((prev) =>
        prev ? { ...prev, playerCount: stats.playerCount, answeredCount: stats.answeredCount } : prev
      );
    };
    socket.on('quiz:state', onState);
    socket.on('quiz:stats', onStats);
    return () => {
      socket.off('quiz:state', onState);
      socket.off('quiz:stats', onStats);
    };
  }, [socket]);

  async function sendControl(
    action:
      | 'OPEN_LOBBY'
      | 'TOGGLE_PIN'
      | 'NEXT'
      | 'REVEAL'
      | 'EXTEND_TIME'
      | 'REROLL_OPEN_ANSWERS'
      | 'TOGGLE_JUDGE_GROUP'
      | 'LEADERBOARD'
      | 'FINISH'
      | 'RESET',
    extra: {
      quizId?: string;
      pinEnabled?: boolean;
      shuffleQuestions?: boolean;
      shuffleOptions?: boolean;
      extraSec?: number;
      groupKey?: string;
    } = {}
  ) {
    if (!adminToken) return;
    setStatusMsg('');
    try {
      const next = await apiFetch<LiveQuizStatePublic>('/api/admin/quiz/control', {
        method: 'POST',
        adminToken,
        body: JSON.stringify({ action, ...extra })
      });
      setLiveState(next);
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  }

  function openNewBuilder() {
    setEditingQuizId(null);
    setTitle('');
    setDescription('');
    setQuestions([emptyQuestion()]);
    setShowBuilder(true);
  }

  function openEditBuilder(quiz: Quiz) {
    setEditingQuizId(quiz.id);
    setTitle(quiz.title);
    setDescription(quiz.description);
    setQuestions(
      quiz.questions.map((q) => ({
        questionType: q.questionType ?? 'MULTIPLE_CHOICE',
        questionText: q.questionText,
        imageUrl: q.imageUrl ?? null,
        options:
          q.questionType === 'YES_NO'
            ? [q.options[0] ?? 'ใช่ (Yes)', q.options[1] ?? 'ไม่ใช่ (No)']
            : [
                q.options[0] ?? '',
                q.options[1] ?? '',
                q.options[2] ?? '',
                q.options[3] ?? ''
              ],
        correctIndex: q.correctIndex,
        timeLimitSec: q.timeLimitSec,
        basePoints: q.basePoints
      }))
    );
    setShowBuilder(true);
    window.scrollTo({ top: 320, behavior: 'smooth' });
  }

  async function handleQuestionImageUpload(qIdx: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !adminToken) return;
    if (file.size > 8 * 1024 * 1024) {
      setStatusMsg('ขนาดรูปต้องไม่เกิน 8 MB');
      return;
    }
    setUploadingIdx(qIdx);
    setStatusMsg('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch<{ ok: boolean; url: string }>('/api/admin/upload/image', {
        method: 'POST',
        adminToken,
        body: JSON.stringify({ dataUrl })
      });
      setQuestions((prev) =>
        prev.map((item, idx) => (idx === qIdx ? { ...item, imageUrl: res.url } : item))
      );
    } catch (err) {
      setStatusMsg((err as Error).message);
    } finally {
      setUploadingIdx(null);
      e.target.value = '';
    }
  }

  async function handleSaveQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setStatusMsg('');
    try {
      const normalizedQuestions = questions.map((q) => ({
        ...q,
        options:
          q.questionType === 'YES_NO'
            ? [
                (q.options[0] ?? '').trim() || 'ใช่ (Yes)',
                (q.options[1] ?? '').trim() || 'ไม่ใช่ (No)'
              ]
            : q.options
      }));
      if (editingQuizId) {
        await apiFetch(`/api/admin/quizzes/${editingQuizId}`, {
          method: 'PUT',
          adminToken,
          body: JSON.stringify({ title, description, questions: normalizedQuestions })
        });
      } else {
        await apiFetch('/api/admin/quizzes', {
          method: 'POST',
          adminToken,
          body: JSON.stringify({ title, description, questions: normalizedQuestions })
        });
      }
      setEditingQuizId(null);
      setTitle('');
      setDescription('');
      setQuestions([emptyQuestion()]);
      setShowBuilder(false);
      await loadQuizzes();
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  }

  async function handleDeleteQuiz(id: string) {
    if (!adminToken || !confirm('ยืนยันลบชุดคำถามนี้?')) return;
    await apiFetch(`/api/admin/quizzes/${id}`, { method: 'DELETE', adminToken });
    await loadQuizzes();
  }

  function handleExportQuizSheet(quiz: Quiz) {
    const letters = ['A', 'B', 'C', 'D'];
    const rows = quiz.questions.map((q) => [
      quiz.title,
      quiz.description || '',
      q.questionText,
      q.options[0] ?? '',
      q.options[1] ?? '',
      q.options[2] ?? '',
      q.options[3] ?? '',
      q.questionType === 'OPEN_TEXT' || q.questionType === 'OPEN_JUDGE'
        ? ''
        : (letters[q.correctIndex] ?? 'A'),
      q.timeLimitSec,
      q.basePoints,
      q.imageUrl ?? '',
      q.questionType ?? 'MULTIPLE_CHOICE'
    ]);
    const safeName = quiz.title.replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 40) || 'quiz';
    triggerXlsxDownload(`${safeName}.xlsx`, rows);
  }

  function handleDownloadTemplateSheet() {
    triggerXlsxDownload('meekor-quiz-template.xlsx', [
      [
        'MeekorMeekor Fan Quiz 2026',
        'ชุดคำถามตัวอย่าง (แก้ใน Excel หรือ Google Sheets แล้วนำเข้าได้เลย)',
        'สตรีมเมอร์ MeekorMeekor มีชื่อเล่นว่าอะไร?',
        'ไมเนอร์',
        'ลูกหมี',
        'เป็ด',
        'หมีขอ',
        'B',
        15,
        500,
        '',
        'MULTIPLE_CHOICE'
      ],
      [
        'MeekorMeekor Fan Quiz 2026',
        'ชุดคำถามตัวอย่าง (แก้ใน Excel หรือ Google Sheets แล้วนำเข้าได้เลย)',
        'ตั้งฉายาใหม่สุดฮาให้ลูกหมีในปี 2027 หน่อย!',
        '',
        '',
        '',
        '',
        '',
        20,
        300,
        '',
        'OPEN_TEXT'
      ]
    ]);
  }

  async function handleImportQuizSheet(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !adminToken) return;
    setStatusMsg('');
    try {
      let rows: string[][] = [];
      if (/\.csv$/i.test(file.name)) {
        const text = await file.text();
        rows = parseCsvRows(text);
      } else {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const firstSheet = wb.SheetNames[0];
        if (!firstSheet) {
          setStatusMsg('ไม่พบชีทในไฟล์ Excel');
          return;
        }
        const raw = XLSX.utils.sheet_to_json<Array<string | number>>(wb.Sheets[firstSheet], {
          header: 1,
          defval: ''
        });
        rows = raw
          .map((r) => r.map((cell) => String(cell ?? '')))
          .filter((r) => r.some((c) => c.trim() !== ''));
      }

      if (rows.length < 2) {
        setStatusMsg('ไฟล์ไม่มีข้อมูลคำถาม (ต้องมีแถวหัวตาราง + อย่างน้อย 1 ข้อ)');
        return;
      }

      const header = rows[0].map((h) => h.trim().toLowerCase());
      const col = (name: string, fallbackIdx: number) => {
        const idx = header.indexOf(name.toLowerCase());
        return idx >= 0 ? idx : fallbackIdx;
      };

      const iTitle = col('quizTitle', 0);
      const iDesc = col('quizDescription', 1);
      const iQ = col('questionText', 2);
      const iA = col('optionA', 3);
      const iB = col('optionB', 4);
      const iC = col('optionC', 5);
      const iD = col('optionD', 6);
      const iCorrect = col('correctOption', 7);
      const iTime = col('timeLimitSec', 8);
      const iPoints = col('basePoints', 9);
      const iImg = col('imageUrl', 10);
      const iType = col('questionType', 11);

      const dataRows = rows.slice(1);
      const importedTitle =
        dataRows[0]?.[iTitle]?.trim() ||
        file.name.replace(/\.(xlsx|xls|csv)$/i, '') ||
        'Imported Quiz';
      const importedDesc = dataRows[0]?.[iDesc]?.trim() || '';

      const importedQuestions: DraftQuestion[] = dataRows
        .map<DraftQuestion | null>((r) => {
          const questionText = (r[iQ] ?? '').trim();
          if (!questionText) return null;
          const rawType = (r[iType] ?? '').trim().toUpperCase();
          const questionType: QuizQuestionType =
            rawType === 'OPEN_JUDGE' || rawType === 'JUDGE'
              ? 'OPEN_JUDGE'
              : rawType === 'OPEN_TEXT' || rawType === 'OPEN'
                ? 'OPEN_TEXT'
                : 'MULTIPLE_CHOICE';
          const timeNum = Number(r[iTime]);
          const pointsNum = Number(r[iPoints]);
          const imageUrl = (r[iImg] ?? '').trim() || null;
          return {
            questionType,
            questionText,
            imageUrl,
            options:
              questionType === 'OPEN_TEXT' || questionType === 'OPEN_JUDGE'
                ? ['', '', '', '']
                : ([
                    (r[iA] ?? '').trim() || 'ตัวเลือก A',
                    (r[iB] ?? '').trim() || 'ตัวเลือก B',
                    (r[iC] ?? '').trim() || 'ตัวเลือก C',
                    (r[iD] ?? '').trim() || 'ตัวเลือก D'
                  ] as [string, string, string, string]),
            correctIndex: parseCorrectIndex(r[iCorrect] ?? 'A'),
            timeLimitSec:
              Number.isFinite(timeNum) && timeNum >= 5 && timeNum <= 120 ? timeNum : 20,
            basePoints:
              Number.isFinite(pointsNum) && pointsNum >= 100 && pointsNum <= 2000
                ? pointsNum
                : 500
          };
        })
        .filter((x): x is DraftQuestion => x !== null);

      if (importedQuestions.length === 0) {
        setStatusMsg('ไม่พบข้อคำถามที่ถูกต้องในไฟล์');
        return;
      }

      await apiFetch('/api/admin/quizzes', {
        method: 'POST',
        adminToken,
        body: JSON.stringify({
          title: importedTitle,
          description: importedDesc,
          questions: importedQuestions
        })
      });
      await loadQuizzes();
      setStatusMsg(
        `นำเข้าชุดคำถาม "${importedTitle}" สำเร็จ (${importedQuestions.length} ข้อ) ✅`
      );
    } catch (err) {
      setStatusMsg((err as Error).message || 'นำเข้าไฟล์ไม่สำเร็จ');
    } finally {
      e.target.value = '';
    }
  }

  if (!adminToken) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="mx-auto max-w-md px-4 pt-16 text-center">
          <p className="text-meekor-ink/80">กรุณาล็อกอิน Admin ก่อนใช้งานหน้านี้</p>
          <Link
            href="/admin"
            className="mt-4 inline-block rounded-xl bg-meekor-pink px-5 py-2.5 text-sm font-bold text-white"
          >
            ไปหน้า Admin Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 pt-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="rounded-xl border border-pink-200 bg-white p-2 text-pink-600 hover:bg-pink-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-pink-700">
                🎮 Quiz Manager & Live Controller
              </h1>
              <p className="text-xs text-meekor-ink/60">
                ควบคุมเกมสด + สร้าง/แก้ไขชุดคำถาม + อัปโหลดรูปประกอบคำถาม
              </p>
            </div>
          </div>

          <Link
            href="/stage/quiz"
            target="_blank"
            className="inline-flex items-center gap-2 rounded-xl border border-pink-300 bg-pink-50 px-4 py-2 text-xs font-bold text-pink-700 hover:bg-pink-100"
          >
            <Tv className="h-4 w-4" /> เปิดหน้า OBS Stage (แท็บใหม่)
          </Link>
        </div>

        {/* Live Remote Controller */}
        <section className="glass-card neon-border rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-bold text-purple-700">
                Phase: {liveState?.phase ?? 'IDLE'}
              </span>
              <h2 className="mt-2 text-xl font-bold text-meekor-ink">
                {liveState?.quizTitle || 'ยังไม่ได้เปิดห้อง Quiz'}
              </h2>
              <p className="text-xs text-meekor-ink/70">
                ผู้เล่นในห้อง: <strong>{(liveState?.playerCount ?? 0).toLocaleString()}</strong> • ตอบแล้ว:{' '}
                <strong>{(liveState?.answeredCount ?? 0).toLocaleString()}</strong>
                {liveState?.pinEnabled && liveState.roomPin && (
                  <>
                    {' '}
                    • PIN: <strong className="text-emerald-600">{liveState.roomPin}</strong>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShuffleQuestions((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  shuffleQuestions
                    ? 'border-pink-400 bg-pink-100 text-pink-700'
                    : 'border-pink-200 bg-white text-meekor-ink/70'
                }`}
              >
                <Shuffle className="h-3.5 w-3.5" />
                สลับข้อคำถาม: {shuffleQuestions ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={() => setShuffleOptions((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  shuffleOptions
                    ? 'border-purple-400 bg-purple-100 text-purple-700'
                    : 'border-pink-200 bg-white text-meekor-ink/70'
                }`}
              >
                <Shuffle className="h-3.5 w-3.5" />
                สลับตัวเลือก A-D: {shuffleOptions ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !pinEnabled;
                  setPinEnabled(next);
                  if (liveState && liveState.phase !== 'IDLE') {
                    sendControl('TOGGLE_PIN', { pinEnabled: next });
                  }
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  pinEnabled
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'border-pink-200 bg-white text-meekor-ink/70'
                }`}
              >
                {pinEnabled ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                Room PIN: {pinEnabled ? 'เปิดใช้งาน' : 'ปิด (1-Click Join)'}
              </button>
            </div>
          </div>

          {statusMsg && <p className="text-xs font-semibold text-rose-500">{statusMsg}</p>}

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => sendControl('NEXT')}
              disabled={!liveState || liveState.phase === 'IDLE' || liveState.phase === 'FINISHED'}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-4 py-2.5 text-sm font-bold text-white shadow-neon-pink disabled:opacity-40"
            >
              <SkipForward className="h-4 w-4" />
              {liveState?.phase === 'LOBBY' ? 'เริ่มข้อที่ 1' : 'ข้อถัดไป'}
            </button>
            <button
              type="button"
              onClick={() => sendControl('EXTEND_TIME', { extraSec: 10 })}
              disabled={liveState?.phase !== 'QUESTION'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-purple-300 bg-purple-50 px-4 py-2.5 text-sm font-bold text-purple-700 hover:bg-purple-100 disabled:opacity-40"
            >
              <Clock className="h-4 w-4" /> +10 วิ
            </button>
            <button
              type="button"
              onClick={() => sendControl('REVEAL')}
              disabled={liveState?.phase !== 'QUESTION'}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-700 disabled:opacity-40"
            >
              <Eye className="h-4 w-4" /> เฉลยทันที
            </button>
            {liveState?.phase === 'REVEAL' &&
              liveState.currentQuestion?.questionType === 'OPEN_TEXT' && (
                <button
                  type="button"
                  onClick={() => sendControl('REROLL_OPEN_ANSWERS')}
                  className="inline-flex items-center gap-2 rounded-xl border border-pink-300 bg-pink-100 px-4 py-2.5 text-sm font-bold text-pink-700 hover:bg-pink-200"
                >
                  <Shuffle className="h-4 w-4" /> สุ่มคำตอบชุดใหม่ (OBS)
                </button>
              )}
            <button
              type="button"
              onClick={() => sendControl('LEADERBOARD')}
              disabled={!liveState || liveState.phase === 'IDLE' || liveState.phase === 'LOBBY'}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-700 disabled:opacity-40"
            >
              <Trophy className="h-4 w-4" /> โชว์ Leaderboard
            </button>
            <button
              type="button"
              onClick={() => sendControl('FINISH')}
              disabled={!liveState || liveState.phase === 'IDLE'}
              className="inline-flex items-center gap-2 rounded-xl border border-sky-300 bg-sky-50 px-4 py-2.5 text-sm font-bold text-sky-700 disabled:opacity-40"
            >
              <Flag className="h-4 w-4" /> จบเกม (Podium)
            </button>
            <button
              type="button"
              onClick={() => sendControl('RESET')}
              className="inline-flex items-center gap-2 rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm font-semibold text-meekor-ink/70 hover:bg-rose-50 hover:text-rose-600"
            >
              <RotateCcw className="h-4 w-4" /> ปิดห้อง / รีเซ็ต
            </button>
          </div>

          {/* Live Grouped Judge Panel (appears during REVEAL for OPEN_JUDGE questions) */}
          {liveState?.phase === 'REVEAL' &&
            liveState.currentQuestion?.questionType === 'OPEN_JUDGE' && (
              <div className="mt-4 rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-amber-900">
                      🧑‍⚖️ ตรวจคำตอบแบบรวมกลุ่ม (กดติ๊กให้ถูกได้เลย คะแนนอัปเดตสดทันที!)
                    </h3>
                    <p className="text-[11px] text-amber-800/80">
                      ระบบรวมคำสะกดลากเสียงให้แล้ว (เช่น แฟน / แฟนนน / แฟนนนน อยู่กลุ่มเดียวกัน) • ตอบทั้งหมด{' '}
                      {liveState.answeredCount.toLocaleString()} คน
                    </p>
                  </div>
                </div>

                {!liveState.openAnswerGroups || liveState.openAnswerGroups.length === 0 ? (
                  <p className="py-4 text-center text-xs text-meekor-ink/60">
                    ยังไม่มีคำตอบส่งเข้ามาในข้อนี้
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {liveState.openAnswerGroups.map((g) => (
                      <button
                        key={g.key}
                        type="button"
                        onClick={() => sendControl('TOGGLE_JUDGE_GROUP', { groupKey: g.key })}
                        className={`flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition ${
                          g.approved
                            ? 'border-emerald-400 bg-emerald-50 shadow-sm'
                            : 'border-pink-200 bg-white hover:border-amber-400'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-meekor-ink">
                            “{g.label}”
                          </p>
                          <p className="truncate text-[11px] text-meekor-ink/65">
                            {g.count.toLocaleString()} คน
                            {g.variants.length > 1 ? ` • รวม: ${g.variants.join(', ')}` : ''}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
                            g.approved
                              ? 'bg-emerald-500 text-white'
                              : 'border border-amber-300 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {g.approved ? '✅ ให้ถูกแล้ว' : 'กดให้ถูก'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
        </section>

        {/* Quiz Library */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-meekor-ink">ชุดคำถามทั้งหมด ({quizzes.length})</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTemplateSheet}
                className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-white px-3.5 py-2 text-xs font-bold text-pink-600 hover:bg-pink-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> โหลดไฟล์ตัวอย่าง (.xlsx)
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100">
                <Upload className="h-3.5 w-3.5" /> Import Excel / CSV
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={handleImportQuizSheet}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => (showBuilder ? setShowBuilder(false) : openNewBuilder())}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-4 py-2 text-xs font-bold text-white shadow-neon-pink"
              >
                <Plus className="h-4 w-4" /> {showBuilder ? 'ปิดฟอร์ม' : 'สร้างชุดคำถามใหม่'}
              </button>
            </div>
          </div>

          {showBuilder && (
            <form onSubmit={handleSaveQuiz} className="glass-card neon-border rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-pink-700">
                  {editingQuizId ? '✏️ แก้ไขชุดคำถาม' : '✨ สร้างชุดคำถามใหม่'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowBuilder(false);
                    setEditingQuizId(null);
                  }}
                  className="text-xs font-semibold text-meekor-ink/60 hover:text-pink-600"
                >
                  ยกเลิก
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ชื่อชุดคำถาม..."
                  className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                  required
                />
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="คำอธิบายสั้นๆ..."
                  className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-meekor-ink"
                />
              </div>

              <div className="space-y-4">
                {questions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="rounded-2xl border border-pink-200 bg-pink-50/70 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-pink-600">ข้อที่ {qIdx + 1}</span>
                        <div className="inline-flex flex-wrap rounded-xl border border-pink-200 bg-white p-0.5 text-[11px] font-bold">
                          <button
                            type="button"
                            onClick={() => {
                              const copy = [...questions];
                              const prevOpts = copy[qIdx].options;
                              copy[qIdx] = {
                                ...copy[qIdx],
                                questionType: 'MULTIPLE_CHOICE',
                                options: [
                                  prevOpts[0] ?? '',
                                  prevOpts[1] ?? '',
                                  prevOpts[2] ?? '',
                                  prevOpts[3] ?? ''
                                ],
                                correctIndex: copy[qIdx].correctIndex < 0 ? 0 : copy[qIdx].correctIndex
                              };
                              setQuestions(copy);
                            }}
                            className={`rounded-lg px-2.5 py-1 transition ${
                              q.questionType === 'MULTIPLE_CHOICE'
                                ? 'bg-pink-500 text-white'
                                : 'text-meekor-ink/70 hover:text-pink-600'
                            }`}
                          >
                            🔘 4 ตัวเลือก (A–D)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const copy = [...questions];
                              copy[qIdx] = {
                                ...copy[qIdx],
                                questionType: 'YES_NO',
                                options:
                                  copy[qIdx].options.length === 2
                                    ? copy[qIdx].options
                                    : ['ใช่ (Yes)', 'ไม่ใช่ (No)'],
                                correctIndex: -1
                              };
                              setQuestions(copy);
                            }}
                            className={`rounded-lg px-2.5 py-1 transition ${
                              q.questionType === 'YES_NO'
                                ? 'bg-emerald-500 text-white'
                                : 'text-meekor-ink/70 hover:text-emerald-700'
                            }`}
                          >
                            ⚖️ Yes / No (เลือกฝั่ง)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const copy = [...questions];
                              copy[qIdx] = { ...copy[qIdx], questionType: 'OPEN_TEXT' };
                              setQuestions(copy);
                            }}
                            className={`rounded-lg px-2.5 py-1 transition ${
                              q.questionType === 'OPEN_TEXT'
                                ? 'bg-purple-500 text-white'
                                : 'text-meekor-ink/70 hover:text-purple-600'
                            }`}
                          >
                            💬 ปลายเปิดสายฮา
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const copy = [...questions];
                              copy[qIdx] = { ...copy[qIdx], questionType: 'OPEN_JUDGE' };
                              setQuestions(copy);
                            }}
                            className={`rounded-lg px-2.5 py-1 transition ${
                              q.questionType === 'OPEN_JUDGE'
                                ? 'bg-amber-500 text-white'
                                : 'text-meekor-ink/70 hover:text-amber-700'
                            }`}
                          >
                            🧑‍⚖️ ปลายเปิด (รวมกลุ่มให้ตรวจ)
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={qIdx === 0}
                          onClick={() => {
                            const copy = [...questions];
                            [copy[qIdx - 1], copy[qIdx]] = [copy[qIdx], copy[qIdx - 1]];
                            setQuestions(copy);
                          }}
                          title="เลื่อนขึ้น"
                          className="rounded-lg border border-pink-200 bg-white p-1 text-pink-600 hover:bg-pink-50 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={qIdx === questions.length - 1}
                          onClick={() => {
                            const copy = [...questions];
                            [copy[qIdx], copy[qIdx + 1]] = [copy[qIdx + 1], copy[qIdx]];
                            setQuestions(copy);
                          }}
                          title="เลื่อนลง"
                          className="rounded-lg border border-pink-200 bg-white p-1 text-pink-600 hover:bg-pink-50 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                            className="ml-1 text-xs font-semibold text-rose-500 hover:underline"
                          >
                            ลบข้อนี้
                          </button>
                        )}
                      </div>
                    </div>

                    <input
                      type="text"
                      value={q.questionText}
                      onChange={(e) => {
                        const copy = [...questions];
                        copy[qIdx] = { ...copy[qIdx], questionText: e.target.value };
                        setQuestions(copy);
                      }}
                      placeholder="พิมพ์คำถาม..."
                      className="w-full rounded-xl border border-pink-200 bg-white px-3.5 py-2 text-sm text-meekor-ink"
                      required
                    />

                    {/* Optional Question Image Upload */}
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-pink-300 bg-white px-3 py-1.5 text-xs font-semibold text-pink-600 hover:bg-pink-50">
                        <ImagePlus className="h-3.5 w-3.5" />
                        {uploadingIdx === qIdx
                          ? 'กำลังอัปโหลด...'
                          : q.imageUrl
                            ? 'เปลี่ยนรูปประกอบ'
                            : 'แนบรูปประกอบคำถาม (ถ้ามี)'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={(e) => handleQuestionImageUpload(qIdx, e)}
                          disabled={uploadingIdx === qIdx}
                          className="hidden"
                        />
                      </label>
                      {q.imageUrl && (
                        <div className="flex items-center gap-2">
                          <img
                            src={resolveImg(q.imageUrl)}
                            alt="preview"
                            className="h-12 w-20 rounded-lg border border-pink-200 object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setQuestions((prev) =>
                                prev.map((item, i) => (i === qIdx ? { ...item, imageUrl: null } : item))
                              )
                            }
                            className="rounded-full bg-rose-100 p-1 text-rose-600 hover:bg-rose-200"
                            title="ลบรูป"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {q.questionType === 'OPEN_TEXT' ? (
                      <div className="rounded-xl border border-purple-200 bg-purple-50/80 px-4 py-3 text-xs text-purple-800">
                        💬 <strong>คำถามปลายเปิดสายฮา:</strong> คนดูทุกคนที่พิมพ์ส่งคำตอบทันเวลาจะได้รับคะแนนโบนัสเท่ากัน (ไม่ตัด Streak) และตอนกดเฉลยระบบจะสุ่มคำตอบฮาๆ 8 อันขึ้นโชว์บนจอ OBS!
                      </div>
                    ) : q.questionType === 'OPEN_JUDGE' ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
                        🧑‍⚖️ <strong>ปลายเปิดแบบรวมกลุ่มให้สตรีมเมอร์ตรวจ:</strong> คนดูพิมพ์คำตอบอะไรก็ได้ พอหมดเวลาระบบจะมัดรวมคำตอบที่เหมือนกัน (เช่น <code>แฟน</code> / <code>แฟนนน</code> / <code>แฟนนนน</code> รวมกลุ่มเดียวกัน) แล้วให้ Admin กดติ๊ก <strong>✅ ให้ถูก</strong> ทีเดียวทั้งกลุ่ม!
                      </div>
                    ) : q.questionType === 'YES_NO' ? (
                      <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="flex items-center gap-2">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-xs font-black text-white">
                              ✓
                            </span>
                            <input
                              type="text"
                              value={q.options[0] ?? 'ใช่ (Yes)'}
                              onChange={(e) => {
                                const copy = [...questions];
                                const opts = [e.target.value, copy[qIdx].options[1] ?? 'ไม่ใช่ (No)'];
                                copy[qIdx] = { ...copy[qIdx], options: opts };
                                setQuestions(copy);
                              }}
                              placeholder="ฝั่งซ้าย เช่น ใช่ (Yes)"
                              className="flex-1 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-meekor-ink"
                              required
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-500 text-xs font-black text-white">
                              ✕
                            </span>
                            <input
                              type="text"
                              value={q.options[1] ?? 'ไม่ใช่ (No)'}
                              onChange={(e) => {
                                const copy = [...questions];
                                const opts = [copy[qIdx].options[0] ?? 'ใช่ (Yes)', e.target.value];
                                copy[qIdx] = { ...copy[qIdx], options: opts };
                                setQuestions(copy);
                              }}
                              placeholder="ฝั่งขวา เช่น ไม่ใช่ (No)"
                              className="flex-1 rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-meekor-ink"
                              required
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                          <span className="text-emerald-800 mr-1">โหมดคะแนน:</span>
                          {(
                            [
                              [-1, '⚖️ โหวตเลือกฝั่ง (ไม่มีถูกผิด แจกโบนัสทุกคน)'],
                              [0, '✅ ฝั่งซ้ายถูก'],
                              [1, '❌ ฝั่งขวาถูก']
                            ] as const
                          ).map(([val, label]) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => {
                                const copy = [...questions];
                                copy[qIdx] = { ...copy[qIdx], correctIndex: val };
                                setQuestions(copy);
                              }}
                              className={`rounded-lg px-2.5 py-1 transition ${
                                q.correctIndex === val
                                  ? 'bg-emerald-600 text-white shadow-sm'
                                  : 'border border-emerald-200 bg-white text-meekor-ink/75 hover:bg-emerald-50'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {q.options.map((opt, optIdx) => (
                          <div key={optIdx} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`correct-${qIdx}`}
                              checked={q.correctIndex === optIdx}
                              onChange={() => {
                                const copy = [...questions];
                                copy[qIdx] = { ...copy[qIdx], correctIndex: optIdx };
                                setQuestions(copy);
                              }}
                              className="accent-pink-500"
                            />
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const copy = [...questions];
                                const nextOpts = [...copy[qIdx].options] as [
                                  string,
                                  string,
                                  string,
                                  string
                                ];
                                nextOpts[optIdx] = e.target.value;
                                copy[qIdx] = { ...copy[qIdx], options: nextOpts };
                                setQuestions(copy);
                              }}
                              placeholder={`ตัวเลือก ${['A', 'B', 'C', 'D'][optIdx]}`}
                              className="flex-1 rounded-lg border border-pink-200 bg-white px-3 py-1.5 text-xs text-meekor-ink"
                              required
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-4 text-xs">
                      <label className="flex items-center gap-1.5 text-meekor-ink/75">
                        เวลา (วินาที):
                        <input
                          type="number"
                          min={5}
                          max={120}
                          value={q.timeLimitSec}
                          onChange={(e) => {
                            const copy = [...questions];
                            copy[qIdx] = { ...copy[qIdx], timeLimitSec: Number(e.target.value) };
                            setQuestions(copy);
                          }}
                          className="w-16 rounded-lg border border-pink-200 bg-white px-2 py-1 text-meekor-ink"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-meekor-ink/75">
                        คะแนนฐาน:
                        <input
                          type="number"
                          min={100}
                          max={2000}
                          step={100}
                          value={q.basePoints}
                          onChange={(e) => {
                            const copy = [...questions];
                            copy[qIdx] = { ...copy[qIdx], basePoints: Number(e.target.value) };
                            setQuestions(copy);
                          }}
                          className="w-20 rounded-lg border border-pink-200 bg-white px-2 py-1 text-meekor-ink"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
                  className="rounded-xl border border-purple-300 bg-purple-50 px-4 py-2 text-xs font-bold text-purple-700 hover:bg-purple-100"
                >
                  + เพิ่มข้อคำถาม
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-pink-400 to-rose-400 px-6 py-2 text-xs font-bold text-white shadow-neon-pink"
                >
                  {editingQuizId ? 'บันทึกการแก้ไข' : 'บันทึกชุดคำถาม'}
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {quizzes.map((quiz) => (
              <div key={quiz.id} className="glass-card rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-bold text-meekor-ink">{quiz.title}</h3>
                  <p className="mt-1 text-xs text-meekor-ink/65">{quiz.description}</p>
                  <p className="mt-2 text-xs font-semibold text-pink-600">
                    จำนวนคำถาม: {quiz.questions.length} ข้อ
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      sendControl('OPEN_LOBBY', {
                        quizId: quiz.id,
                        pinEnabled,
                        shuffleQuestions,
                        shuffleOptions
                      })
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-600"
                  >
                    <Play className="h-3.5 w-3.5" /> เปิดห้อง Lobby
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportQuizSheet(quiz)}
                    title="Export เป็นไฟล์ Excel (.xlsx)"
                    className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2 text-emerald-700 hover:border-emerald-400 hover:bg-emerald-100"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditBuilder(quiz)}
                    title="แก้ไขชุดคำถาม"
                    className="rounded-xl border border-pink-200 bg-white p-2 text-pink-600 hover:border-pink-400 hover:bg-pink-50"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteQuiz(quiz.id)}
                    title="ลบชุดคำถาม"
                    className="rounded-xl border border-pink-200 bg-white p-2 text-rose-500 hover:border-rose-400 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
