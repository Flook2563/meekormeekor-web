import type { PersonaId } from '@meekor/shared';

export interface PersonaDef {
  id: PersonaId;
  emoji: string;
  imageUrl: string;
  title: string;
  subtitle: string;
  description: string;
  catchphrase: string;
  buddyId: PersonaId;
  cardBg: string;
  cardBorder: string;
  badgeBg: string;
  accentGradient: string;
}

export interface PersonaStatAxes {
  chaos: number;   // ความป่วน & ขี้แซว
  support: number; // พลังซัพพอร์ต & ชงเรือ
  stealth: number; // สกิลซุ่ม & ชิล
  speed: number;   // ความไว & เดอะแบกแชท
}

export interface PersonaChoice {
  label: string;
  chatPreview: string;
  weights: Partial<Record<PersonaId, number>>;
  stats: Partial<PersonaStatAxes>;
}

export interface PersonaStage {
  id: number;
  timeLabel: string;
  sceneBadge: string;
  title: string;
  speech: string;
  narrator: string;
  chats: Array<{ name: string; color: string; text: string }>;
  choices: PersonaChoice[];
}

export const PERSONAS: Record<PersonaId, PersonaDef> = {
  troublemaker: {
    id: 'troublemaker',
    emoji: '😈',
    imageUrl: '/images/persona/troublemaker.jpg',
    title: 'ชาวแชทสายป่วน',
    subtitle: 'ตัวตึงขี้แซวประจำช่อง',
    description:
      'เห็นพี่ไมเนอร์โป๊ะหรือหยิบของกินเมื่อไหร่ มือมันลั่นพิมพ์แซวทันที! ถึงจะชอบปั่นให้พี่ไมเนอร์หันมาดุ แต่จริงๆ แซวเพราะเอ็นดูล้วนๆ',
    catchphrase: '“ครบ 1 ชั่วโมงเป๊ะเลยนะครับพี่ไมเนอร์ นาฬิกาปลุกท้องทำงานอีกแล้ว 555”',
    buddyId: 'laugher',
    cardBg: 'from-rose-50 via-white to-orange-50',
    cardBorder: 'border-rose-300',
    badgeBg: 'bg-rose-100 text-rose-700',
    accentGradient: 'from-rose-400 to-orange-400'
  },
  lurker: {
    id: 'lurker',
    emoji: '👀',
    imageUrl: '/images/persona/lurker.jpg',
    title: 'ชาวแชทสายซุ่มเงียบ',
    subtitle: 'นินจาหน้าจอผู้รู้ทุกเหตุการณ์',
    description:
      'ไม่ค่อยพิมพ์ลงแชทแต่เปิดดูแทบทุกไลฟ์! นั่งยิ้มเงียบๆ หน้าจอพร้อมขนมในมือ รู้ทุกสตอรี่ เก็บรายละเอียดครบยิ่งกว่าคนพิมพ์ทั้งวัน',
    catchphrase: '“ไม่ได้พิมพ์อะไรหรอก แต่นั่งยิ้มอยู่หน้าจอตลอดนะ 🐻”',
    buddyId: 'vod',
    cardBg: 'from-purple-50 via-white to-indigo-50',
    cardBorder: 'border-purple-300',
    badgeBg: 'bg-purple-100 text-purple-700',
    accentGradient: 'from-purple-400 to-indigo-400'
  },
  captain: {
    id: 'captain',
    emoji: '🚢',
    imageUrl: '/images/persona/captain.jpg',
    title: 'กัปตันเรือไมเนอร์-เฮียลี',
    subtitle: 'สายชงระดับตำนาน',
    description:
      'แค่พี่ไมเนอร์กับเฮียลีสบตากัน 2 วิ คุณก็พร้อมพายเรือสุดกำลัง! จับพิรุธตอนหยิบมือถือแล้วยิ้มกริ่มเก่งยิ่งกว่าโคนัน',
    catchphrase: '“อ๋อออ เป็ดทักมาตามแล้วใช่ไหมมม ยิ้มมีพิรุธขนาดนี้รู้เลยนะะะ 🐥😏”',
    buddyId: 'creative',
    cardBg: 'from-pink-50 via-white to-rose-50',
    cardBorder: 'border-pink-300',
    badgeBg: 'bg-pink-100 text-pink-700',
    accentGradient: 'from-pink-400 to-rose-400'
  },
  supporter: {
    id: 'supporter',
    emoji: '💖',
    imageUrl: '/images/persona/supporter.jpg',
    title: 'ชาวแชทสายซัพพอร์ต',
    subtitle: 'พลังบวก 100% ของพี่ไมเนอร์',
    description:
      'คอยโอ๋ คอยปลอบ และส่งกำลังใจให้พี่ไมเนอร์ทุกไลฟ์เสมอ ไม่ว่าวันไหนจะเหนื่อย แค่เห็นข้อความของคุณในแชทก็ยิ้มออกทันที',
    catchphrase: '“กินให้อร่อย พักผ่อนเยอะๆ นะพี่ไมเนอร์ แชทอยู่เป็นกำลังใจให้เสมอ 💖”',
    buddyId: 'veteran',
    cardBg: 'from-pink-50 via-white to-amber-50',
    cardBorder: 'border-pink-300',
    badgeBg: 'bg-pink-100 text-pink-700',
    accentGradient: 'from-pink-400 to-amber-400'
  },
  speedster: {
    id: 'speedster',
    emoji: '⚡',
    imageUrl: '/images/persona/speedster.jpg',
    title: 'ชาวแชทมือไว',
    subtitle: 'สปีดแสง 0.1 วินาที',
    description:
      'แจ้งเตือน Kick เด้งปุ๊บโผล่เข้าห้องปั๊บ! พิมพ์ตอบทันทุกประโยค เวลาเจอคนสปอยล์ก็รัวอีโมจิช่วยกลบแชทไวระดับปีศาจ',
    catchphrase: '“มาแล้วครับ/ค่าาา! ทันคนแรกอีกแล้ววว ⚡”',
    buddyId: 'troublemaker',
    cardBg: 'from-amber-50 via-white to-yellow-50',
    cardBorder: 'border-amber-300',
    badgeBg: 'bg-amber-100 text-amber-800',
    accentGradient: 'from-amber-400 to-yellow-500'
  },
  laugher: {
    id: 'laugher',
    emoji: '😂',
    imageUrl: '/images/persona/laugher.jpg',
    title: 'ชาวแชทสายขำ',
    subtitle: 'เสียงหัวเราะประจำช่อง',
    description:
      'ปุ่มเลข 5 บนคีย์บอร์ดของคุณน่าจะใกล้พังแล้ว! คอยรับมุกทุกดอก ขำไปกับทุกความโก๊ะของพี่ไมเนอร์จนบรรยากาศแชทสดใสตลอดคืน',
    catchphrase: '“555555555555 โอ๊ยยย ขำจนท้องแข็งแล้วพี่ไมเนอร์!”',
    buddyId: 'troublemaker',
    cardBg: 'from-yellow-50 via-white to-pink-50',
    cardBorder: 'border-yellow-300',
    badgeBg: 'bg-yellow-100 text-amber-800',
    accentGradient: 'from-yellow-400 to-pink-400'
  },
  donator: {
    id: 'donator',
    emoji: '💸',
    imageUrl: '/images/persona/donator.jpg',
    title: 'ชาวแชทสายโดเนทแซว',
    subtitle: 'สายเปย์ตัวตึงผู้มาพร้อมเสียงเด้ง',
    description:
      'พิมพ์แชทธรรมดามันไม่สะใจ ต้องปาโดเนทให้ข้อความเสียงดังลั่นกลางไลฟ์! ทั้งเปย์ทั้งแซวจนพี่ไมเนอร์ต้องหันมามองกล้องทุกที',
    catchphrase: '“รับทราบครับ กัปตันเป็ดเรียกตัวแล้ว เชิญลงไลฟ์ได้เลย! 💸🐥”',
    buddyId: 'captain',
    cardBg: 'from-emerald-50 via-white to-teal-50',
    cardBorder: 'border-emerald-300',
    badgeBg: 'bg-emerald-100 text-emerald-700',
    accentGradient: 'from-emerald-400 to-teal-400'
  },
  vod: {
    id: 'vod',
    emoji: '🎬',
    imageUrl: '/images/persona/vod.jpg',
    title: 'ชาวแชทสายย้อนหลัง',
    subtitle: 'ทีม TikTok & คลิปไฮไลต์',
    description:
      'บางวันติดงานติดเรียนดูสดไม่ทัน แต่ไม่เคยพลาดสักโมเมนต์! ตามเก็บครบทุกคลิปตัด ทุกช็อตฮาใน TikTok แบบไม่ตกขบวน',
    catchphrase: '“ดูสดไม่ทันไม่เป็นไร เดี๋ยวพรุ่งนี้ตามไถคลิปตัด TikTok เก็บครบทุกซีน!”',
    buddyId: 'creative',
    cardBg: 'from-sky-50 via-white to-indigo-50',
    cardBorder: 'border-sky-300',
    badgeBg: 'bg-sky-100 text-sky-700',
    accentGradient: 'from-sky-400 to-indigo-400'
  },
  creative: {
    id: 'creative',
    emoji: '🎨',
    imageUrl: '/images/persona/creative.jpg',
    title: 'ชาวแชทสายครีเอทีฟ',
    subtitle: 'เจ้าพ่อ/เจ้าแม่มีม & คลิปตัด',
    description:
      'มือไวกดอัดหน้าจอพร้อมแคปช็อตเด็ดทุกวินาที! ไม่ว่าพี่ไมเนอร์จะโก๊ะ จะเขิน หรือจะยิ้มมีพิรุธ คุณเก็บหลักฐานไว้ทำคลิปกับมีมหมดแล้ว',
    catchphrase: '“อัดหน้าจอทันพอดี! ช็อตนี้เตรียมขึ้นคลิปแห่งปีได้เลย 🎬✨”',
    buddyId: 'captain',
    cardBg: 'from-fuchsia-50 via-white to-pink-50',
    cardBorder: 'border-fuchsia-300',
    badgeBg: 'bg-fuchsia-100 text-fuchsia-700',
    accentGradient: 'from-fuchsia-400 to-pink-400'
  },
  veteran: {
    id: 'veteran',
    emoji: '👑',
    imageUrl: '/images/persona/veteran.jpg',
    title: 'ชาวแชทพันธุ์แท้',
    subtitle: 'เดอะแบกทุกยุค Luvtown ยัน Runtown',
    description:
      'อยู่เคียงข้างช่องนี้มานานจนรู้ทันทุกมุกและช่วยดูแลบรรยากาศแชทเสมอ! เจอคนสปอยล์ก็ช่วยเตือนสติ แถมจำตำนานพี่ไมเนอร์ได้ครบทุกยุค',
    catchphrase: '“อยู่มาตั้งแต่ Luvtown ยัน Runtown รู้ทันพี่ไมเนอร์หมดแล้วครับ! 👑”',
    buddyId: 'supporter',
    cardBg: 'from-amber-50 via-white to-pink-50',
    cardBorder: 'border-amber-300',
    badgeBg: 'bg-amber-100 text-amber-800',
    accentGradient: 'from-amber-400 via-pink-400 to-purple-400'
  }
};

