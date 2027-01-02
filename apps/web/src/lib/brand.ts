export type SiteBrandId = 'meekor' | 'ananped';

export interface BrandSocialLink {
  name: string;
  handle: string;
  href: string;
  platform: 'kick' | 'tiktok' | 'instagram' | 'facebook' | 'youtube';
  badgeCls: string;
  iconBg: string;
}

export interface SiteBrandConfig {
  id: SiteBrandId;
  name: string;
  shortName: string;
  hostName: string;
  domain: string;
  siteUrl: string;
  hashtag: string;
  doodleSubtitle: string;
  subtitle: string;
  avatar: string;
  emoji: string;
  pageTitle: string;
  pageDescription: string;
  heroBadge: string;
  wallTitle: string;
  doodleTitle: string;
  qaDesc: string;
  socialFooterTitle: string;
  socialFooterSubtitle: string;
  partnerName: string;
  partnerEmoji: string;
  partnerUrl: string;
  socials: BrandSocialLink[];
}

const BRAND_ID: SiteBrandId =
  process.env.NEXT_PUBLIC_SITE_BRAND === 'ananped' ? 'ananped' : 'meekor';

const MEEKOR_BRAND: SiteBrandConfig = {
  id: 'meekor',
  name: 'MeekorMeekor',
  shortName: 'หมีขอ',
  hostName: 'พี่ไมเนอร์',
  domain: 'meekormeekor.com',
  siteUrl: 'https://meekormeekor.com',
  hashtag: '#MeekorMeekor2026',
  doodleSubtitle: 'วาดหน้าพี่ไมเนอร์ น้องแมว หรือลูกหมีส่งขึ้นบอร์ดให้คนทั้งไลฟ์ดูกัน!',
  subtitle: 'MeekorMeekor • 2026',
  avatar: '/images/brand/meekor-icon.jpg',
  emoji: '🐻',
  pageTitle: 'MeekorMeekor Year-End Recap 2026 🐻💖',
  pageDescription:
    'พื้นที่ของชาวแชท MeekorMeekor — Live Quiz, Message Wall, ตู้เทปเสียง, Q&A & Year-End Recap',
  heroBadge: 'Kick & TikTok : MeekorMeekor',
  wallTitle: 'อยากบอกอะไรกับไมเนอร์',
  doodleTitle: 'กระดานวาดรูปให้ไมเนอร์ 🎨',
  qaDesc: 'ร่วมตอบคำถามจากไมเนอร์ และโหวต Community Awards 2026',
  socialFooterTitle: 'ช่องทางติดตาม MeekorMeekor',
  socialFooterSubtitle:
    'กดติดตามสตรีมสด คลิปน่ารักๆ และอัปเดตข่าวสารของพี่ไมเนอร์ได้ที่นี่เลย!',
  partnerName: 'Ananped',
  partnerEmoji: '🐥',
  partnerUrl: process.env.NEXT_PUBLIC_PARTNER_URL || 'https://ananped.meekormeekor.com',
  socials: [
    {
      name: 'Kick (สตรีมสด)',
      handle: 'MeekorMeekor',
      href: 'https://kick.com/meekormeekor',
      platform: 'kick',
      badgeCls: 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
      iconBg: 'bg-[#53FC18] text-black'
    },
    {
      name: 'TikTok',
      handle: '@meekormeekor',
      href: 'https://www.tiktok.com/@meekormeekor',
      platform: 'tiktok',
      badgeCls: 'border-pink-200 bg-white text-meekor-ink hover:bg-pink-50',
      iconBg: 'bg-neutral-900 text-white'
    },
    {
      name: 'Instagram',
      handle: '@iimee.meekor',
      href: 'https://www.instagram.com/iimee.meekor/',
      platform: 'instagram',
      badgeCls: 'border-pink-300 bg-pink-50/90 text-pink-700 hover:bg-pink-100',
      iconBg: 'bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-500 text-white'
    },
    {
      name: 'Facebook',
      handle: 'minor.babyblossom',
      href: 'https://www.facebook.com/minor.babyblossom',
      platform: 'facebook',
      badgeCls: 'border-sky-200 bg-sky-50/90 text-sky-700 hover:bg-sky-100',
      iconBg: 'bg-[#1877F2] text-white'
    }
  ]
};

const ANANPED_BRAND: SiteBrandConfig = {
  id: 'ananped',
  name: 'Ananped',
  shortName: 'อนันเป็ด',
  hostName: 'อนันเป็ด',
  domain: 'ananped.meekormeekor.com',
  siteUrl: 'https://ananped.meekormeekor.com',
  hashtag: '#Ananped2026',
  doodleSubtitle: 'วาดหน้าอนันเป็ด น้องเป็ด หรือแฟนอาร์ตน่ารักๆ ส่งขึ้นบอร์ดให้คนทั้งไลฟ์ดูกัน!',
  subtitle: 'Ananped • 2026 🐥',
  avatar: '/images/brand/ananped-icon.png',
  emoji: '🐥',
  pageTitle: 'Ananped Community Hub 2026 🐥✨',
  pageDescription:
    'พื้นที่ของชาวแชท Ananped — Live Quiz, Message Wall, ตู้เทปเสียง, วาดรูป & โหวตโมเมนต์แห่งปี',
  heroBadge: 'Kick & YouTube : Ananped',
  wallTitle: 'อยากบอกอะไรกับอนันเป็ด',
  doodleTitle: 'กระดานวาดรูปให้อนันเป็ด 🎨',
  qaDesc: 'ร่วมตอบคำถามจากอนันเป็ด และโหวต Community Awards 2026',
  socialFooterTitle: 'ช่องทางติดตาม Ananped',
  socialFooterSubtitle:
    'กดติดตามสตรีมสด คลิปฮาๆ และอัปเดตข่าวสารของอนันเป็ดได้ที่นี่เลย!',
  partnerName: 'MeekorMeekor',
  partnerEmoji: '🐻',
  partnerUrl: process.env.NEXT_PUBLIC_PARTNER_URL || 'https://meekormeekor.com',
  socials: [
    {
      name: 'Kick (สตรีมสด)',
      handle: 'ananped',
      href: 'https://kick.com/ananped',
      platform: 'kick',
      badgeCls: 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
      iconBg: 'bg-[#53FC18] text-black'
    },
    {
      name: 'YouTube สตรีม',
      handle: '@godpedgame',
      href: 'https://www.youtube.com/@godpedgame',
      platform: 'youtube',
      badgeCls: 'border-rose-200 bg-rose-50/90 text-rose-700 hover:bg-rose-100',
      iconBg: 'bg-[#FF0000] text-white'
    },
    {
      name: 'YouTube หลัก',
      handle: '@Ananped',
      href: 'https://www.youtube.com/@Ananped',
      platform: 'youtube',
      badgeCls: 'border-amber-200 bg-amber-50/90 text-amber-800 hover:bg-amber-100',
      iconBg: 'bg-[#FF0000] text-white'
    },
    {
      name: 'Instagram',
      handle: '@anan.ped',
      href: 'https://www.instagram.com/anan.ped/',
      platform: 'instagram',
      badgeCls: 'border-pink-300 bg-pink-50/90 text-pink-700 hover:bg-pink-100',
      iconBg: 'bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-500 text-white'
    }
  ]
};

export const BRAND: SiteBrandConfig = BRAND_ID === 'ananped' ? ANANPED_BRAND : MEEKOR_BRAND;
