'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Send,
  Vote,
  MessageSquareText,
  ChevronDown,
  ChevronUp,
  Trophy
} from 'lucide-react';
import type { QAPrompt, QAResponse } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { AdminStageButton } from '@/components/AdminStageButton';
import { useApp } from '@/context/AppContext';
import { BRAND } from '@/lib/brand';
import { apiFetch } from '@/lib/api';
import { playClick, playLike, playSendSuccess, playTypePop } from '@/lib/sfx';

const ANSWERS_PER_PAGE = 12;

const ANSWER_CARD_STYLES = [
  'border-pink-200 bg-pink-50/75',
  'border-purple-200 bg-purple-50/75',
  'border-amber-200 bg-amber-50/75',
  'border-sky-200 bg-sky-50/75'
];

export default function QAPage() {
  const { guest, socket } = useApp();
  const [prompts, setPrompts] = useState<QAPrompt[]>([]);
  const [responses, setResponses] = useState<QAResponse[]>([]);
  const [textDrafts, setTextDrafts] = useState<Record<string, string>>({});
  const [votedMap, setVotedMap] = useState<Record<string, number>>({});
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [pageMap, setPageMap] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState('');

  async function loadAll() {
    const [p, r] = await Promise.all([
      apiFetch<QAPrompt[]>('/api/qa/prompts'),
      apiFetch<QAResponse[]>('/api/qa/responses')
    ]);
    setPrompts(p);
    setResponses(r);
  }

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onUpdated = (nextPrompts: QAPrompt[]) => setPrompts(nextPrompts);
    const onNewResp = (resp: QAResponse) => setResponses((prev) => [resp, ...prev]);
    socket.on('qa:updated', onUpdated);
    socket.on('qa:responseNew', onNewResp);
    return () => {
      socket.off('qa:updated', onUpdated);
      socket.off('qa:responseNew', onNewResp);
    };
  }, [socket]);

  async function handleVote(promptId: string, optionIndex: number) {
    if (!guest) return;
    playLike();
    setNotice('');
    try {
      await apiFetch('/api/qa/respond', {
        method: 'POST',
        guestToken: guest.sessionToken,
        body: JSON.stringify({ promptId, optionIndex })
      });
      setVotedMap((prev) => ({ ...prev, [promptId]: optionIndex }));
      setNotice('บันทึกผลโหวตแล้ว! 🎉');
    } catch (err) {
      setNotice((err as Error).message);
    }
  }

  async function handleTextSubmit(promptId: string, e: React.FormEvent) {
    e.preventDefault();
    const answerText = (textDrafts[promptId] ?? '').trim();
    if (!guest || !answerText) return;
    setNotice('');
    try {
      await apiFetch('/api/qa/respond', {
        method: 'POST',
        guestToken: guest.sessionToken,
        body: JSON.stringify({ promptId, answerText })
      });
      setTextDrafts((prev) => ({ ...prev, [promptId]: '' }));
      setPageMap((prev) => ({ ...prev, [promptId]: 1 }));
      playSendSuccess();
      setNotice('ส่งคำตอบเรียบร้อย! 💖');
    } catch (err) {
      setNotice((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 pt-6 space-y-6">
        <AdminStageButton href="/stage/qa" label="เปิด OBS Stage (Q&A)" />
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-bold text-pink-600">
            <MessageSquareText className="h-3.5 w-3.5" /> Community Q&A & Polls
          </span>
          <h1 className="text-3xl font-extrabold text-pink-700">
            🎤 Q&A & Community Awards 2026
          </h1>
          <p className="text-sm text-meekor-ink/75">
            ร่วมโหวตที่สุดแห่งปี และแชร์คำตอบสุดประทับใจให้{BRAND.hostName}และชาวแชทได้อ่านกัน!
          </p>
          {notice && (
            <p className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1 text-xs font-bold text-emerald-700">
              {notice}
            </p>
          )}
        </div>

        {!guest && (
          <div className="glass-card rounded-2xl p-4 text-center text-sm text-meekor-ink/80">
            ตั้งชื่อเล่นก่อนร่วมโหวตหรือส่งคำตอบนะ 👉{' '}
            <Link href="/" className="font-bold text-pink-600 underline">
              ไปหน้าแรก
            </Link>
          </div>
        )}

        <div className="space-y-6">
          {prompts.map((prompt) => {
            const totalVotes = (prompt.pollCounts ?? []).reduce((a, b) => a + b, 0);
            const maxVotes = Math.max(0, ...(prompt.pollCounts ?? [0]));
            const promptResps = responses.filter((r) => r.promptId === prompt.id && r.answerText);
            const isCollapsed = Boolean(collapsedMap[prompt.id]);
            const totalPages = Math.max(1, Math.ceil(promptResps.length / ANSWERS_PER_PAGE));
            const safePage = Math.min(pageMap[prompt.id] ?? 1, totalPages);
            const startIdx = (safePage - 1) * ANSWERS_PER_PAGE;
            const visibleResps = promptResps.slice(startIdx, startIdx + ANSWERS_PER_PAGE);

            const pages: Array<number | '...'> = [];
            for (let p = 1; p <= totalPages; p++) {
              if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) {
                pages.push(p);
              } else if (pages[pages.length - 1] !== '...') {
                pages.push('...');
              }
            }

            return (
              <section
                key={prompt.id}
                className="glass-card neon-border rounded-3xl p-6 sm:p-7 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${
                      prompt.promptType === 'POLL'
                        ? 'border-pink-200 bg-pink-50 text-pink-600'
                        : 'border-purple-200 bg-purple-50 text-purple-700'
                    }`}
                  >
                    {prompt.promptType === 'POLL' ? (
                      <>
                        <Vote className="h-3.5 w-3.5" /> โหวต Community Award
                      </>
                    ) : (
                      <>
                        <MessageSquareText className="h-3.5 w-3.5" /> คำถามปลายเปิด
                      </>
                    )}
                  </span>

                  <span className="rounded-full bg-pink-50 px-3 py-1 text-xs font-bold text-pink-600">
                    {(prompt.promptType === 'POLL'
                      ? totalVotes
                      : promptResps.length
                    ).toLocaleString()}{' '}
                    {prompt.promptType === 'POLL' ? 'โหวต' : 'คำตอบ'}
                  </span>
                </div>

                <h2 className="text-xl font-extrabold text-meekor-ink sm:text-2xl">
                  {prompt.questionText}
                </h2>

                {prompt.promptType === 'POLL' ? (
                  <div className="space-y-2.5">
                    {prompt.options.map((opt, idx) => {
                      const count = prompt.pollCounts?.[idx] ?? 0;
                      const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                      const isSelected = votedMap[prompt.id] === idx;
                      const isLeading = count > 0 && count === maxVotes;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={!guest}
                          onClick={() => handleVote(prompt.id, idx)}
                          className={`relative w-full overflow-hidden rounded-2xl border-2 p-4 text-left transition ${
                            isSelected
                              ? 'border-pink-400 bg-pink-50/90 shadow-sm'
                              : 'border-pink-100 bg-white/90 hover:border-pink-300'
                          } disabled:opacity-60`}
                        >
                          <div
                            style={{ width: `${pct}%` }}
                            className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                              isLeading
                                ? 'bg-gradient-to-r from-pink-300/50 to-amber-200/50'
                                : 'bg-gradient-to-r from-pink-200/45 to-purple-200/45'
                            }`}
                          />
                          <div className="relative z-10 flex items-center justify-between gap-3 text-sm font-bold text-meekor-ink">
                            <span className="flex items-center gap-2">
                              {isLeading && <Trophy className="h-4 w-4 shrink-0 text-amber-500" />}
                              {opt}
                            </span>
                            <span className="shrink-0 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-extrabold text-pink-600 shadow-sm">
                              {count.toLocaleString()} ({pct}%)
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-5">
                    {guest && (
                      <form
                        onSubmit={(e) => handleTextSubmit(prompt.id, e)}
                        className="flex flex-col gap-2 sm:flex-row"
                      >
                        <input
                          type="text"
                          maxLength={200}
                          value={textDrafts[prompt.id] ?? ''}
                          onChange={(e) => {
                            playTypePop();
                            setTextDrafts((prev) => ({ ...prev, [prompt.id]: e.target.value }));
                          }}
                          placeholder="พิมพ์คำตอบหรือความในใจของคุณ..."
                          className="flex-1 rounded-2xl border border-pink-200 bg-white px-4 py-3 text-sm text-meekor-ink focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-200"
                          required
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-pink-400 to-rose-400 px-6 py-3 text-xs font-extrabold text-white shadow-neon-pink transition hover:brightness-105 active:scale-95"
                        >
                          <Send className="h-3.5 w-3.5" /> ส่งคำตอบ
                        </button>
                      </form>
                    )}

                    {/* Collapsible Answers Header */}
                    {promptResps.length > 0 && (
                      <div className="space-y-4 border-t border-pink-100 pt-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-pink-600">
                            💬 คำตอบจากชาวแชท ({promptResps.length.toLocaleString()})
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              playClick();
                              setCollapsedMap((prev) => ({
                                ...prev,
                                [prompt.id]: !prev[prompt.id]
                              }));
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-pink-200 bg-white px-3.5 py-1 text-xs font-bold text-pink-600 hover:bg-pink-50"
                          >
                            {isCollapsed ? (
                              <>
                                เปิดดูคำตอบ ({promptResps.length.toLocaleString()}){' '}
                                <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                ซ่อนคำตอบ <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>
                        </div>

                        {!isCollapsed && (
                          <>
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                              {visibleResps.map((r, i) => (
                                <article
                                  key={r.id}
                                  className={`flex flex-col justify-between rounded-2xl border p-4 shadow-sm transition hover:-translate-y-0.5 ${
                                    ANSWER_CARD_STYLES[(startIdx + i) % ANSWER_CARD_STYLES.length]
                                  }`}
                                >
                                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-meekor-ink">
                                    “{r.answerText}”
                                  </p>
                                  <p className="mt-3 text-right text-[11px] font-bold text-pink-600">
                                    🐾 {r.authorName}
                                  </p>
                                </article>
                              ))}
                            </div>

                            {totalPages > 1 && (
                              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <p className="text-[11px] font-semibold text-meekor-ink/60">
                                  แสดง {(startIdx + 1).toLocaleString()}–
                                  {Math.min(
                                    promptResps.length,
                                    startIdx + ANSWERS_PER_PAGE
                                  ).toLocaleString()}{' '}
                                  จาก {promptResps.length.toLocaleString()} คำตอบ (หน้า {safePage} /{' '}
                                  {totalPages})
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={safePage <= 1}
                                    onClick={() => {
                                      playClick();
                                      setPageMap((prev) => ({
                                        ...prev,
                                        [prompt.id]: safePage - 1
                                      }));
                                    }}
                                    className="rounded-full border border-pink-200 bg-white px-3 py-1 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                                  >
                                    ← ก่อนหน้า
                                  </button>
                                  {pages.map((p, idx) =>
                                    p === '...' ? (
                                      <span
                                        key={`dots-${idx}`}
                                        className="px-1 text-xs text-meekor-ink/40"
                                      >
                                        ...
                                      </span>
                                    ) : (
                                      <button
                                        key={p}
                                        type="button"
                                        onClick={() => {
                                          playClick();
                                          setPageMap((prev) => ({ ...prev, [prompt.id]: p }));
                                        }}
                                        className={`h-7 min-w-[28px] rounded-full px-2 text-xs font-extrabold transition ${
                                          p === safePage
                                            ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-sm'
                                            : 'border border-pink-200 bg-white text-pink-600 hover:bg-pink-50'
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
                                      setPageMap((prev) => ({
                                        ...prev,
                                        [prompt.id]: safePage + 1
                                      }));
                                    }}
                                    className="rounded-full border border-pink-200 bg-white px-3 py-1 text-xs font-bold text-pink-600 hover:bg-pink-50 disabled:opacity-40"
                                  >
                                    ถัดไป →
                                  </button>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
