'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Gamepad2,
  HelpCircle,
  Sparkles,
  Trophy,
  X
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { playClick } from '@/lib/sfx';

interface UserGuideModalProps {
  open: boolean;
  onClose: () => void;
}

type GuideTab = 'start' | 'quiz' | 'achievements' | 'faq';

const ACTIVITIES = [
  {
    emoji: '🎮',
    title: 'Live Quiz สดๆ',
    desc: 'แข่งตอบคำถามกับชาวแชทแบบเรียลไทม์ ตอบไวได้คะแนนคูณเพิ่ม!',
    href: '/quiz'
  },
  {
    emoji: '💌',
    title: 'Message Wall',
    desc: 'ฝากความในใจให้ MeekorMeekor เลือกธีมการ์ดได้ 9 สี และกดใจให้เพื่อนได้',
    href: '/wall'
  },
  {
    emoji: '🎨',
    title: 'กระดานวาดรูป',
    desc: 'วาดแฟนอาร์ตหรือรูปน่ารักๆ ส่งขึ้นบอร์ดให้ชาวแชทและพี่ไมเนอร์ดู',
    href: '/doodle'
  },
  {
    emoji: '🎭',
    title: 'คุณคือชาวแชทสายไหน?',
    desc: 'เกมจำลอง 1 คืนในไลฟ์ ค้นหาฉายาชาวแชทพร้อมการ์ดเรดาร์ค่าพลังเซฟแชร์ได้',
    href: '/persona'
  },
  {
    emoji: '🎫',
    title: 'การ์ดที่ระลึก VIP 2026',
    desc: 'สุ่มการ์ดโฮโลแกรม 3D พลิกดูด้านหลังได้ ขูดข้อความลับ และติดป้ายฉายาได้',
    href: '/card'
  },
  {
    emoji: '💕',
    title: 'Relationship (หมี & เป็ด)',
    desc: 'ดูไทม์ไลน์ความทรงจำของ Minor & Lee กดส่งหัวใจ และฝากคำอวยพรให้คู่นี้',
    href: '/relationship'
  },
  {
    emoji: '📸',
    title: 'แกลเลอรี & คลิป TikTok แห่งปี',
    desc: 'เสนอภาพ/คลิปฮาๆ และกดหัวใจโหวตหาอันดับ #1 แห่งปี',
    href: '/clips'
  },
  {
    emoji: '🎤',
    title: 'Q&A & โหวตชุมชน',
    desc: 'ร่วมตอบคำถามและโหวตหัวข้อสนุกๆ ประจำปี 2026',
    href: '/qa'
  }
];

const FAQS = [
  {
    q: 'ปิดเว็บหรือปิดคอมเปิดใหม่ ชื่อกับข้อมูลจะหายไหม?',
    a: 'ไม่หายครับ! ระบบจำชื่อเล่นของคุณไว้ในเครื่องอัตโนมัติ (ยกเว้นกรณีที่คุณกดออกจากระบบ, ล้าง Site Data ของเบราว์เซอร์ หรือเข้าผ่านโหมด Incognito)'
  },
  {
    q: 'ส่งรูปภาพหรือคลิป TikTok ไปแล้ว ทำไมยังไม่ขึ้นหน้าเว็บทันที?',
    a: 'รูปภาพและคลิปที่ชาวแชทส่งมาจะเข้าคิวให้แอดมินตรวจอนุมัติก่อนครับ เพื่อป้องกันลิงก์เสียหรือภาพไม่เหมาะสม พอแอดมินกดอนุมัติก็จะขึ้นหน้าเว็บทันที'
  },
  {
    q: 'อยากเซฟการ์ด VIP หรือการ์ดทายสายชาวแชทเก็บไว้ทำยังไง?',
    a: 'กดปุ่ม "บันทึกการ์ดเป็นรูป (PNG)" ใต้การ์ดได้เลยครับ ระบบจะดาวน์โหลดไฟล์รูปภาพคมชัดลงเครื่องให้ทันที'
  },
  {
    q: 'อยากเปลี่ยนชื่อเล่นที่ตั้งไว้ทำยังไง?',
    a: 'กลับไปที่หน้าแรก (หน้าหลัก) แล้วกดปุ่ม "เปลี่ยนชื่อ" หรือออกจากระบบตรงกล่องชื่อของคุณด้านบนได้เลยครับ'
  }
];

