import type { AchievementId, AchievementTier } from '@meekor/shared';

export interface AchievementDef {
  id: AchievementId;
  tier: AchievementTier;
  emoji: string;
  title: string;
  description: string;
  image: string;
  href: string;
  ctaLabel: string;
  isSecret?: boolean;
}

export const TIER_META: Record<
  AchievementTier,
  { label: string; badgeCls: string; borderCls: string; glowCls: string }
> = {
  EASY: {
    label: 'ง่าย',
    badgeCls: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    borderCls: 'border-emerald-200/90',
    glowCls: 'from-emerald-50/70 to-white'
  },
  MEDIUM: {
    label: 'ปานกลาง',
    badgeCls: 'bg-sky-100 text-sky-700 border-sky-200',
    borderCls: 'border-sky-200/90',
    glowCls: 'from-sky-50/70 to-white'
  },
  HARD: {
    label: 'ยาก & ไวรัล',
    badgeCls: 'bg-purple-100 text-purple-700 border-purple-200',
    borderCls: 'border-purple-200/90',
    glowCls: 'from-purple-50/70 to-pink-50/50'
  },
  SECRET: {
    label: 'ลับ / ตำนาน',
    badgeCls: 'bg-amber-100 text-amber-800 border-amber-300',
    borderCls: 'border-amber-300',
    glowCls: 'from-amber-50/80 via-yellow-50/60 to-pink-50/60'
  }
};

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  // ---- EASY (6) ----
  {
    id: 'first_wall',
    tier: 'EASY',
    emoji: '💌',
    title: 'ผู้ฝากความในใจ',
    description: 'เขียนข้อความฝากไว้บน Message Wall อย่างน้อย 1 ครั้ง',
    image: '/images/achievements/first_wall.jpg',
    href: '/wall',
    ctaLabel: 'ไปเขียน Wall'
  },
  {
    id: 'first_doodle',
    tier: 'EASY',
    emoji: '🎨',
    title: 'จิตรกรประจำแชท',
    description: 'วาดภาพส่งขึ้นกระดานวาดรูปอย่างน้อย 1 ภาพ',
    image: '/images/achievements/first_doodle.jpg',
    href: '/doodle',
    ctaLabel: 'ไปวาดรูป'
  },
  {
    id: 'persona_done',
    tier: 'EASY',
    emoji: '🎭',
    title: 'ค้นพบตัวตน',
    description: 'เล่นกิจกรรม "คุณคือชาวแชทสายไหน?" จนจบ 1 รอบ',
    image: '/images/achievements/persona_done.jpg',
    href: '/persona',
    ctaLabel: 'ไปทายสายแชท'
  },
  {
    id: 'vip_card',
    tier: 'EASY',
    emoji: '🎫',
    title: 'สมาชิกบ้าน Meekor 2026',
    description: 'สร้างและเปิดดูการ์ดที่ระลึก VIP ประจำปี 2026 ของตัวเอง',
    image: '/images/achievements/vip_card.jpg',
    href: '/card',
    ctaLabel: 'ไปรับการ์ด VIP'
  },
  {
    id: 'supporter_heart',
    tier: 'EASY',
    emoji: '❤️',
    title: 'นักให้กำลังใจ',
    description: 'กดหัวใจให้ผลงานเพื่อน (Wall / แกลเลอรี / คลิป) อย่างน้อย 1 ครั้ง',
    image: '/images/achievements/supporter_heart.jpg',
    href: '/wall',
    ctaLabel: 'ไปกดหัวใจ'
  },
  {
    id: 'couple_wish',
    tier: 'EASY',
    emoji: '💕',
    title: 'พยานรักหมี-เป็ด',
    description: 'ฝากคำอวยพรให้คู่ Minor & Lee ในหน้า Relationship',
    image: '/images/achievements/couple_wish.jpg',
    href: '/relationship',
    ctaLabel: 'ไปฝากคำอวยพร'
  },

  // ---- MEDIUM (4) ----
  {
    id: 'qa_voice',
    tier: 'MEDIUM',
    emoji: '🎤',
    title: 'เสียงจากชาวแชท',
    description: 'ส่งคำตอบหรือร่วมโหวตในหน้า Q&A & Community Awards',
    image: '/images/achievements/qa_voice.jpg',
    href: '/qa',
    ctaLabel: 'ไปหน้า Q&A'
  },
  {
    id: 'moment_keeper',
    tier: 'MEDIUM',
    emoji: '🎬',
    title: 'นักเก็บโมเมนต์',
    description: 'ส่งรูปเข้าแกลเลอรี หรือเสนอคลิป TikTok และได้รับอนุมัติขึ้นบอร์ด',
    image: '/images/achievements/moment_keeper.jpg',
    href: '/clips',
    ctaLabel: 'ไปส่งคลิป/ภาพ'
  },
  {
    id: 'ship_captain',
    tier: 'MEDIUM',
    emoji: '⛵',
    title: 'พลังเรือไม่มีวันจม',
    description: 'กดส่งหัวใจให้คู่ Minor & Lee ในหน้า Relationship สะสมครบ 50 ดวง',
    image: '/images/achievements/ship_captain.jpg',
    href: '/relationship',
    ctaLabel: 'ไปส่งหัวใจ'
  },
  {
    id: 'quiz_challenger',
    tier: 'MEDIUM',
    emoji: '🎮',
    title: 'ผู้ท้าชิง Live Quiz',
    description: 'เข้าร่วมเล่น Live Quiz กับชาวแชทจนจบอย่างน้อย 1 รอบ',
    image: '/images/achievements/quiz_challenger.jpg',
    href: '/quiz',
    ctaLabel: 'ไปหน้า Quiz'
  },

  // ---- HARD & VIRAL (4) ----
  {
    id: 'wall_viral',
    tier: 'HARD',
    emoji: '🔥',
    title: 'ข้อความโดนใจแชท',
    description: 'ข้อความบน Message Wall ของคุณได้รับหัวใจครบ 15 ดวง',
    image: '/images/achievements/wall_viral.jpg',
    href: '/wall',
    ctaLabel: 'ไปดู Wall'
  },
  {
    id: 'media_viral',
    tier: 'HARD',
    emoji: '🌟',
    title: 'คลิป/ภาพไวรัลแห่งปี',
    description: 'คลิป TikTok หรือรูปแกลเลอรีที่คุณส่ง มียอดหัวใจครบ 30 ดวง',
    image: '/images/achievements/media_viral.jpg',
    href: '/clips',
    ctaLabel: 'ไปดูคลิป/ภาพ'
  },
  {
    id: 'super_fan_liker',
    tier: 'HARD',
    emoji: '💞',
    title: 'สายเปย์หัวใจตัวจริง',
    description: 'กดหัวใจให้ผลงานเพื่อนๆ รวมกันครบ 10 ชิ้น (Wall + แกลเลอรี + คลิป)',
    image: '/images/achievements/super_fan_liker.jpg',
    href: '/gallery',
    ctaLabel: 'ไปโหวตให้เพื่อน'
  },
  {
    id: 'quiz_podium',
    tier: 'HARD',
    emoji: '🏆',
    title: 'ท็อปชาร์ต Live Quiz',
    description: 'ทำคะแนนติดอันดับ Top 3 ในรอบ Live Quiz',
    image: '/images/achievements/quiz_podium.svg',
    href: '/quiz',
    ctaLabel: 'ไปหน้า Quiz'
  },

  // ---- SECRET / LEGENDARY (2) ----
  {
    id: 'card_secret',
    tier: 'SECRET',
    emoji: '💎',
    title: 'ดวงเทพ 1%',
    description: 'สุ่มเปิดได้การ์ด VIP ระดับ SECRET (1%) ที่หายากที่สุด!',
    image: '/images/achievements/card_secret.svg',
    href: '/card',
    ctaLabel: 'ไปลุ้นการ์ด VIP',
    isSecret: true
  },
  {
    id: 'legend_2026',
    tier: 'SECRET',
    emoji: '👑',
    title: 'ตำนานชาวแชท 2026',
    description: 'ปลดล็อกความสำเร็จอื่นๆ ครบ 10 อัน — ชาวแชทสายครบเครื่องตัวจริง!',
    image: '/images/achievements/legend_2026.svg',
    href: '/',
    ctaLabel: 'ลุยต่อเลย!',
    isSecret: true
  }
];

