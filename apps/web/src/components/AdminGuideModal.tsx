'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Gamepad2,
  Shield,
  ShieldCheck,
  Tv,
  X
} from 'lucide-react';
import { playClick } from '@/lib/sfx';

interface AdminGuideModalProps {
  open: boolean;
  onClose: () => void;
}

type AdminGuideTab = 'quiz' | 'obs' | 'moderation' | 'roles';

const OBS_STAGES = [
  {
    path: '/stage/quiz',
    name: 'OBS: Quiz Stage',
    desc: 'หน้าจอแข่ง Live Quiz สดๆ (Lobby + PIN, คำถาม, กราฟคำตอบ, เฉลย, Podium Top 3)'
  },
  {
    path: '/stage/wall',
    name: 'OBS: Message Wall',
    desc: 'บอร์ดการ์ดคำอวยพร 30 ใบต่อจอ มีปุ่มสุ่มใบถัดไป (ยังไม่อ่าน) + ติ๊ก ✅ อ่านแล้ว'
  },
  {
    path: '/stage/qa',
    name: 'OBS: Q&A & Polls',
    desc: 'แสดงคำถามและกราฟโพลแบบเรียลไทม์ พร้อมโหมดขยายอ่านคำตอบกลางจอ'
  },
  {
    path: '/stage/doodle',
    name: 'OBS: กระดานวาดรูป',
    desc: 'โชว์ภาพวาดจากชาวแชท 16 ภาพต่อจอ คลิกขยายดูเต็มจอได้'
  },
  {
    path: '/stage/wheel',
    name: 'OBS: วงล้อสุ่มแจกรางวัล',
    desc: 'สุ่มรายชื่อผู้โชคดี เลือกกลุ่มได้ (ทั้งหมด / Wall / ผู้เล่น Quiz แยกตามรอบ)'
  },
  {
    path: '/stage/awards',
    name: 'OBS: ประกาศรางวัล Top 3',
    desc: 'เวทีเปิดผลโหวต Top 3 ทั้งแกลเลอรีและคลิป TikTok กดเปิดทีละอันดับ #3 → #2 → #1'
  },
  {
    path: '/stage/relationship',
    name: 'OBS: คำอวยพร Relationship',
    desc: 'บอร์ดคำอวยพรคู่รัก Minor & Lee 30 ใบต่อจอ พร้อมตัวนับหัวใจและสุ่มอ่านทีละใบ'
  }
];

