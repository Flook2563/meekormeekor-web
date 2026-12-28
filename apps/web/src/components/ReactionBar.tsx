'use client';

import { useApp } from '@/context/AppContext';
import { playLike } from '@/lib/sfx';

const EMOJIS = ['💖', '🐻', '🔥', '😂', '✨', '👑', '🎉'];

export function ReactionBar() {
  const { sendReaction } = useApp();

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-pink-200 bg-white/90 px-3 py-1.5 shadow-sm">
      <span className="px-1.5 text-xs font-medium text-pink-600 whitespace-nowrap">ส่งกำลังใจสด:</span>
      {EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => {
            playLike();
            sendReaction(emoji);
          }}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-pink-50 text-base transition hover:scale-125 hover:bg-pink-100 active:scale-95"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
