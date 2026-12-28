'use client';

import { useEffect, useState } from 'react';
import type { QAPrompt, QAResponse } from '@meekor/shared';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';

export default function QAStageOBSPage() {
  const { socket } = useApp();
  const [prompts, setPrompts] = useState<QAPrompt[]>([]);
  const [responses, setResponses] = useState<QAResponse[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    Promise.all([
      apiFetch<QAPrompt[]>('/api/qa/prompts'),
      apiFetch<QAResponse[]>('/api/qa/responses')
    ])
      .then(([p, r]) => {
        setPrompts(p);
        setResponses(r);
      })
      .catch(() => {});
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

  const current = prompts[activeIdx % Math.max(1, prompts.length)] ?? null;
  const totalVotes = (current?.pollCounts ?? []).reduce((a, b) => a + b, 0);

  return (
    <div className="flex min-h-screen flex-col justify-between p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold text-meekor-ink neon-text-pink">
          🎤 MeekorMeekor Live Q&A & Awards
        </h1>
        <div className="flex gap-2">
          {prompts.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${
                idx === activeIdx
                  ? 'bg-meekor-pink text-white shadow-neon-pink'
                  : 'bg-meekor-surface text-meekor-ink/70'
              }`}
            >
              หัวข้อ #{idx + 1}
            </button>
          ))}
        </div>
      </header>

      <main className="my-auto py-8">
        {current ? (
          <div className="glass-card neon-border mx-auto max-w-5xl rounded-3xl p-10 space-y-8">
            <h2 className="text-center text-3xl font-extrabold text-meekor-ink sm:text-4xl">
              {current.questionText}
            </h2>

            {current.promptType === 'POLL' ? (
              <div className="space-y-4">
                {current.options.map((opt, idx) => {
                  const count = current.pollCounts?.[idx] ?? 0;
                  const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                  return (
                    <div
                      key={idx}
                      className="relative overflow-hidden rounded-2xl border border-meekor-pink/40 bg-pink-50/90 p-5"
                    >
                      <div
                        style={{ width: `${pct}%` }}
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-meekor-pink/50 to-meekor-purple/50 transition-all duration-500"
                      />
                      <div className="relative z-10 flex items-center justify-between text-xl font-bold text-meekor-ink">
                        <span>{opt}</span>
                        <span className="text-meekor-pastel">
                          {count.toLocaleString()} โหวต ({pct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap justify-center gap-3">
                {responses
                  .filter((r) => r.promptId === current.id && r.answerText)
                  .slice(0, 18)
                  .map((r) => (
                    <div
                      key={r.id}
                      className="rounded-2xl border border-meekor-purple/50 bg-meekor-surface2/90 px-5 py-3 text-lg font-semibold text-meekor-ink shadow-neon-purple"
                    >
                      “{r.answerText}”
                      <span className="ml-2 text-xs text-meekor-pastel">— {r.authorName}</span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-center text-meekor-ink/60">ยังไม่มีหัวข้อ Q&A</p>
        )}
      </main>

      <footer className="text-right text-xs text-meekor-ink/50">OBS Stage View • MeekorMeekor</footer>
    </div>
  );
}