export function AdminGuideModal({ open, onClose }: AdminGuideModalProps) {
  const [tab, setTab] = useState<AdminGuideTab>('quiz');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-meekor-ink/45 p-3 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-2 border-pink-200 bg-gradient-to-b from-white via-[#FFF7FA] to-pink-50/90 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-pink-100 bg-white/95 px-5 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 text-white shadow-sm">
                <BookOpen className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold text-pink-700 sm:text-xl">
                  📖 คู่มือคุมงานหลังบ้าน & OBS Stage (Admin Runbook)
                </h2>
                <p className="text-xs text-meekor-ink/60">
                  ขั้นตอนเปิด Live Quiz, ตั้งค่า OBS Browser Source, ตรวจอนุมัติ และการใช้ปุ่มรีเซ็ต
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
                ['quiz', '🎮 วิธีเปิด Live Quiz', Gamepad2],
                ['obs', '📺 คู่มือ OBS Stage (7 หน้า)', Tv],
                ['moderation', '🛡️ ตรวจอนุมัติ & วงล้อสุ่ม', ShieldCheck],
                ['roles', '🔐 สิทธิ์ Admin & รีเซ็ต', Shield]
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
          {tab === 'quiz' && (
            <div className="space-y-3.5">
              <div className="rounded-2xl border border-pink-200 bg-white/95 p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-pink-700">
                  ขั้นตอนคุม Live Quiz ตั้งแต่เปิดห้องจนจบเกม
                </h3>
                <ol className="space-y-2 text-xs leading-relaxed text-meekor-ink/85 list-decimal list-inside">
                  <li>
                    <strong>เตรียมชุดคำถาม:</strong> ไปที่ <strong>Live Quiz Control</strong> (`/admin/quiz`) เลือกชุดคำถามที่ต้องการ (เพิ่ม/แก้ไขข้อ หรือแนบรูปภาพได้ รองรับทั้งแบบ 4 ตัวเลือก, พิมพ์ตอบอัตโนมัติ และพิมพ์ตอบให้พี่ไมเนอร์ตรวจเอง <code>OPEN_JUDGE</code>)
                  </li>
                  <li>
                    <strong>เปิดหน้าจอ OBS:</strong> นำลิงก์ <code>/stage/quiz</code> ไปใส่ใน OBS Browser Source ขนาด <strong>1920×1080</strong> (หรือเปิดเต็มจอในอีกจอมอนิเตอร์)
                  </li>
                  <li>
                    <strong>กด "เปิดห้อง (LOBBY)":</strong> หน้าแรกของชาวแชทจะเด้งแบนเนอร์สีชมพูสด <em>LIVE QUIZ NOW</em> ทันที! (สามารถติ๊กเปิด/ปิดรหัส PIN 4 หลักได้ก่อนเปิดห้อง)
                  </li>
                  <li>
                    <strong>รันทีละข้อ:</strong> กด <strong>เริ่มคำถาม</strong> → รอหมดเวลา (หรือกดเฉลยทันทีเมื่อคนตอบครบ) → กด <strong>โชว์ Leaderboard</strong> → กด <strong>ข้อถัดไป</strong>
                  </li>
                  <li>
                    <strong>กรณีข้อแบบ Open-Judge:</strong> ระบบจะจัดกลุ่มคำตอบที่พิมพ์คล้ายกันให้โดยอัตโนมัติ แค่ติ๊กถูกหน้ากลุ่มคำตอบที่ให้ผ่าน แล้วกดยืนยันเฉลยเพื่อแจกคะแนน
                  </li>
                  <li>
                    <strong>จบเกม:</strong> เมื่อจบข้อสุดท้าย ระบบจะแสดง <strong>Podium Top 3</strong> บนหน้า Stage และบันทึกผลคะแนนรอบนั้นลงใน <strong>ประวัติ & สถิติกิจกรรม</strong> (`/admin/history`) เพื่อใช้สุ่มวงล้อเฉพาะรอบนั้นได้ด้วย!
                  </li>
                </ol>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  href="/admin/quiz"
                  onClick={() => {
                    playClick();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105"
                >
                  ไปหน้าคุม Live Quiz <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/stage/quiz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-pink-300 bg-white px-4 py-2 text-xs font-bold text-pink-700 hover:bg-pink-50"
                >
                  <Tv className="h-3.5 w-3.5" /> เปิด OBS: Quiz Stage
                </Link>
              </div>
            </div>
          )}

          {tab === 'obs' && (
            <div className="space-y-3.5">
              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-900">
                <strong>💡 ทิปตั้งค่า OBS:</strong> ใช้ <strong>Browser Source</strong> ขนาด <code>1920 × 1080</code> แล้วกดปุ่มคัดลอกลิงก์ 📋 จากหน้า Admin Dashboard ได้เลย — และเวลาแอดมินเปิดดูหน้า Wall / Q&A / วาดรูป / แกลเลอรี / คลิป / Relationship จะมีปุ่มลัด <strong>📺 เปิด OBS Stage</strong> อยู่มุมขวาบนให้กดเปิดได้ทันที (ชาวแชททั่วไปจะไม่เห็นปุ่มนี้)
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {OBS_STAGES.map((st) => (
                  <Link
                    key={st.path}
                    href={st.path}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start justify-between gap-2 rounded-2xl border border-pink-100 bg-white/95 p-3.5 transition hover:border-pink-300 hover:bg-pink-50/50"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-pink-700">
                        {st.name}{' '}
                        <span className="font-mono text-[10px] text-meekor-ink/45">{st.path}</span>
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-meekor-ink/70">
                        {st.desc}
                      </p>
                    </div>
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-pink-400 transition group-hover:translate-x-0.5" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {tab === 'moderation' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-pink-200 bg-white/95 p-4 space-y-2">
                <h3 className="text-sm font-bold text-pink-700">
                  1. ตรวจอนุมัติข้อความ Wall & Q&A (`/admin/moderation`)
                </h3>
                <p className="text-xs leading-relaxed text-meekor-ink/75">
                  แยกเป็น 2 แท็บชัดเจน (<strong>Message Wall</strong> และ <strong>Q&A & Polls</strong>) สามารถกดอนุมัติ ปักหมุด ซ่อน หรือลบได้ทันที หากเปิดสวิตช์ <em>Wall: อนุมัติข้อความอัตโนมัติ</em> ในหน้าแรก Admin ข้อความจะขึ้นบอร์ดทันทีโดยไม่ต้องรอกดอนุมัติ
                </p>
              </div>

              <div className="rounded-2xl border border-pink-200 bg-white/95 p-4 space-y-2">
                <h3 className="text-sm font-bold text-pink-700">
                  2. อนุมัติคลิป TikTok, แกลเลอรีภาพ & กระดานวาดรูป (`/admin/fun`)
                </h3>
                <p className="text-xs leading-relaxed text-meekor-ink/75">
                  แยกเป็น 3 แท็บพร้อม <strong>จุดสีแดงแจ้งเตือนจำนวนรออนุมัติ</strong> มีปุ่มพรีวิวคลิป TikTok ในตัวก่อนกดอนุมัติ และแอดมินสามารถเพิ่มคลิปหรืออัปโหลดรูปตรงจากหน้านี้ได้ทันที
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
                <h3 className="text-sm font-bold text-amber-800">
                  3. วงล้อสุ่มแจกรางวัล (`/stage/wheel`) & ประวัติกิจกรรม (`/admin/history`)
                </h3>
                <p className="text-xs leading-relaxed text-meekor-ink/75">
                  ในหน้าวงล้อสามารถเลือกกลุ่มรายชื่อได้ทั้ง <strong>ชาวแชททั้งหมด</strong>, <strong>คนที่เขียน Wall</strong>, หรือ <strong>ผู้เล่น Live Quiz แยกตามรอบที่จบไปแล้ว</strong> — ส่วนหน้า `/admin/history` ใช้ดูรายชื่อคนที่ออนไลน์อยู่ตอนนี้, ผล Quiz ย้อนหลัง, และกด <strong>Export CSV</strong> เก็บไว้ได้
                </p>
              </div>
            </div>
          )}

          {tab === 'roles' && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-pink-200 bg-white/95 p-4 space-y-1.5">
                  <p className="text-sm font-bold text-pink-700">🛡️ สิทธิ์ Admin ทั่วไป</p>
                  <ul className="space-y-1 text-xs text-meekor-ink/75 list-disc list-inside">
                    <li>คุม Live Quiz ทุกรอบ & เปิด OBS Stage ทุกหน้า</li>
                    <li>อนุมัติ / ซ่อน / ลบ Wall, Q&A, คลิป, ภาพ, วาดรูป</li>
                    <li>ดูประวัติกิจกรรม, รายชื่อผู้เล่น, แบนผู้เล่นเกรียน</li>
                    <li>เปิด/ปิดเมนูฟีเจอร์ทั่วไปแบบ Real-time</li>
                  </ul>
                </div>

                <div className="rounded-2xl border border-amber-300 bg-amber-50/60 p-4 space-y-1.5">
                  <p className="text-sm font-bold text-amber-800">👑 สิทธิ์ Super Admin</p>
                  <ul className="space-y-1 text-xs text-meekor-ink/75 list-disc list-inside">
                    <li>ทำได้ทุกอย่างของ Admin + แก้ไขหน้า <strong>Relationship</strong></li>
                    <li>เปิด/ปิดเมนู Relationship และจัดการคำอวยพรคู่รัก</li>
                    <li>ใช้งานปุ่ม <strong>Pre-Live Reset / ล้างรายชื่อทดสอบ</strong> (ต้องกดปุ่มแสดงโซนอันตราย + พิมพ์ <code>RESET</code> เพื่อกันเผลอกด)</li>
                  </ul>
                </div>
              </div>

              <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-xs leading-relaxed text-rose-900">
                <strong>⚠️ หมายเหตุเรื่อง Pre-Live Reset:</strong> ปุ่มล้างข้อมูลก่อนเริ่มไลฟ์จะเคลียร์เฉพาะรายชื่อ Guest ทดสอบ, Wall, วาดรูป, คำตอบ Q&A และรีเซ็ตยอดหัวใจเป็น 0 — <strong>จะไม่ลบชุดคำถาม Quiz, ข้อมูล Relationship, รูปแกลเลอรี, คลิป TikTok และการตั้งค่าเว็บ</strong>ครับ (Session Admin อยู่ได้ 24 ชม. หลังล็อกอิน)
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