export const PERSONA_LIST: PersonaDef[] = Object.values(PERSONAS);

export const PERSONA_STAGES: PersonaStage[] = [
  {
    id: 1,
    timeLabel: '🕗 20:00 น. • ด่านที่ 1 / 10',
    sceneBadge: '🔔 เปิดไลฟ์แล้ว!',
    title: 'แจ้งเตือน Kick เด้ง! "MeekorMeekor is LIVE!"',
    speech: '“ฮัลโหลลล ทุกคนนน! ได้ยินเสียงไมเนอร์ไหม มาแล้วน้าาา 🐻✨”',
    narrator: 'มือถือเด้งแจ้งเตือนว่าไมเนอร์เพิ่งเปิดสตรีม สิ่งแรกที่คุณทำคือ?',
    chats: [
      { name: 'NongChat', color: 'text-pink-600', text: 'มาแล้วค้าบบบ!!' },
      { name: 'MeeFan99', color: 'text-purple-600', text: 'เสียงชัดแจ๋วเลยครับไมเนอร์' },
      { name: 'Koko34', color: 'text-emerald-600', text: 'ทันคนแรกมั้ยยย 555' }
    ],
    choices: [
      {
        label: 'กดเข้าทันทีใน 0.5 วิ! พิมพ์ "มาแล้วครับ/ค่าา!" รายงานตัวคนแรกๆ',
        chatPreview: 'มาแล้วครับ/ค่าา! ทันคนแรกเลย! ⚡',
        weights: { speedster: 2, veteran: 1 },
        stats: { speed: 18, support: 8 }
      },
      {
        label: 'เปิดจอนั่งยิ้มฟินๆ เงียบๆ หยิบขนมมากินข้างจอ สบายใจสุด',
        chatPreview: '(เปิดจอนั่งดูเงียบๆ พร้อมขนมในมือ สบายใจสุด 👀)',
        weights: { lurker: 2 },
        stats: { stealth: 20 }
      },
      {
        label: 'เข้าไปถึงพิมพ์แซวทันที "วันนี้มาตรงเวลาจริงปะเนี่ยย 555"',
        chatPreview: 'วันนี้มาตรงเวลาจริงปะเนี่ยย 555 😈',
        weights: { troublemaker: 2, laugher: 1 },
        stats: { chaos: 18, speed: 6 }
      },
      {
        label: 'เปิดดูสดไปด้วย แต่ยังไงพรุ่งนี้ก็ต้องไปไถคลิปตัด TikTok เก็บซีนเด็ดซ้ำอีกรอบ!',
        chatPreview: '(เปิดดูสดด้วย เดี๋ยวพรุ่งนี้ไถ TikTok เก็บตกซ้ำอีก! 🎬)',
        weights: { vod: 2 },
        stats: { stealth: 14, support: 6 }
      }
    ]
  },
  {
    id: 2,
    timeLabel: '🕗 20:15 น. • ด่านที่ 2 / 10',
    sceneBadge: '🎙️ คุยเล่นต้นไลฟ์',
    title: 'ช่วงต้นไลฟ์ ไมเนอร์นั่งคุยเล่นอัปเดตชีวิตกับแชทก่อนเข้าเกม',
    speech: '“วันนี้ทุกคนเป็นไงกันบ้างงง เหนื่อยไหม มาคุยเล่นกันก่อนเข้าเมืองแป๊บนะ 💬”',
    narrator: 'บรรยากาศต้นไลฟ์อบอุ่นสุดๆ ไมเนอร์กำลังเล่าเรื่องวันนี้ให้แชทฟัง คุณทำอะไรอยู่?',
    chats: [
      { name: 'SweetBear', color: 'text-pink-600', text: 'วันนี้เหนื่อยมาก แต่ได้ดูไลฟ์แล้วหายเลย 💖' },
      { name: 'PedTeam', color: 'text-amber-600', text: 'เล่ามาเลยครับ รอฟังอยู่!' },
      { name: 'LuvtownOG', color: 'text-indigo-600', text: 'คิดถึงบรรยากาศคุยเล่นแบบนี้จัง' }
    ],
    choices: [
      {
        label: 'พิมพ์คุยโต้ตอบทันทุกประโยค! ถามไถ่และส่งกำลังใจให้ไมเนอร์รัวๆ',
        chatPreview: 'เหนื่อยเหมือนกันครับ แต่ได้มาดูไลฟ์แล้วมีแรงเลย 💖',
        weights: { supporter: 2 },
        stats: { support: 18, speed: 8 }
      },
      {
        label: 'ปาโดเนทเปิดประเดิมต้นไลฟ์! ทักทายเสียงดังพร้อมหยอดมุกแซว 1 ดอก',
        chatPreview: '💸 [โดเนท] เปิดประเดิมให้เลยครับ วันนี้อย่าเพิ่งบิดนะ! 555',
        weights: { donator: 2, troublemaker: 1 },
        stats: { chaos: 12, support: 10, speed: 8 }
      },
      {
        label: 'เปิดฟังเสียงไมเนอร์เพลินๆ เหมือนพอดแคสต์ระหว่างทำอย่างอื่น สบายหูมาก',
        chatPreview: '(เปิดฟังเสียงเพลินๆ เหมือนพอดแคสต์ 🎧)',
        weights: { lurker: 2, vod: 1 },
        stats: { stealth: 18 }
      },
      {
        label: 'นั่งฟังไมเนอร์เล่าแล้วย้อนนึกถึงเรื่องเก่าๆ ตั้งแต่ยุค Luvtown ยัน Runtown',
        chatPreview: 'อยู่ฟังมาตั้งแต่ Luvtown ยัน Runtown เลยครับ 👑',
        weights: { veteran: 2, supporter: 1 },
        stats: { support: 14, speed: 6 }
      }
    ]
  },
  {
    id: 3,
    timeLabel: '🕣 20:35 น. • ด่านที่ 3 / 10',
    sceneBadge: '😂 โป๊ะแตกกลางไลฟ์!',
    title: 'จังหวะไมเนอร์ "โก๊ะ / พูดลิ้นพันกัน / โป๊ะแตก" กลางไลฟ์',
    speech: '“อุ๊ยยย! เดี๋ยวนะ เมื่อกี้ไมเนอร์ไม่ได้พูดผิดนะ ทุกคนฟังผิดเองงง! 🙈”',
    narrator: 'ไมเนอร์เผลอทำอะไรเปิ่นๆ จนแชทกำลังแตก คุณตอบสนองยังไง?',
    chats: [
      { name: 'LaughKing', color: 'text-rose-500', text: '55555555555 โป๊ะเต็มๆ เลยครับ!' },
      { name: 'ClipMaker', color: 'text-fuchsia-600', text: 'หลักฐานชัดมาก หนีไม่รอดแล้ว!' },
      { name: 'SoftChat', color: 'text-pink-500', text: 'โอ๋ๆ น่ารักดีออกครับ 🐻' }
    ],
    choices: [
      {
        label: 'ปาโดเนทล้อซ้ำทันที! ให้เสียงโดเนทอ่านประจานกลางไลฟ์ไปเลย!',
        chatPreview: '💸 [โดเนท] ฟังชัดเต็มสองหูเลยครับ แก้ตัวไม่ทันแล้ว 555',
        weights: { donator: 2, troublemaker: 1 },
        stats: { chaos: 18, speed: 8 }
      },
      {
        label: 'พิมพ์ "5555555555" ยาวสามบรรทัด ขำจนท้องแข็งไหลไปกับแชท',
        chatPreview: '555555555555555 ขำไม่ไหวแล้ววว 😂',
        weights: { laugher: 2 },
        stats: { chaos: 10, speed: 12 }
      },
      {
        label: 'รีบแคปช็อต / กดอัดคลิปไว้ทันที! เตรียมตัดลง TikTok หรือส่งมีมแห่งปี',
        chatPreview: '(กดอัดคลิปทันพอดี! เตรียมส่งเข้าชิงมีมแห่งปี 🎨🎬)',
        weights: { creative: 2, vod: 1 },
        stats: { chaos: 8, stealth: 8 }
      },
      {
        label: 'พิมพ์โอ๋ปลอบใจ "ไม่เป็นไรนะไมเนอร์ โก๊ะๆ แบบนี้แหละน่ารักดีออก 🐻💖"',
        chatPreview: 'ไม่เป็นไรนะไมเนอร์ โก๊ะๆ แบบนี้แหละน่ารักดีออก 🐻💖',
        weights: { supporter: 2 },
        stats: { support: 18 }
      }
    ]
  },
  {
    id: 4,
    timeLabel: '🕘 20:50 น. • ด่านที่ 4 / 10',
    sceneBadge: '💕 ซีนหวานน้ำตาลขึ้น!',
    title: 'ซีนหวานกลางไลฟ์! ไมเนอร์เจอกับเฮียลี บรรยากาศชมพูเต็มจอ',
    speech: '“งื้อออ อย่าแซวกันสิแชท แค่คุยกันเฉยๆ เองนะะะ 😳💕”',
    narrator: 'ในเกมไมเนอร์กับเฮียลีกำลังคุยกันมุ้งมิ้ง จนมดแทบขึ้นจอ คุณทำยังไง?',
    chats: [
      { name: 'Ship99', color: 'text-pink-600', text: 'เรือแล่นแล้วววว หวานตัดขา!! 🚢💕' },
      { name: 'DuckFan', color: 'text-amber-600', text: 'เฮียลีมาแล้ววว ยิ้มแก้มแตกเลยนะไมเนอร์' },
      { name: 'ChibiArt', color: 'text-purple-600', text: 'น่ารักเกินปุยมุ้ยยย 🥺' }
    ],
    choices: [
      {
        label: 'พิมพ์ชงสุดแรงเกิด! "เรือแล่นแล้ววว! หวานตัดขา! ขอมดขึ้นจอหน่อย!"',
        chatPreview: 'เรือแล่นแล้ววว! หวานตัดขา! ขอมดขึ้นจอหน่อย! 🚢💕',
        weights: { captain: 2 },
        stats: { support: 16, speed: 10 }
      },
      {
        label: 'รีบกดอัดหน้าจอ! ซีนนี้ต้องตัดคลิปใส่เพลงหวานๆ ลง TikTok แจกเพื่อนๆ',
        chatPreview: '(อัดหน้าจอเรียบร้อย ซีนนี้ต้องใส่เพลงหวานลง TikTok! 🎬💕)',
        weights: { creative: 2, captain: 1 },
        stats: { support: 12, stealth: 6 }
      },
      {
        label: 'นั่งยิ้มเขินจิกหมอนอยู่หน้าจอคนเดียวแบบเงียบๆ ฟินมาก',
        chatPreview: '(นั่งยิ้มเขินจิกหมอนอยู่คนเดียวเงียบๆ ฟินมาก 😳)',
        weights: { lurker: 2, captain: 1 },
        stats: { stealth: 18, support: 10 }
      },
      {
        label: 'พิมพ์แซวขำๆ "อุ๊ยยย ไมเนอร์เขินจนหูแดงแล้วนะนั่น 5555"',
        chatPreview: 'อุ๊ยยย ไมเนอร์เขินจนหูแดงแล้วนะนั่น 5555 😂',
        weights: { laugher: 2, troublemaker: 1 },
        stats: { chaos: 14, support: 6 }
      }
    ]
  },
  {
    id: 5,
    timeLabel: '🕘 21:05 น. • ด่านที่ 5 / 10',
    sceneBadge: '🍜 ครบ 1 ชั่วโมง!',
    title: 'ผ่านไป 1 ชั่วโมงเป๊ะ! ไมเนอร์หยิบของกินมากินกลางไลฟ์อีกแล้ว',
    speech: '“แฮะๆ ทุกคนนน หิวอีกแล้วอะ ขอกินคำนึงนะ แป๊บเดียวจริงๆ 🍜”',
    narrator: 'เพิ่งกินไปเมื่อชั่วโมงที่แล้ว เผลอแป๊บเดียวไมเนอร์หยิบของกินมากินหน้ากล้องอีกรอบ!',
    chats: [
      { name: 'Koko34', color: 'text-emerald-600', text: 'กินอีกแล้วหรอครับ 55555 🐻' },
      { name: 'WAKUB', color: 'text-pink-600', text: 'ตรงเวลาเป๊ะทุกชั่วโมงเลยนะ!' },
      { name: 'Sushi99', color: 'text-sky-600', text: 'เห็นแล้วหิวตามเลยเนี่ยย 🍜' }
    ],
    choices: [
      {
        label: 'แซวทันที "ครบ 1 ชั่วโมงเป๊ะเลยนะครับ นาฬิกาปลุกท้องทำงานอีกแล้ว 555"',
        chatPreview: 'ครบ 1 ชั่วโมงเป๊ะเลยนะครับ นาฬิกาปลุกท้องทำงานอีกแล้ว 555 🍜',
        weights: { troublemaker: 2 },
        stats: { chaos: 18, speed: 8 }
      },
      {
        label: 'ปาโดเนทแซวให้เสียงเด้งกลางไลฟ์ "กินเก่งขนาดนี้ เดี๋ยวแก้มกลมเป็นลูกหมีจริงๆ นะ!"',
        chatPreview: '💸 [โดเนท] กินเก่งขนาดนี้ เดี๋ยวแก้มกลมเป็นลูกหมีจริงๆ นะ! 🐻',
        weights: { donator: 2 },
        stats: { chaos: 14, support: 8 }
      },
      {
        label: 'พิมพ์เอ็นดู "กินให้อร่อยนะครับไมเนอร์ กินเยอะๆ แชทชอบดู 💖"',
        chatPreview: 'กินให้อร่อยนะครับไมเนอร์ กินเยอะๆ แชทชอบดู 💖',
        weights: { supporter: 2, veteran: 1 },
        stats: { support: 18 }
      },
      {
        label: 'ขำลั่นแล้วเดินไปต้มมาม่า/หยิบขนมมากินหน้าจอเป็นเพื่อนด้วยเลย 555',
        chatPreview: '(ขำลั่นแล้วเดินไปต้มมาม่ากินหน้าจอเป็นเพื่อนด้วยเลย 555 🍜)',
        weights: { laugher: 2, lurker: 1 },
        stats: { stealth: 12, chaos: 6 }
      }
    ]
  },
  {
    id: 6,
    timeLabel: '🕤 21:40 น. • ด่านที่ 6 / 10',
    sceneBadge: '🎵 พักเบรกเปิดเพลงคลอ',
    title: 'ไมเนอร์พักเบรกเปิดเพลงคลอเบาๆ แล้วชวนแชทคุยเรื่อยเปื่อย',
    speech: '“พักสายตากันแป๊บนึงนะทุกคน ฟังเพลงคลอไปคุยกันไป ชิลๆ เนอะ 🎵✨”',
    narrator: 'ช่วงเวลาสบายๆ กลางไลฟ์ เสียงเพลงเพราะๆ คลอเบาๆ คุณกำลังทำอะไรอยู่?',
    chats: [
      { name: 'SafeZone', color: 'text-purple-600', text: 'เพลงเพราะมากครับ ช่วงนี้เหมือนเซฟโซนเลย 🎵' },
      { name: 'DrawBear', color: 'text-pink-600', text: 'กำลังวาดรูปให้ไมเนอร์ไปด้วยเลยครับ 🎨' },
      { name: 'FastHand', color: 'text-amber-600', text: 'ไมเนอร์ชอบเพลงแนวไหนครับช่วงนี้?' }
    ],
    choices: [
      {
        label: 'เปิดฟังเพลงคลอเพลินๆ นั่งพักสายตาเงียบๆ รู้สึกเป็นเซฟโซนมาก',
        chatPreview: '(เปิดฟังเพลงคลอเพลินๆ พักสายตาเงียบๆ สบายใจจัง 🎵👀)',
        weights: { lurker: 2, supporter: 1 },
        stats: { stealth: 18, support: 8 }
      },
      {
        label: 'นั่งวาดรูปแฟนอาร์ต / แต่งมีมส่งให้ไมเนอร์ไปด้วยระหว่างฟังเพลง',
        chatPreview: '(นั่งวาดรูป/แต่งมีมไปด้วยระหว่างฟังเพลงเพลินๆ 🎨✨)',
        weights: { creative: 2 },
        stats: { stealth: 8, support: 10 }
      },
      {
        label: 'พิมพ์ตอบคำถามไมเนอร์ไวกว่าใครเพื่อน ชงเรื่องคุยต่อไม่ให้แชทเงียบ!',
        chatPreview: 'เพลงนี้เข้ากับคืนนี้สุดๆ เลยครับ! ช่วงนี้ชอบฟังแนวไหนอีกครับ ⚡',
        weights: { speedster: 2 },
        stats: { speed: 18, support: 8 }
      },
      {
        label: 'พิมพ์ปั่นชวนแชทเล่นมุกแกล้งไมเนอร์จนไมเนอร์หันมามองค้อน 555',
        chatPreview: 'แชทครับ รวมพลังแซวไมเนอร์กันหน่อย 555 😈',
        weights: { troublemaker: 2, laugher: 1 },
        stats: { chaos: 18, speed: 8 }
      }
    ]
  },
  {
    id: 7,
    timeLabel: '🕙 22:15 น. • ด่านที่ 7 / 10',
    sceneBadge: '🚨 ดราม่าแชทเข้า!',
    title: 'จู่ๆ มีคนโผล่มา "สปอยล์ / รำ" กลางแชทตอนกำลังอิน!',
    speech: '“เอ๊ะ เดี๋ยวนะทุกคน อย่าเพิ่งสปอยล์กันสิ ไมเนอร์อยากเล่นเองน้า 🥺”',
    narrator: 'กำลังลุ้นสตอรี่ RP สุดๆ จู่ๆ มีคนพิมพ์สปอยล์เหตุการณ์ล่วงหน้า + รำใส่ไม่หยุด คุณจะทำยังไง?',
    chats: [
      { name: 'Random99', color: 'text-rose-500', text: 'เดี๋ยวอีก 5 นาทีคนนั้นจะมาดักรอตรง...' },
      { name: 'ChatGuard', color: 'text-emerald-600', text: 'อย่าสปอยล์ครับบบ!! 🚫' },
      { name: 'ModTeam', color: 'text-sky-600', text: 'กำลังจัดการให้นะครับ ใจเย็นๆ' }
    ],
    choices: [
      {
        label: 'พิมพ์ช่วยเตือนสติทันที "อย่าสปอยล์ครับ ปล่อยให้ไมเนอร์เล่นเองนะ!"',
        chatPreview: 'อย่าสปอยล์ครับ ปล่อยให้ไมเนอร์เล่นเองนะ! 🛡️',
        weights: { veteran: 2, supporter: 1 },
        stats: { support: 14, speed: 10 }
      },
      {
        label: 'รัวสแปมอีโมจิ/หัวใจเต็มแชท ดันข้อความสปอยล์ให้หลุดจอไปให้ไวที่สุด!',
        chatPreview: '💖🐻✨💖🐻✨💖🐻✨ (ดันแชทกลบสปอยล์ไวที่สุด!)',
        weights: { speedster: 2 },
        stats: { speed: 20, support: 10 }
      },
      {
        label: 'พิมพ์ดักคอติดตลก "Mod ครับ ขอบินฟรี 1 ที่ให้คนข้างบนหน่อย 555"',
        chatPreview: 'Mod ครับ ขอบินฟรี 1 ที่ให้คนข้างบนหน่อย 555 ✈️',
        weights: { laugher: 2 },
        stats: { chaos: 14, speed: 8 }
      },
      {
        label: 'แซวปั่นใส่คนสปอยล์แบบขำๆ "ใจเย็นครับพี่ อย่าเพิ่งเฉลยตอนจบสิ 555"',
        chatPreview: 'ใจเย็นครับพี่ อย่าเพิ่งเฉลยตอนจบสิ 555 😈',
        weights: { troublemaker: 2 },
        stats: { chaos: 16, speed: 8 }
      }
    ]
  },
  {
    id: 8,
    timeLabel: '🕚 23:05 น. • ด่านที่ 8 / 10',
    sceneBadge: '📱 มีพิรุธ!!',
    title: 'ไมเนอร์หยิบมือถือขึ้นมาอ่าน แล้วยิ้มกริ่ม... ก่อนบอกว่า "เดี๋ยวลงไลฟ์ก่อนนะ"',
    speech: '“อุ๊ย... เอ้อ ทุกคน เดี๋ยววันนี้ไมเนอร์ขอลงไลฟ์ก่อนน้าา ไว้เจอกันพรุ่งนี้ 😊📱”',
    narrator: 'รอยยิ้มนี้... ชาวแชททั้งห้องรู้ทันทันทีว่าใครทักมา!! คุณจะแซวว่ายังไง?',
    chats: [
      { name: 'Captain99', color: 'text-pink-600', text: 'อ้าววว ยิ้มแบบนี้รู้เลยนะะะ 🐥😏' },
      { name: 'LuvtownOG', color: 'text-purple-600', text: 'ตำนานบิดมาอีกแล้ววว 5555' },
      { name: 'ClipMaker', color: 'text-rose-500', text: 'อัดหน้าจอทันพอดี!! 🎬' }
    ],
    choices: [
      {
        label: 'แซวทันที! "อ๋อออ เป็ดทักมาตามแล้วใช่ไหมมม ยิ้มมีพิรุธขนาดนี้รู้เลยนะะะ 🐥😏"',
        chatPreview: 'อ๋อออ เป็ดทักมาตามแล้วใช่ไหมมม ยิ้มมีพิรุธขนาดนี้รู้เลยนะะะ 🐥😏',
        weights: { captain: 2 },
        stats: { chaos: 14, support: 14 }
      },
      {
        label: 'ปาโดเนทส่งท้าย "รับทราบครับ กัปตันเป็ดเรียกตัวแล้ว เชิญลงไลฟ์ได้เลย! 💸"',
        chatPreview: '💸 [โดเนท] รับทราบครับ กัปตันเป็ดเรียกตัวแล้ว เชิญลงไลฟ์ได้เลย!',
        weights: { donator: 2, captain: 1 },
        stats: { chaos: 10, support: 14 }
      },
      {
        label: 'พิมพ์แซวทันควันใน 0.1 วิ "จับได้แล้ววว!! พิมพ์ตอบมือถือไวกว่าแชทอีกนะ!"',
        chatPreview: 'จับได้แล้ววว!! พิมพ์ตอบมือถือไวกว่าแชทอีกนะ! ⚡',
        weights: { speedster: 2 },
        stats: { speed: 18, chaos: 10 }
      },
      {
        label: 'เข้าใจเลย ปล่อยไปพักเถอะ เดี๋ยวพรุ่งนี้ค่อยไปตามเก็บคลิปตัดช็อตยิ้มนี้ใน TikTok!',
        chatPreview: 'ไปพักเถอะครับ เดี๋ยวพรุ่งนี้ตามดูคลิปตัดช็อตยิ้มใน TikTok นะ 🎬💖',
        weights: { vod: 2, supporter: 1 },
        stats: { stealth: 12, support: 12 }
      }
    ]
  },
  {
    id: 9,
    timeLabel: '🕚 23:15 น. • ด่านที่ 9 / 10',
    sceneBadge: '🐻 ปิดสตรีมคืนนี้',
    title: 'ช่วงบอกลาปิดสตรีมคืนนี้ ประโยคสุดท้ายที่คุณฝากไว้ (หรือคิดในใจ) คือ?',
    speech: '“ขอบคุณทุกคนที่มาอยู่ด้วยกันคืนนี้นะครับ ฝันดีน้าาา เจอกันไลฟ์หน้า บ๊ายบายยย 💖🐻”',
    narrator: 'หน้าจอไลฟ์กำลังจะดับลง ประโยคสุดท้ายของคุณก่อนจบค่ำคืนนี้คือ...',
    chats: [
      { name: 'SweetBear', color: 'text-pink-600', text: 'ฝันดีค้าบบบไมเนอร์ 💖' },
      { name: 'Ship99', color: 'text-rose-500', text: 'ไปหวานกับเฮียลีต่อได้เลยครับ 🐻❤️🐥' },
      { name: 'MeeFan99', color: 'text-purple-600', text: 'เจอกันพรุ่งนี้ครับ ห้ามบิดนะ 555' }
    ],
    choices: [
      {
        label: '"ฝันดีนะไมเนอร์ ขอบคุณที่มาสร้างความสุขให้กันคืนนี้ครับ 💖"',
        chatPreview: 'ฝันดีนะไมเนอร์ ขอบคุณที่มาสร้างความสุขให้กันคืนนี้ครับ 💖',
        weights: { supporter: 2 },
        stats: { support: 18 }
      },
      {
        label: '"ฝันดีครับ อย่าลืมไปหวานกับเฮียลีต่อนะะะ 🐻❤️🐥"',
        chatPreview: 'ฝันดีครับ อย่าลืมไปหวานกับเฮียลีต่อนะะะ 🐻❤️🐥',
        weights: { captain: 2 },
        stats: { support: 16, chaos: 6 }
      },
      {
        label: '"เจอกันไลฟ์หน้าครับ ห้ามบิดนะ รู้ทันหมดแล้ว! 5555"',
        chatPreview: 'เจอกันไลฟ์หน้าครับ ห้ามบิดนะ รู้ทันหมดแล้ว! 5555 👑',
        weights: { veteran: 2 },
        stats: { chaos: 12, speed: 10 }
      },
      {
        label: 'กดปิดจอเงียบๆ ยิ้มมุมปาก แล้วรอไถคลิปไฮไลต์ใน TikTok พรุ่งนี้',
        chatPreview: '(ปิดจอเงียบๆ ยิ้มมุมปาก รอไถ TikTok พรุ่งนี้ 🎬👀)',
        weights: { vod: 2, lurker: 1 },
        stats: { stealth: 16 }
      }
    ]
  },
  {
    id: 10,
    timeLabel: '☀️ 09:00 น. (เช้าวันถัดมา) • ด่านที่ 10 / 10',
    sceneBadge: '🎬 ฟีด TikTok ยามเช้า',
    title: 'ตื่นเช้ามาเปิด TikTok เจอคลิปตัดจากไลฟ์เมื่อคืนเด้งเต็มฟีด!',
    speech: '“ตื่นกันหรือยังงง เมื่อคืนสนุกมากเลย ขอบคุณทุกคนที่ตัดคลิปน่ารักๆ ให้น้าาา 💕”',
    narrator: 'เช้าวันใหม่เปิดมือถือมาเจอคลิปไฮไลต์เมื่อคืนเต็มหน้าฟีด คุณทำอะไรเป็นสิ่งแรก?',
    chats: [
      { name: 'TikTokFan', color: 'text-sky-600', text: 'ดูสดแล้วก็ยังมาไถดูซ้ำอีกครับ 555 🎬' },
      { name: 'EditPro', color: 'text-fuchsia-600', text: 'คลิปที่ผมตัดเองขึ้นฟีดแล้ววว 🎨' },
      { name: 'Ship99', color: 'text-pink-600', text: 'แชร์ซีนหวานให้เพื่อนดูวนไป!' }
    ],
    choices: [
      {
        label: 'กดไลก์แล้วไถดูวนซ้ำทุกคลิป! ดูสดแล้วก็ยังชอบดูย้อนหลังเก็บตกอีก',
        chatPreview: '(กดไลก์ไถดูวนซ้ำทุกคลิป เก็บตกทุกช็อตเด็ด! 🎬)',
        weights: { vod: 2 },
        stats: { stealth: 14, support: 10 }
      },
      {
        label: 'ภูมิใจสุดๆ เพราะคลิปนั้นฉันเป็นคนตัด / ส่งมีมเข้าชิงเองแหละ!',
        chatPreview: 'ภูมิใจสุดๆ คลิปที่ตัดเมื่อคืนขึ้นฟีดแล้ว! 🎨✨',
        weights: { creative: 2 },
        stats: { chaos: 8, support: 12 }
      },
      {
        label: 'รีบกดแชร์คลิปซีนหวานไมเนอร์-เฮียลีให้เพื่อนดู "ดูความหวานคู่นี้สิแก!!"',
        chatPreview: 'ส่งต่อความหวานเรือไมเนอร์-เฮียลีให้เพื่อนทั้งแก๊ง! 🚢💕',
        weights: { captain: 2 },
        stats: { support: 16, speed: 8 }
      },
      {
        label: 'เข้าไปคอมเมนต์เล่าบริบทในคลิปให้คนดูหน้าใหม่เข้าใจตำนานช่องนี้!',
        chatPreview: 'ขออนุญาตเล่าตำนานช่องนี้ให้คนมาใหม่ฟังนะครับ 👑',
        weights: { veteran: 2 },
        stats: { support: 14, speed: 8 }
      }
    ]
  }
];

