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
  previewImg: string;
  tags: string[];
}

export const GAMES_CATALOG: ArcadeGameMeta[] = [
  {
    id: 'flappy',
    href: '/games/flappy',
    title: 'Flappy Mascot (บินลอดท่อ)',
    shortTitle: 'Flappy Mascot',
    desc: 'กระพือปีกน้องหมี/น้องเป็ดบินลอดท่อพาสเทล ท่อม่วงขยับได้ เก็บดาว ⭐ และโล่ 🛡️!',
    badge: 'Flappy',
    emoji: '🐥',
    accent: 'from-pink-400 to-purple-500',
    previewImg: '/images/games/flappy-bg.jpg',
    tags: ['⭐ +3 แต้ม', '🟣 ท่อขยับได้', '🌬️ ลมกรรโชก', '🛡️ โล่กันชน']
  },
  {
    id: 'runner',
    href: '/games/runner',
    title: 'Dash Runner (วิ่งกระโดด)',
    shortTitle: 'Dash Runner',
    desc: 'วิ่งกระโดดตีลังกา 2 ชั้น หลบสิ่งกีดขวาง + ด่าน 🔥 Fever x2 & ⛈️ พายุลูกไฟ!',
    badge: 'Runner',
    emoji: '🏃',
    accent: 'from-amber-400 to-pink-500',
    previewImg: '/images/games/runner-bg.jpg',
    tags: ['🔥 Fever x2', '⛈️ พายุลูกไฟ', '🧲 ดูดขนม', '🛡️ โล่กันชน']
  }
];

export function getGameMeta(id: string): ArcadeGameMeta | undefined {
  return GAMES_CATALOG.find((g) => g.id === id);
}
