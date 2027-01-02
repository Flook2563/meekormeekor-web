import type { MiniGameId } from '@meekor/shared';

export interface ArcadeGameMeta {
  id: MiniGameId;
  href: string;
  title: string;
  shortTitle: string;
  desc: string;
  badge: string;
  emoji: string;
  accent: string;
  previewImg?: string;
  previewGradient: string;
  tags: string[];
}

export const GAMES_CATALOG: ArcadeGameMeta[] = [
  {
    id: 'flappy',
    href: '/games/flappy',
    title: 'Flappy Mascot (บินลอดท่อ)',
    shortTitle: 'Flappy',
    desc: 'กระพือปีกน้องหมี/น้องเป็ดบินลอดท่อพาสเทล ท่อม่วงขยับได้ เก็บดาว ⭐ และโล่ 🛡️!',
    badge: 'Flappy',
    emoji: '🐥',
    accent: 'from-pink-400 to-purple-500',
    previewImg: '/images/games/flappy-bg.jpg',
    previewGradient: 'from-pink-200 via-purple-200 to-sky-200',
    tags: ['⭐ +3 แต้ม', '🟣 ท่อขยับได้', '🌬️ ลมกรรโชก', '🛡️ โล่กันชน']
  },
  {
    id: 'runner',
    href: '/games/runner',
    title: 'Dash Runner (วิ่งกระโดด)',
    shortTitle: 'Runner',
    desc: 'วิ่งกระโดดตีลังกา 2 ชั้น หลบสิ่งกีดขวาง + ด่าน 🔥 Fever x2 & ⛈️ พายุลูกไฟ!',
    badge: 'Runner',
    emoji: '🏃',
    accent: 'from-amber-400 to-pink-500',
    previewImg: '/images/games/runner-bg.jpg',
    previewGradient: 'from-amber-200 via-pink-200 to-emerald-200',
    tags: ['🔥 Fever x2', '⛈️ พายุลูกไฟ', '🧲 ดูดขนม', '🛡️ โล่กันชน']
  },
  {
    id: 'feast',
    href: '/games/feast',
    title: 'แข่งกินหมูกระทะพุงกาง',
    shortTitle: 'หมูกระทะ',
    desc: 'ป้อนหมูกระทะ ชานม เค้ก ยิ่งกินตัวน้องยิ่งอ้วนกลม! ระวังพุงแตก กดเรอ 🍵 และกินพริกพ่นไฟ 🌶️ x3!',
    badge: 'NEW • Feast',
    emoji: '🍜',
    accent: 'from-rose-500 to-amber-500',
    previewImg: '/images/games/feast-bg.jpg',
    previewGradient: 'from-rose-200 via-amber-200 to-orange-200',
    tags: ['🫃 ตัวอ้วนขึ้นเรื่อยๆ', '🌶️ พ่นไฟ x3', '🍵 เรอระบายพุง', '🔥 บุฟเฟต์ VIP']
  },
  {
    id: 'sneaky',
    href: '/games/sneaky',
    title: 'แอบงีบไม่ให้ Mod จับได้',
    shortTitle: 'แอบงีบ',
    desc: 'กดค้างเพื่อแอบงีบ/กินขนม ปล่อยมือทำหน้าเนียน 😇 ก่อน Mod หันมาทุบค้อนแบน 🔨!',
    badge: 'NEW • Sneaky',
    emoji: '💤',
    accent: 'from-indigo-500 to-pink-500',
    previewImg: '/images/games/sneaky-bg.jpg',
    previewGradient: 'from-indigo-200 via-purple-200 to-pink-200',
    tags: ['🔨 ระวังค้อนแบน', '😜 แกล้งหันหลอก', '🚽 Mod ไปห้องน้ำ x2']
  },
  {
    id: 'fishing',
    href: '/games/fishing',
    title: 'ตกปลาในบ่อแชท',
    shortTitle: 'ตกปลา',
    desc: 'เหวี่ยงเบ็ดดึงสู้ปลากับแถบความตึง ลุ้นตกของฮาๆ ระดับ SSR เช่น หมีแอบบิดสตรีม!!',
    badge: 'NEW • Fishing',
    emoji: '🎣',
    accent: 'from-sky-500 to-indigo-500',
    previewImg: '/images/games/fishing-bg.jpg',
    previewGradient: 'from-sky-200 via-cyan-200 to-blue-200',
    tags: ['👑 ลุ้น SSR', '🌊 น้ำขึ้นปลาชุก x2', '💪 ดึงสู้แถบเขียว']
  },
  {
    id: 'slap',
    href: '/games/slap',
    title: 'ตบสแปมป่วนแชท!',
    shortTitle: 'ตบสแปม',
    desc: 'สวมแว่น Mod ตบบอทสแปม ยุง เกรียน และบอส 3 HP! ห้ามตบชาวแชทดี 💖 8 คอมโบเปิดมือทอง ✨!',
    badge: 'NEW • Slap',
    emoji: '🦟',
    accent: 'from-fuchsia-500 to-rose-500',
    previewImg: '/images/games/slap-bg.jpg',
    previewGradient: 'from-fuchsia-200 via-pink-200 to-rose-200',
    tags: ['✨ มือทอง x2', '🚨 บอทบุกไลฟ์', '👑 บอสสแปม 3 HP']
  }
];

export function getGameMeta(id: string): ArcadeGameMeta | undefined {
  return GAMES_CATALOG.find((g) => g.id === id);
}