const SPECIALTY_PERSONAS = new Set<PersonaId>([
  'donator',
  'creative',
  'vod',
  'captain',
  'troublemaker',
  'lurker'
]);

export function calculatePersonaResult(selectedIndices: number[]): {
  persona: PersonaDef;
  stats: PersonaStatAxes;
} {
  const allIds: PersonaId[] = [
    'troublemaker',
    'lurker',
    'captain',
    'supporter',
    'speedster',
    'laugher',
    'donator',
    'vod',
    'creative',
    'veteran'
  ];

  const scores: Record<PersonaId, number> = {
    troublemaker: 0,
    lurker: 0,
    captain: 0,
    supporter: 0,
    speedster: 0,
    laugher: 0,
    donator: 0,
    vod: 0,
    creative: 0,
    veteran: 0
  };

  const primaryHits: Record<PersonaId, number> = {
    troublemaker: 0,
    lurker: 0,
    captain: 0,
    supporter: 0,
    speedster: 0,
    laugher: 0,
    donator: 0,
    vod: 0,
    creative: 0,
    veteran: 0
  };

  const rawStats: PersonaStatAxes = {
    chaos: 16,
    support: 18,
    stealth: 14,
    speed: 16
  };

  selectedIndices.forEach((choiceIdx, stageIdx) => {
    const stage = PERSONA_STAGES[stageIdx];
    const choice = stage?.choices[choiceIdx];
    if (!choice) return;

    for (const [pid, pts] of Object.entries(choice.weights)) {
      const id = pid as PersonaId;
      const val = pts ?? 0;
      scores[id] += val;
      if (val >= 2) primaryHits[id] += 1;
    }
    rawStats.chaos += choice.stats.chaos ?? 0;
    rawStats.support += choice.stats.support ?? 0;
    rawStats.stealth += choice.stats.stealth ?? 0;
    rawStats.speed += choice.stats.speed ?? 0;
  });

  // Specialty Combo Bonus (+25%) when player consistently picks 2+ primary choices of a specialty persona
  const finalScore = (id: PersonaId) => {
    let s = scores[id];
    if (SPECIALTY_PERSONAS.has(id) && primaryHits[id] >= 2) {
      s *= 1.25;
    }
    return s;
  };

  let bestScore = -1;
  let tiedBest: PersonaId[] = [];
  for (const id of allIds) {
    const s = finalScore(id);
    if (s > bestScore + 0.01) {
      bestScore = s;
      tiedBest = [id];
    } else if (Math.abs(s - bestScore) <= 0.01) {
      tiedBest.push(id);
    }
  }

  // Fair deterministic tie-breaker based on the player's unique 10-choice pattern
  const patternHash = selectedIndices.reduce((acc, c, i) => acc * 7 + (c + 1) * (i + 3), 17);
  const bestId: PersonaId =
    tiedBest.length > 0 ? tiedBest[patternHash % tiedBest.length] : 'supporter';

  const clampPct = (v: number) => Math.max(12, Math.min(99, Math.round(v)));

  return {
    persona: PERSONAS[bestId],
    stats: {
      chaos: clampPct(rawStats.chaos),
      support: clampPct(rawStats.support),
      stealth: clampPct(rawStats.stealth),
      speed: clampPct(rawStats.speed)
    }
  };
}
