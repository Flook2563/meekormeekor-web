'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Send, Vote, MessageSquareText } from 'lucide-react';
import type { QAPrompt, QAResponse } from '@meekor/shared';
import { Navbar } from '@/components/Navbar';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { playLike, playSendSuccess, playTypePop } from '@/lib/sfx';

export default function QAPage() {
  const { guest, socket } = useApp();
  const [prompts, setPrompts] = useState<QAPrompt[]>([]);
  const [responses, setResponses] = useState<QAResponse[]>([]);
  const [textDrafts, setTextDrafts] = useState<Record<string, string>>({});
  const [votedMap, setVotedMap] = useState<Record<string, number>>({});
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
      playSendSuccess();
      setNotice('ส่งคำตอบเรียบร้อย! 💖');
    } catch (err) {
      setNotice((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 pt-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold text-meekor-ink neon-text-pink">
            🎤 Q&A & Community Awards 2026
          </h1>
          <p className="text-sm text-meekor-ink/75">
            ร่วมโหวตที่สุดแห่งปี และตอบคำถามสดจากพี่ไมเนอร์
          </p>
          {notice && <p className="text-xs font-bold text-meekor-kick">{notice}</p>}
        </div>

        {!guest && (
          <div className="glass-card rounded-2xl p-4 text-center text-sm text-meekor-ink/80">
            ตั้งชื่อเล่นก่อนร่วมโหวตหรือส่งคำตอบนะ 👉{' '}
            <Link href="/" className="font-bold text-meekor-pink underline">
              ไปหน้าแรก
            </Link>
          </div>
        )}

        <div className="space-y-6">
          {prompts.map((prompt) => {
            const totalVotes = (prompt.pollCounts ?? []).reduce((a, b) => a + b, 0);
            const promptResps = responses.filter((r) => r.promptId === prompt.id && r.answerText);

            return (
              <section key={prompt.id} className="glass-card neon-border rounded-3xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-meekor-pastel">
                    {prompt.promptType === 'POLL' ? (
                      <>
                        <Vote className="h-4 w-4 text-meekor-pink" /> โหวต Community Award
                      </>
                    ) : (
                      <>
                        <MessageSquareText className="h-4 w-4 text-meekor-purple" /> คำถามปลายเปิด
                      </>
                    )}
                  </div>
                  <span className="text-xs text-meekor-ink/60">
                    {prompt.totalResponses ?? 0} คำตอบ
                  </span>
                </div>

                <h2 className="text-xl font-bold text-meekor-ink">{prompt.questionText}</h2>

                {prompt.promptType === 'POLL' ? (
                  <div className="space-y-2.5">
                    {prompt.options.map((opt, idx) => {
                      const count = prompt.pollCounts?.[idx] ?? 0;
                      const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                      const isSelected = votedMap[prompt.id] === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={!guest}
                          onClick={() => handleVote(prompt.id, idx)}
                          className={`relative w-full overflow-hidden rounded-2xl border p-4 text-left transition ${
                            isSelected
                              ? 'border-meekor-pink bg-meekor-pink/20'
                              : 'border-pink-200 bg-pink-50/70 hover:border-meekor-purple/60'
                          } disabled:opacity-60`}
                        >
                          <div
                            style={{ width: `${pct}%` }}
                            className="absolute inset-y-0 left-0 bg-gradient-to-r from-meekor-pink/35 to-meekor-purple/35 transition-all duration-500"
                          />
                          <div className="relative z-10 flex items-center justify-between gap-2 text-sm font-semibold text-meekor-ink">
                            <span>{opt}</span>
                            <span className="text-xs text-meekor-pastel">
                              {count.toLocaleString()} ({pct}%)
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {guest && (
                      <form
                        onSubmit={(e) => handleTextSubmit(prompt.id, e)}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          maxLength={200}
                          value={textDrafts[prompt.id] ?? ''}
                          onChange={(e) => {
                            playTypePop();
                            setTextDrafts((prev) => ({ ...prev, [prompt.id]: e.target.value }));
                          }}
                          placeholder="พิมพ์คำตอบของคุณ..."
                          className="flex-1 rounded-xl border border-meekor-purple/40 bg-meekor-bg px-4 py-2.5 text-sm text-meekor-ink"
                          required
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-meekor-pink px-4 py-2.5 text-xs font-bold text-white shadow-neon-pink"
                        >
                          <Send className="h-3.5 w-3.5" /> ส่ง
                        </button>
                      </form>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {promptResps.slice(0, 24).map((r) => (
                        <div
                          key={r.id}
                          className="rounded-xl border border-pink-200/80 bg-pink-50/80 px-3.5 py-2 text-xs"
                        >
                          <p className="text-meekor-ink">{r.answerText}</p>
                          <p className="mt-0.5 text-[10px] text-meekor-pastel">
                            🐾 {r.authorName}
                          </p>
                        </div>
                      ))}
                    </div>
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