export const ACHIEVEMENT_BY_ID: Record<AchievementId, AchievementDef> = Object.fromEntries(
  ACHIEVEMENT_DEFS.map((d) => [d.id, d])
) as Record<AchievementId, AchievementDef>;

export function getAchievementRank(unlockedCount: number): {
  title: string;
  emoji: string;
  cls: string;
} {
  if (unlockedCount >= 14) {
    return {
      emoji: '👑',
      title: 'ตำนานชาวแชท 2026',
      cls: 'bg-gradient-to-r from-amber-100 to-pink-100 text-amber-900 border-amber-300'
    };
  }
  if (unlockedCount >= 10) {
    return {
      emoji: '💎',
      title: 'ตัวตึงประจำแชท',
      cls: 'bg-purple-100 text-purple-800 border-purple-200'
    };
  }
  if (unlockedCount >= 6) {
    return {
      emoji: '🎀',
      title: 'แฟนพันธุ์แท้ Meekor',
      cls: 'bg-pink-100 text-pink-700 border-pink-200'
    };
  }
  if (unlockedCount >= 3) {
    return {
      emoji: '🌸',
      title: 'ชาวแชทขาประจำ',
      cls: 'bg-rose-50 text-rose-700 border-rose-200'
    };
  }
  return {
    emoji: '🌱',
    title: 'ชาวแชทหน้าใหม่',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  };
}
