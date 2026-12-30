'use client';

import Link from 'next/link';
import { Tv } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function AdminStageButton({
  href,
  label = 'เปิด OBS Stage'
}: {
  href: string;
  label?: string;
}) {
  const { adminToken } = useApp();
  if (!adminToken) return null;

  return (
    <div className="flex justify-end">
      <Link
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-full border border-pink-300 bg-white/90 px-3.5 py-1.5 text-xs font-bold text-pink-600 shadow-sm transition hover:border-pink-400 hover:bg-pink-50"
      >
        <Tv className="h-3.5 w-3.5" />
        <span>{label}</span>
      </Link>
    </div>
  );
}
