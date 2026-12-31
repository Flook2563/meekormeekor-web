'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Lock, RefreshCw, Trophy, X } from 'lucide-react';
import type { AchievementTier, AchievementsResponse } from '@meekor/shared';
import {
  ACHIEVEMENT_DEFS,
  TIER_META,
  getAchievementRank
} from '@/lib/achievementData';
import { playClick } from '@/lib/sfx';

interface AchievementBookModalProps {
  open: boolean;
  onClose: () => void;
  data: AchievementsResponse | null;
  guestName?: string | null;
  onRefresh: () => Promise<void>;
}

export function AchievementBookModal({
  open,
  onClose,
  data,
  guestName,
  onRefresh
}: AchievementBookModalProps) {
  const [tierFilter, setTierFilter] = useState<'ALL' | AchievementTier>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  if (!open) return null;

  const progressById = new Map((data?.items ?? []).map((i) => [i.id, i]));
  const unlockedCount = data?.unlockedCount ?? 0;
  const totalCount = data?.totalCount ?? ACHIEVEMENT_DEFS.length;
  const progressPct = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;
  const rank = getAchievementRank(unlockedCount);

  const visibleDefs =
    tierFilter === 'ALL'
      ? ACHIEVEMENT_DEFS
      : ACHIEVEMENT_DEFS.filter((d) => d.tier === tierFilter);

  async function handleRefresh() {
    playClick();
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-meekor-ink/45 p-3 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-2 border-pink-200 bg-gradient-to-b from-white via-[#FFF7FA] to-pink-50/90 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-pink-100 bg-white/90 px-5 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-pink-400 text-white shadow-sm">
                  <Trophy className="h-4 w-4" />
                </span>
                <h2 className="text-lg font-extrabold text-pink-700 sm:text-xl">
                  สมุดสะสมความสำเร็จ 2026
                </h2>
                <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-bold text-pink-700">
                  {unlockedCount} / {totalCount}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${rank.cls}`}
                >
                  {rank.emoji} {rank.title}
                </span>
              </div>
              <p className="mt-1 text-xs text-meekor-ink/65">
                {guestName
                  ? `ความสำเร็จของ ${guestName} — ร่วมสนุกทุกกิจกรรมในเว็บเพื่อปลดล็อกเหรียญตราให้ครบ!`
                  : 'ตั้งชื่อเล่นก่อนเพื่อบันทึกความสำเร็จของคุณลงสมุดสะสม!'}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                title="รีเฟรชความคืบหน้า"
                className="rounded-full border border-pink-200 bg-white p-2 text-pink-500 transition hover:bg-pink-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onClose();
                }}
                aria-label="ปิดหน้าต่าง"
                className="rounded-full border border-pink-200 bg-white p-2 text-pink-500 transition hover:bg-pink-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-3 space-y-1.5">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-pink-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-pink-400 via-fuchsia-400 to-amber-400 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Tier Filter Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['ALL', `ทั้งหมด (${ACHIEVEMENT_DEFS.length})`],
                    ['EASY', '🟢 ง่าย'],
                    ['MEDIUM', '🔵 ปานกลาง'],
                    ['HARD', '🟣 ยาก & ไวรัล'],
                    ['SECRET', '🌟 ลับ']
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      playClick();
                      setTierFilter(key);
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      tierFilter === key
                        ? 'bg-pink-500 text-white shadow-sm'
                        : 'border border-pink-200 bg-white text-meekor-ink/70 hover:bg-pink-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-semibold text-meekor-ink/55">
                ปลดล็อกแล้ว {progressPct}%
              </span>
            </div>
          </div>
        </div>

        {/* Scrollable Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleDefs.map((def) => {
              const prog = progressById.get(def.id);
              const unlocked = prog?.unlocked ?? false;
              const current = prog?.progress ?? 0;
              const target = prog?.target ?? 1;
              const pct = prog?.unlockedPercent ?? 0;
              const tier = TIER_META[def.tier];
              const hideSecretDetails = Boolean(def.isSecret && !unlocked);

              return (
                <div
                  key={def.id}
                  className={`relative flex flex-col justify-between rounded-2xl border p-3.5 transition ${
                    unlocked
                      ? `bg-gradient-to-br ${tier.glowCls} ${tier.borderCls} shadow-sm`
                      : 'border-pink-100 bg-white/75 opacity-90'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Square Badge Illustration */}
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-pink-200/80 bg-pink-50 shadow-sm">
                      {unlocked ? (
                        <img
                          src={def.image}
                          alt={def.title}
                          className="h-full w-full object-cover"
                        />
                      ) : hideSecretDetails ? (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-200 via-purple-100 to-amber-100 text-2xl font-black text-amber-600/75">
                          ?
                        </div>
                      ) : (
                        <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-pink-100 via-rose-50 to-purple-100">
                          <span className="select-none text-2xl font-black text-pink-400/75">
                            ?
                          </span>
                        </div>
                      )}

                      {unlocked ? (
                        <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-tl-lg bg-emerald-500 text-white shadow">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      ) : (
                        <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-tl-lg bg-meekor-ink/55 text-white">
                          <Lock className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>

                    {/* Text Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${tier.badgeCls}`}
                        >
                          {tier.label}
                        </span>
                        {unlocked && (
                          <span className="text-[10px] font-bold text-emerald-600">
                            ปลดล็อกแล้ว
                          </span>
                        )}
                      </div>

                      <h3 className="mt-1 truncate text-sm font-bold text-meekor-ink">
                        {hideSecretDetails ? '??? ความสำเร็จลับ' : `${def.emoji} ${def.title}`}
                      </h3>

                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-meekor-ink/65">
                        {hideSecretDetails
                          ? 'ความสำเร็จลับระดับตำนาน — ลองร่วมสนุกให้ครบทุกกิจกรรมเพื่อค้นหา!'
                          : def.description}
                      </p>
                    </div>
                  </div>

                  {/* Footer: Progress Bar / Global % / CTA */}
                  <div className="mt-3 space-y-1.5 border-t border-pink-100/80 pt-2.5">
                    {!hideSecretDetails && target > 1 && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-bold text-meekor-ink/65">
                          <span>ความคืบหน้า</span>
                          <span>
                            {current} / {target}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-pink-100">
                          <div
                            className={`h-full rounded-full transition-all ${
                              unlocked ? 'bg-emerald-400' : 'bg-pink-400'
                            }`}
                            style={{
                              width: `${Math.min(100, Math.round((current / target) * 100))}%`
                            }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-meekor-ink/55">
                        🌍 ชาวแชทปลดได้ {pct}%
                      </span>

                      {!unlocked && !hideSecretDetails && (
                        <Link
                          href={def.href}
                          onClick={() => {
                            playClick();
                            onClose();
                          }}
                          className="inline-flex items-center gap-0.5 rounded-full bg-pink-100 px-2.5 py-0.5 text-[10px] font-bold text-pink-700 transition hover:bg-pink-200"
                        >
                          {def.ctaLabel} <ArrowRight className="h-2.5 w-2.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