export function UserGuideModal({ open, onClose }: UserGuideModalProps) {
  const { openAchievementModal } = useApp();
  const [tab, setTab] = useState<GuideTab>('start');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-meekor-ink/45 p-3 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-pink-200 bg-gradient-to-b from-white via-[#FFF7FA] to-pink-50/90 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-pink-100 bg-white/95 px-5 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-400 to-rose-400 text-white shadow-sm">
                <BookOpen className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold text-pink-700 sm:text-xl">
                  คู่มือการใช้งานเว็บ MeekorMeekor 2026
                </h2>
                <p className="text-xs text-meekor-ink/60">
                  แนะนำวิธีเล่นทุกกิจกรรมแบบเข้าใจง่ายสำหรับชาวแชททุกคน
                </p>
              </div>
            </div>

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

          {/* Tabs */}
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {(
              [
                ['start', 'เริ่มต้น & กิจกรรม', Sparkles],
                ['quiz', 'วิธีเล่น Live Quiz', Gamepad2],
                ['achievements', 'สมุดความสำเร็จ', Trophy],
                ['faq', 'คำถามพบบ่อย', HelpCircle]
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  playClick();
                  setTab(key);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === key
                    ? 'bg-pink-500 text-white shadow-sm'
                    : 'border border-pink-200 bg-white text-meekor-ink/75 hover:bg-pink-50 hover:text-pink-700'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {tab === 'start' && (
            <>
              <div className="rounded-2xl border border-pink-200 bg-white/90 p-4">
                <p className="text-xs font-bold text-pink-700">✨ เริ่มต้นง่ายๆ ใน 10 วินาที</p>
                <ol className="mt-2 space-y-1.5 text-xs text-meekor-ink/80 list-decimal list-inside">
                  <li>
                    <strong>ตั้งชื่อเล่น (Display Name)</strong> — ไม่ต้องสมัครสมาชิกหรือใช้รหัสผ่าน แค่พิมพ์ชื่อที่ใช้ในแชทก็เล่นได้ทุกอย่างทันที
                  </li>
                  <li>
                    <strong>เลือกกิจกรรมที่อยากเล่น</strong> จากหน้าแรกหรือแถบเมนูด้านบน (ในมือถือเลื่อนแถบเมนูแนวนอนได้)
                  </li>
                  <li>
                    <strong>สะสมเหรียญตราความสำเร็จ</strong> — ทุกครั้งที่ร่วมสนุก ระบบจะเก็บความคืบหน้าให้ในสมุด <strong>🏆 สมุดความสำเร็จ</strong> อัตโนมัติ
                  </li>
                </ol>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {ACTIVITIES.map((act) => (
                  <Link
                    key={act.href + act.title}
                    href={act.href}
                    onClick={() => {
                      playClick();
                      onClose();
                    }}
                    className="group flex items-start justify-between gap-2 rounded-2xl border border-pink-100 bg-white/90 p-3.5 transition hover:border-pink-300 hover:bg-pink-50/60"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-meekor-ink group-hover:text-pink-700">
                        {act.emoji} {act.title}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-meekor-ink/65">
                        {act.desc}
                      </p>
                    </div>
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-pink-400 transition group-hover:translate-x-0.5" />
                  </Link>
                ))}
              </div>
            </>
          )}

          {tab === 'quiz' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-pink-200 bg-white/90 p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-pink-700">
                  🎮 ขั้นตอนร่วมสนุก Live Quiz ระหว่างไลฟ์
                </h3>
                <ol className="space-y-2 text-xs leading-relaxed text-meekor-ink/80 list-decimal list-inside">
                  <li>
                    เมื่อพี่ไมเนอร์เปิดห้อง Quiz จะมี <strong>แบนเนอร์สีชมพูสดด้านบนสุดของหน้าแรก</strong> หรือกดเข้าเมนู <strong>Live Quiz</strong> ได้ทันที
                  </li>
                  <li>
                    กดปุ่ม <strong>เข้าร่วมห้อง (Join)</strong> — หากห้องนั้นตั้งรหัส PIN ให้ดูเลข 4 หลักบนหน้าจอไลฟ์แล้วกรอกเพื่อเข้าห้อง
                  </li>
                  <li>
                    <strong>ข้อแบบตัวเลือก (A/B/C/D):</strong> ตอบถูกและยิ่งกดตอบไว จะได้โบนัสคะแนนเพิ่ม และถ้าตอบถูกติดกันหลายข้อจะมี <strong>Streak</strong> โชว์ด้วย!
                  </li>
                  <li>
                    <strong>ข้อแบบพิมพ์ตอบ (Open Text):</strong> พิมพ์คำตอบสั้นๆ แล้วกดส่งภายในเวลาที่กำหนด เพื่อรอพี่ไมเนอร์ตรวจเฉลยสดบนหน้าจอ
                  </li>
                  <li>
                    จบเกมระบบจะประกาศอันดับ <strong>Top 3 บน Podium</strong> และบันทึกประวัติให้ปลดล็อกเหรียญตราความสำเร็จอัตโนมัติ
                  </li>
                </ol>
              </div>

              <div className="flex justify-end">
                <Link
                  href="/quiz"
                  onClick={() => {
                    playClick();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105"
                >
                  ไปหน้า Live Quiz <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}

          {tab === 'achievements' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/80 via-white to-pink-50/80 p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-amber-800">
                  🏆 ระบบสมุดสะสมความสำเร็จ 2026 (16 เหรียญตรา)
                </h3>
                <p className="text-xs leading-relaxed text-meekor-ink/75">
                  กดปุ่ม <strong>🏆 X/16</strong> บนแถบด้านบนได้จากทุกหน้า เพื่อเช็คความคืบหน้าและปลดล็อกภาพเหรียญตรา Chibi สุดน่ารักให้ครบทั้ง 4 ระดับ:
                </p>
                <div className="grid gap-2 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-emerald-200 bg-white/90 p-3">
                    <p className="font-bold text-emerald-700">🟢 ระดับง่าย (6 เหรียญ)</p>
                    <p className="mt-0.5 text-[11px] text-meekor-ink/65">
                      ปลดได้ทันทีแค่ลองร่วมสนุก เช่น เขียน Wall, วาดรูป, ทายสายแชท, กดหัวใจให้เพื่อน
                    </p>
                  </div>
                  <div className="rounded-xl border border-sky-200 bg-white/90 p-3">
                    <p className="font-bold text-sky-700">🔵 ระดับปานกลาง (4 เหรียญ)</p>
                    <p className="mt-0.5 text-[11px] text-meekor-ink/65">
                      ร่วม Q&A, ส่งภาพ/คลิปผ่านอนุมัติ, ส่งหัวใจให้คู่หมี-เป็ดครบ 50 ดวง, เล่น Live Quiz
                    </p>
                  </div>
                  <div className="rounded-xl border border-purple-200 bg-white/90 p-3">
                    <p className="font-bold text-purple-700">🟣 ระดับยาก & ไวรัล (4 เหรียญ)</p>
                    <p className="mt-0.5 text-[11px] text-meekor-ink/65">
                      ข้อความ/คลิป/ภาพได้ยอดหัวใจสูงระดับไวรัล, กดใจให้เพื่อนครบ 10 ชิ้น หรือติด Top 3 Quiz
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-300 bg-white/90 p-3">
                    <p className="font-bold text-amber-800">🌟 ระดับลับ / ตำนาน (2 เหรียญ)</p>
                    <p className="mt-0.5 text-[11px] text-meekor-ink/65">
                      ซ่อนเป็น ??? ให้ลุ้นค้นหาเอง! แสดง % ของชาวแชททั้งเว็บที่ปลดได้ด้วย
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    onClose();
                    openAchievementModal();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-pink-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105"
                >
                  <Trophy className="h-3.5 w-3.5" /> เปิดสมุดสะสมความสำเร็จเลย
                </button>
              </div>
            </div>
          )}

          {tab === 'faq' && (
            <div className="space-y-2.5">
              {FAQS.map((item) => (
                <div
                  key={item.q}
                  className="rounded-2xl border border-pink-100 bg-white/90 p-4"
                >
                  <p className="text-xs font-bold text-pink-700 sm:text-sm">Q: {item.q}</p>
                  <p className="mt-1 text-xs leading-relaxed text-meekor-ink/75">{item.a}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
