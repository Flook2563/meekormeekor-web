'use client';

import { ExternalLink, Heart } from 'lucide-react';

const SOCIAL_LINKS = [
  {
    name: 'Kick (สตรีมสด)',
    handle: 'MeekorMeekor',
    href: 'https://kick.com/meekormeekor',
    badgeCls: 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
    iconBg: 'bg-[#53FC18] text-black',
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
        <path d="M4 3h5v6.5L14.5 3H20l-6.2 7.4L20.5 21h-5.7l-4.4-7.2L9 15.4V21H4V3z" />
      </svg>
    )
  },
  {
    name: 'TikTok',
    handle: '@meekormeekor',
    href: 'https://www.tiktok.com/@meekormeekor',
    badgeCls: 'border-pink-200 bg-white text-meekor-ink hover:bg-pink-50',
    iconBg: 'bg-neutral-900 text-white',
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
      </svg>
    )
  },
  {
    name: 'Instagram',
    handle: '@iimee.meekor',
    href: 'https://www.instagram.com/iimee.meekor/',
    badgeCls: 'border-pink-300 bg-pink-50/90 text-pink-700 hover:bg-pink-100',
    iconBg: 'bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-500 text-white',
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
      </svg>
    )
  },
  {
    name: 'Facebook',
    handle: 'minor.babyblossom',
    href: 'https://www.facebook.com/minor.babyblossom',
    badgeCls: 'border-sky-200 bg-sky-50/90 text-sky-700 hover:bg-sky-100',
    iconBg: 'bg-[#1877F2] text-white',
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
        <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.7v3h2.5V21h3.3z" />
      </svg>
    )
  }
];

export function SocialFooter() {
  return (
    <section className="glass-card neon-border mt-10 rounded-3xl p-6">
      <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
        <div className="flex items-center gap-3">
          <img
            src="/images/brand/meekor-icon.jpg"
            alt="MeekorMeekor"
            className="h-12 w-12 rounded-2xl object-cover ring-2 ring-pink-300 shadow-sm"
          />
          <div>
            <h3 className="flex items-center justify-center gap-1.5 text-base font-extrabold text-pink-700 sm:justify-start">
              <Heart className="h-4 w-4 fill-pink-500 text-pink-500" /> ช่องทางติดตาม MeekorMeekor
            </h3>
            <p className="text-xs text-meekor-ink/70">
              กดติดตามสตรีมสด คลิปน่ารักๆ และอัปเดตข่าวสารของพี่ไมเนอร์ได้ที่นี่เลย!
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SOCIAL_LINKS.map((item) => (
          <a
            key={item.name}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`group flex items-center justify-between gap-3 rounded-2xl border p-3.5 shadow-sm transition hover:-translate-y-0.5 ${item.badgeCls}`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm ${item.iconBg}`}
              >
                {item.icon}
              </span>
              <div className="min-w-0 text-left">
                <p className="text-xs font-extrabold leading-tight">{item.name}</p>
                <p className="truncate text-[11px] opacity-80">{item.handle}</p>
              </div>
            </div>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-50 transition group-hover:opacity-100" />
          </a>
        ))}
      </div>

      <p className="mt-5 border-t border-pink-100/80 pt-3 text-center text-[11px] text-meekor-ink/40">
        Created with 💖 by BOTFlook
      </p>
    </section>
  );
}
