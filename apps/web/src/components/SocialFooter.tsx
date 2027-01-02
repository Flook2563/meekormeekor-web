'use client';

import { ExternalLink, Heart } from 'lucide-react';
import { BRAND, type BrandSocialLink } from '@/lib/brand';

function PlatformIcon({ platform }: { platform: BrandSocialLink['platform'] }) {
  if (platform === 'kick') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
        <path d="M4 3h5v6.5L14.5 3H20l-6.2 7.4L20.5 21h-5.7l-4.4-7.2L9 15.4V21H4V3z" />
      </svg>
    );
  }
  if (platform === 'tiktok') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
      </svg>
    );
  }
  if (platform === 'youtube') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
        <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.56A3.02 3.02 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3.02 3.02 0 0 0 2.12 2.14c1.88.56 9.38.56 9.38.56s7.5 0 9.38-.56a3.02 3.02 0 0 0 2.12-2.14A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
      </svg>
    );
  }
  if (platform === 'facebook') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
        <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.7v3h2.5V21h3.3z" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 fill-none stroke-current"
      strokeWidth="2"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
    </svg>
  );
}

export function SocialFooter() {
  return (
    <section className="glass-card neon-border mt-10 rounded-3xl p-6">
      <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
        <div className="flex items-center gap-3">
          <img
            src={BRAND.avatar}
            alt={BRAND.name}
            className="h-12 w-12 rounded-2xl object-cover ring-2 ring-pink-300 shadow-sm"
          />
          <div>
            <h3 className="flex items-center justify-center gap-1.5 text-base font-extrabold text-pink-700 sm:justify-start">
              <Heart className="h-4 w-4 fill-pink-500 text-pink-500" /> {BRAND.socialFooterTitle}
            </h3>
            <p className="text-xs text-meekor-ink/70">{BRAND.socialFooterSubtitle}</p>
          </div>
        </div>

        <a
          href={BRAND.partnerUrl}
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50/90 px-3.5 py-1.5 text-xs font-bold text-amber-800 shadow-sm transition hover:bg-amber-100"
        >
          <span>{BRAND.partnerEmoji}</span>
          <span>สลับไปฝั่ง {BRAND.partnerName}</span>
          <ExternalLink className="h-3 w-3 opacity-70" />
        </a>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {BRAND.socials.map((item) => (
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
                <PlatformIcon platform={item.platform} />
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
    </section>
  );
}
