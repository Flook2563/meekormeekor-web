# MeekorMeekor Year-End Recap & Live Quiz 🐻💖

เว็บกิจกรรมส่งท้ายปีและเกมตอบคำถามสดสไตล์ Kahoot สำหรับสตรีมเมอร์ **MeekorMeekor** และชาวลูกหมี รองรับผู้เล่นพร้อมกัน **1,000–1,500 คน**

## โครงสร้างโปรเจกต์
- `packages/shared` — TypeScript types และ constants ที่ใช้ร่วมกัน
- `apps/server` — Realtime Server (Fastify + Socket.IO + Prisma PostgreSQL Schema + In-Memory Dev Fallback)
- `apps/web` — Next.js Frontend ธีม **Dark Cozy Neon Kawaii** (Player, OBS 16:9 Stage, Admin Dashboard)
- `docker-compose.yml` — สำหรับรัน PostgreSQL + Redis ตอนพัฒนาบน Local
- `docker-compose.prod.yml` + `Caddyfile` — สำหรับ Deploy แบบ **All-in-One VPS** (Caddy SSL + Web + Server + Redis + PostgreSQL พร้อม `ulimits: 65535`)

## รันทดสอบบนเครื่อง Local ทันที (ไม่ต้องลง Docker ก็ลองได้!)
```bash
npm install
npm run dev
```
- **หน้าคนดู (Home / Guest):** http://localhost:3000
- **Live Quiz (Player):** http://localhost:3000/quiz
- **OBS Stage — Quiz (16:9):** http://localhost:3000/stage/quiz
- **OBS Stage — Message Wall:** http://localhost:3000/stage/wall
- **OBS Stage — Q&A & Polls:** http://localhost:3000/stage/qa
- **Admin Dashboard:** http://localhost:3000/admin (รหัสผ่านเริ่มต้น: `meekor2026`)

## ทดสอบรับคนพร้อมกัน (Load Test)
เปิดห้อง Quiz จาก `/admin/quiz` (ปิด Room PIN ชั่วคราว) แล้วรัน:
```bash
node scripts/loadtest-quiz.mjs 300 http://localhost:4000
```

## Deploy ขึ้น VPS (แบบที่ 2: All-in-One Docker Compose)
1. ก๊อปปี้ `.env.example` เป็น `.env` แล้วตั้งค่า `SITE_DOMAIN`, `ADMIN_PASSCODE`, `JWT_SECRET`, `POSTGRES_PASSWORD`
2. สั่งรันบน VPS:
```bash
docker compose -f docker-compose.prod.yml up -d --build
```
Caddy จะออกใบรับรอง HTTPS/WSS ให้โดเมนของคุณโดยอัตโนมัติ
