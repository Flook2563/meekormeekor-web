import fs from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';
import type {
  RadarActorRole,
  RadarCategory,
  RadarPresenceEntry
} from '@meekor/shared';
import { config } from './config.js';
import {
  getAdminRole,
  requireMod,
  requireAdmin,
  requireSuperAdmin,
  signAdminToken,
  verifyAdminToken,
  type AdminRole
} from './auth.js';
import { containsProfanity, maskProfanity, sanitizeText } from './moderation.js';
import { AppStore } from './store.js';
import { QuizEngine } from './quizEngine.js';
import { rateLimiter } from './redis.js';
import { isPostgresActive } from './db.js';

const app = Fastify({ logger: false, bodyLimit: 10 * 1024 * 1024 });
const store = new AppStore();
const UPLOAD_DIR = path.resolve(process.cwd(), '.uploads');

await app.register(cors, {
  origin: config.corsOrigin === '*' ? true : [config.corsOrigin, 'http://localhost:3000'],
  credentials: true
});
await app.register(cookie);

const io = new SocketIOServer(app.server, {
  cors: {
    origin: config.corsOrigin === '*' ? true : [config.corsOrigin, 'http://localhost:3000'],
    credentials: true
  },
  transports: ['websocket', 'polling'],
  pingInterval: 25000,
  pingTimeout: 20000
});

const quizEngine = new QuizEngine(io, store);

let onlineUsers = 0;
let onlineBroadcastDirty = false;
let galleryBroadcastDirty = false;
let clipsBroadcastDirty = false;
let lastReactionBroadcastAt = 0;
const announcedCardSecrets = new Set<string>();
const onlineGuestConnections = new Map<string, number>();
const livePresence = new Map<string, RadarPresenceEntry>();
let radarPresenceDirty = false;

function getPresenceSnapshot(): RadarPresenceEntry[] {
  return Array.from(livePresence.values()).sort((a, b) =>
    b.lastActiveAt.localeCompare(a.lastActiveAt)
  );
}

function pushRadarLog(input: {
  category: RadarCategory;
  role: RadarActorRole;
  actorName: string;
  page: string;
  action: string;
  detail?: string;
}) {
  const entry = store.addRadarLog(input);
  io.to('superadmin:radar').emit('radar:logNew', entry);
  return entry;
}

const PAGE_LABELS: Record<string, string> = {
  '/': 'หน้าแรก',
  '/quiz': 'Live Quiz',
  '/wall': 'Message Wall',
  '/relationship': 'Relationship (หมี & เป็ด)',
  '/doodle': 'กระดานวาดรูป',
  '/voice': 'ตู้เทปฝากเสียง',
  '/games': 'หมวดหมู่เกม (Game Arcade)',
  '/persona': 'ทายสายชาวแชท',
  '/card': 'การ์ดที่ระลึก VIP',
  '/gallery': 'แกลเลอรีภาพ',
  '/clips': 'คลิป TikTok แห่งปี',
  '/qa': 'Q&A & โหวต',
  '/stage/quiz': 'OBS Stage: Quiz',
  '/stage/wall': 'OBS Stage: Message Wall',
  '/stage/qa': 'OBS Stage: Q&A',
  '/stage/doodle': 'OBS Stage: กระดานวาดรูป',
  '/stage/voice': 'OBS Stage: ตู้เทปฝากเสียง',
  '/stage/wheel': 'OBS Stage: วงล้อสุ่ม',
  '/stage/awards': 'OBS Stage: ประกาศรางวัล Top 3',
  '/stage/relationship': 'OBS Stage: คำอวยพรคู่รัก',
  '/admin': 'Admin Dashboard',
  '/admin/quiz': 'Admin: คุม Live Quiz',
  '/admin/moderation': 'Admin: Moderation Wall & Q&A',
  '/admin/fun': 'Admin: Fun CMS',
  '/admin/history': 'Admin: ประวัติ & สถิติ',
  '/admin/relationship': 'Admin: Relationship CMS'
};

function labelForPage(page: string): string {
  return PAGE_LABELS[page] ?? page;
}

function markGuestOnline(guestId: string) {
  onlineGuestConnections.set(guestId, (onlineGuestConnections.get(guestId) ?? 0) + 1);
}

function markGuestOffline(guestId: string) {
  const next = (onlineGuestConnections.get(guestId) ?? 0) - 1;
  if (next <= 0) {
    onlineGuestConnections.delete(guestId);
  } else {
    onlineGuestConnections.set(guestId, next);
  }
}

setInterval(() => {
  if (onlineBroadcastDirty) {
    onlineBroadcastDirty = false;
    io.emit('site:onlineCount', { count: onlineUsers });
  }
}, 1000);

// Coalesce high-frequency vote updates (max 2 broadcasts/sec across 1,500+ viewers)
setInterval(() => {
  if (galleryBroadcastDirty) {
    galleryBroadcastDirty = false;
    io.emit('gallery:updated', store.listGalleryPhotos(false));
  }
  if (clipsBroadcastDirty) {
    clipsBroadcastDirty = false;
    io.emit('clips:updated', store.listClips(false));
  }
  if (radarPresenceDirty) {
    radarPresenceDirty = false;
    io.to('superadmin:radar').emit('radar:presence', getPresenceSnapshot());
  }
}, 500);

// ==========================================
// Socket.IO Realtime Handlers
// ==========================================
io.on('connection', (socket) => {
  onlineUsers += 1;
  onlineBroadcastDirty = true;

  const guestToken = socket.handshake.auth?.guestToken as string | undefined;
  const adminToken = socket.handshake.auth?.adminToken as string | undefined;

  let guest = guestToken ? store.getGuestByToken(guestToken) : undefined;
  let trackedGuestId: string | null = null;
  let socketAdminRole = getAdminRole(adminToken);
  const isAdmin = socketAdminRole !== null;
  let lastLoggedPage = '';

  const resolveRadarActor = (): { role: RadarActorRole; actorName: string } => {
    if (socketAdminRole === 'superadmin') {
      return {
        role: 'superadmin',
        actorName: guest?.displayName ? `${guest.displayName} (Super)` : 'Super Admin'
      };
    }
    if (socketAdminRole === 'admin') {
      return {
        role: 'admin',
        actorName: guest?.displayName ? `${guest.displayName} (Admin)` : 'Admin'
      };
    }
    if (guest) {
      return { role: 'guest', actorName: guest.displayName };
    }
    return { role: 'anon', actorName: `ผู้เยี่ยมชม #${socket.id.slice(0, 4)}` };
  };

  const attachGuest = (nextGuest: typeof guest) => {
    if (!nextGuest) return;
    if (trackedGuestId && trackedGuestId !== nextGuest.id) {
      markGuestOffline(trackedGuestId);
    }
    if (trackedGuestId !== nextGuest.id) {
      trackedGuestId = nextGuest.id;
      markGuestOnline(nextGuest.id);
    }
    guest = nextGuest;
    socket.join(`guest:${nextGuest.id}`);
  };

  if (guest) {
    attachGuest(guest);
  }
  if (isAdmin) {
    socket.join('admin:room');
  }

  socket.emit('site:onlineCount', { count: onlineUsers });
  socket.emit('site:settings', store.getSettings());

  socket.on('guest:identify', (token: string) => {
    const found = store.getGuestByToken(token);
    if (found) {
      attachGuest(found);
      socket.emit('quiz:playerStatus', quizEngine.getPlayerStatus(found.id));
    }
  });

  socket.on('quiz:subscribe', () => {
    socket.join('quiz:room');
    socket.emit('quiz:state', quizEngine.getPublicState());
    if (guest) {
      socket.emit('quiz:playerStatus', quizEngine.getPlayerStatus(guest.id));
    }
  });

  socket.on(
    'quiz:join',
    (
      payload: { pin?: string; guestToken?: string },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      if (!guest && payload?.guestToken) {
        const found = store.getGuestByToken(payload.guestToken);
        if (found) attachGuest(found);
      }
      if (!guest) {
        ack?.({ ok: false, error: 'กรุณาตั้งชื่อเล่นก่อนเข้าห้อง Quiz' });
        return;
      }
      if (guest.isBanned) {
        ack?.({ ok: false, error: 'บัญชีของคุณถูกระงับการใช้งานชั่วคราว' });
        return;
      }
      socket.join('quiz:room');
      const result = quizEngine.joinPlayer(guest.id, guest.displayName, payload?.pin);
      if (result.ok && result.status) {
        socket.emit('quiz:playerStatus', result.status);
      }
      ack?.({ ok: result.ok, error: result.error });
    }
  );

  socket.on(
    'quiz:answer',
    (
      payload: { optionIndex?: number; answerText?: string },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      if (!guest) {
        ack?.({ ok: false, error: 'ไม่พบข้อมูลผู้เล่น' });
        return;
      }
      const result =
        typeof payload?.answerText === 'string'
          ? quizEngine.submitOpenAnswer(guest.id, payload.answerText)
          : quizEngine.submitAnswer(guest.id, payload?.optionIndex ?? -1);
      if (result.ok && result.status) {
        socket.emit('quiz:playerStatus', result.status);
      }
      ack?.({ ok: result.ok, error: result.error });
    }
  );

  socket.on('reaction:send', (payload: { emoji: string }) => {
    const allowed = ['💖', '🐻', '🔥', '😂', '✨', '👑', '🎉'];
    if (!allowed.includes(payload?.emoji)) return;
    const now = Date.now();
    // Global throttle: max ~8 reactions/sec across all 1,500+ connected viewers
    if (now - lastReactionBroadcastAt < 120) return;
    lastReactionBroadcastAt = now;
    io.emit('reaction:burst', { emoji: payload.emoji, ts: now });
  });

  socket.on('jackpot:cardSecret', () => {
    if (!guest || guest.isBanned) return;
    store.recordGuestCardSecret(guest.id);
    if (announcedCardSecrets.has(guest.id)) return;
    announcedCardSecrets.add(guest.id);
    store.addActivityLog({
      type: 'CARD_SECRET',
      actorName: guest.displayName,
      summary: 'เปิดได้การ์ด VIP SECRET 1% 💎'
    });
    io.emit('jackpot:announce', {
      authorName: guest.displayName,
      source: 'card',
      title: 'การ์ด VIP SECRET 1% 💎',
      ts: Date.now()
    });
  });

  socket.on('superadmin:radarSubscribe', (payload?: { token?: string }) => {
    const role = getAdminRole(payload?.token ?? adminToken);
    if (role !== 'superadmin') return;
    socketAdminRole = 'superadmin';
    socket.join('superadmin:radar');
    socket.emit('radar:snapshot', {
      presence: getPresenceSnapshot(),
      logs: store.listRadarLogs()
    });
  });

  socket.on(
    'presence:page',
    (payload: { page?: string; adminToken?: string | null; guestToken?: string | null }) => {
      const page = typeof payload?.page === 'string' ? payload.page.slice(0, 120) : '/';
      if (payload?.adminToken !== undefined) {
        socketAdminRole = payload.adminToken ? getAdminRole(payload.adminToken) : null;
      }
      if (payload?.guestToken) {
        const found = store.getGuestByToken(payload.guestToken);
        if (found) attachGuest(found);
      }
      const { role, actorName } = resolveRadarActor();
      const nowIso = new Date().toISOString();
      const prev = livePresence.get(socket.id);
      livePresence.set(socket.id, {
        socketId: socket.id,
        actorName,
        role,
        page,
        enteredAt: prev && prev.page === page ? prev.enteredAt : nowIso,
        lastActiveAt: nowIso
      });
      radarPresenceDirty = true;

      if (page !== lastLoggedPage && page !== '/admin/radar') {
        lastLoggedPage = page;
        const category: RadarCategory = page.startsWith('/stage')
          ? 'STAGE'
          : page.startsWith('/admin')
            ? 'ADMIN'
            : 'PAGE';
        pushRadarLog({
          category,
          role,
          actorName,
          page,
          action: `เปิดหน้า ${labelForPage(page)}`
        });
      }
    }
  );

  socket.on(
    'radar:event',
    (payload: {
      category?: RadarCategory;
      page?: string;
      action?: string;
      detail?: string;
      adminToken?: string | null;
      guestToken?: string | null;
    }) => {
      if (!payload?.action || typeof payload.action !== 'string') return;
      if (payload.adminToken !== undefined) {
        socketAdminRole = payload.adminToken ? getAdminRole(payload.adminToken) : null;
      }
      if (payload.guestToken) {
        const found = store.getGuestByToken(payload.guestToken);
        if (found) attachGuest(found);
      }
      const allowedCats: RadarCategory[] = ['PAGE', 'STAGE', 'WISH_READ', 'MEDIA', 'ADMIN'];
      const category: RadarCategory = allowedCats.includes(payload.category as RadarCategory)
        ? (payload.category as RadarCategory)
        : 'PAGE';
      const { role, actorName } = resolveRadarActor();
      const page = typeof payload.page === 'string' ? payload.page.slice(0, 120) : lastLoggedPage || '/';
      const existing = livePresence.get(socket.id);
      if (existing) {
        existing.lastActiveAt = new Date().toISOString();
        existing.actorName = actorName;
        existing.role = role;
        radarPresenceDirty = true;
      }
      pushRadarLog({
        category,
        role,
        actorName,
        page,
        action: sanitizeText(payload.action).slice(0, 160),
        detail: payload.detail ? sanitizeText(payload.detail).slice(0, 220) : undefined
      });
    }
  );

  socket.on('disconnect', () => {
    if (livePresence.delete(socket.id)) {
      radarPresenceDirty = true;
    }
    if (trackedGuestId) {
      markGuestOffline(trackedGuestId);
      trackedGuestId = null;
    }
    onlineUsers = Math.max(0, onlineUsers - 1);
    onlineBroadcastDirty = true;
  });
});

// ==========================================
// Health & Public Endpoints
// ==========================================
app.get('/api/health', async () => ({
  status: 'ok',
  storage: isPostgresActive() ? 'postgresql' : 'local-json',
  redis: rateLimiter.isConnected ? 'connected' : 'memory-fallback',
  onlineUsers,
  quizPhase: quizEngine.getPublicState().phase,
  timestamp: new Date().toISOString()
}));

app.get('/api/settings', async () => store.getSettings());

app.get('/api/stats/public', async () => {
  const stats = store.getPublicStats();
  const q = quizEngine.getPublicState();
  return {
    ...stats,
    onlineUsers,
    quizLive: {
      phase: q.phase,
      quizTitle: q.quizTitle,
      playerCount: q.playerCount
    }
  };
});

// ---- Guest Session ----
const guestSchema = z.object({
  displayName: z.string().min(1).max(24),
  sessionToken: z.string().optional()
});

app.post('/api/guest/session', async (req, reply) => {
  const parsed = guestSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: 'ชื่อเล่นต้องมีความยาว 1–24 ตัวอักษร' });
  }
  const cleanName = maskProfanity(sanitizeText(parsed.data.displayName));
  if (!cleanName) {
    return reply.code(400).send({ error: 'กรุณากรอกชื่อเล่น' });
  }
  const guest = store.upsertGuest(cleanName, parsed.data.sessionToken);
  if (guest.isBanned) {
    return reply.code(403).send({ error: 'บัญชีนี้ถูกระงับการใช้งาน' });
  }
  return guest;
});

app.get('/api/guest/me', async (req, reply) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(404).send({ error: 'Not found' });
  const latestQuiz = store.getLatestGuestQuizResult(guest.id);
  return { guest, latestQuiz };
});

const SUPER_ADMIN_ONLY_SETTING_KEYS = new Set([
  'recapEnabled',
  'coupleGirlName',
  'coupleGirlNickname',
  'coupleBoyName',
  'coupleBoyNickname',
  'firstMetDate',
  'talkingStartDate',
  'datingStartDate',
  'coupleQuote',
  'coupleImageUrl',
  'coupleSongYoutubeUrl',
  'coupleSongTitle',
  'coupleSongAutoplay'
]);

// ---- Admin Auth ----
app.post('/api/admin/login', async (req, reply) => {
  const body = req.body as { passcode?: string };
  let role: AdminRole | null = null;
  if (config.superAdminPasscode && body?.passcode === config.superAdminPasscode) {
    role = 'superadmin';
  } else if (body?.passcode && config.adminPasscodes.includes(body.passcode)) {
    role = 'admin';
  } else if (body?.passcode && config.modPasscodes.includes(body.passcode)) {
    role = 'mod';
  }
  if (!role) {
    return reply.code(401).send({ error: 'รหัสผ่านไม่ถูกต้อง' });
  }
  const token = signAdminToken(role);
  reply.setCookie('meekor_admin', token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24,
    ...(role !== 'mod' && config.cookieDomain ? { domain: config.cookieDomain } : {})
  });
  const gToken = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const gProfile = gToken ? store.getGuestByToken(gToken) : undefined;
  const roleLabel = role === 'superadmin' ? 'Super' : role === 'mod' ? 'Mod' : 'Admin';
  pushRadarLog({
    category: 'ADMIN',
    role: role === 'superadmin' ? 'superadmin' : 'admin',
    actorName: gProfile?.displayName
      ? `${gProfile.displayName} (${roleLabel})`
      : role === 'superadmin'
        ? 'Super Admin'
        : role === 'mod'
          ? 'Moderator'
          : 'Admin',
    page: '/admin',
    action:
      role === 'superadmin'
        ? 'ล็อกอินสิทธิ์ Super Admin'
        : role === 'mod'
          ? 'ล็อกอินสิทธิ์ผู้ดูแล (Mod)'
          : 'ล็อกอินสิทธิ์ Admin'
  });
  return { ok: true, token, role };
});

// ---- Super Admin Live Radar & Hidden Audit Log ----
app.get('/api/superadmin/radar', { preHandler: requireSuperAdmin }, async () => ({
  presence: getPresenceSnapshot(),
  logs: store.listRadarLogs()
}));

app.delete('/api/superadmin/radar/logs', { preHandler: requireSuperAdmin }, async () => {
  store.clearRadarLogs();
  io.to('superadmin:radar').emit('radar:snapshot', {
    presence: getPresenceSnapshot(),
    logs: []
  });
  return { ok: true };
});

app.get('/api/admin/me', { preHandler: requireMod }, async (req) => {
  const role = (req as typeof req & { adminRole?: AdminRole }).adminRole ?? 'admin';
  return {
    authenticated: true,
    role,
    onlineUsers
  };
});

app.patch('/api/admin/settings', { preHandler: requireAdmin }, async (req, reply) => {
  const role = (req as typeof req & { adminRole?: AdminRole }).adminRole ?? 'admin';
  const patch = { ...(req.body as Record<string, unknown>) };

  if (role !== 'superadmin') {
    const attemptedProtected = Object.keys(patch).some((k) => SUPER_ADMIN_ONLY_SETTING_KEYS.has(k));
    if (attemptedProtected) {
      return reply
        .code(403)
        .send({ error: 'สิทธิ์ Admin ปกติไม่สามารถแก้ไขการตั้งค่า Relationship ได้' });
    }
  }

  const updated = store.updateSettings(patch);
  io.emit('site:settings', updated);
  return updated;
});

// ---- Image Upload (Relationship / Custom Assets) ----
app.post('/api/admin/upload/image', { preHandler: requireMod }, async (req, reply) => {
  const body = req.body as { dataUrl?: string };
  if (!body?.dataUrl || typeof body.dataUrl !== 'string') {
    return reply.code(400).send({ error: 'ไม่พบข้อมูลรูปภาพ' });
  }
  const match = body.dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/);
  if (!match) {
    return reply.code(400).send({ error: 'รองรับเฉพาะไฟล์ PNG, JPG, WebP หรือ GIF เท่านั้น' });
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 8 * 1024 * 1024) {
    return reply.code(400).send({ error: 'ขนาดไฟล์ต้องไม่เกิน 8 MB' });
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const filename = `couple-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);

  const url = `/api/uploads/${filename}`;
  return { ok: true, url };
});

app.get('/api/uploads/:filename', async (req, reply) => {
  const { filename } = req.params as { filename: string };
  const safeName = path.basename(filename);
  const fullPath = path.join(UPLOAD_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return reply.code(404).send({ error: 'File not found' });
  }
  const ext = path.extname(safeName).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.wav': 'audio/wav',
    '.webm': 'audio/webm',
    '.ogg': 'audio/ogg',
    '.mp4': 'audio/mp4',
    '.m4a': 'audio/mp4',
    '.mp3': 'audio/mpeg'
  };
  const mime = mimeMap[ext] ?? 'application/octet-stream';
  const stat = fs.statSync(fullPath);
  const fileSize = stat.size;
  const range = req.headers.range;

  reply.header('Content-Type', mime);
  reply.header('Accept-Ranges', 'bytes');
  reply.header('Cache-Control', 'public, max-age=31536000, immutable');

  if (range) {
    const match = range.match(/bytes=(\d*)-(\d*)/);
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
      if (start >= 0 && start <= end && end < fileSize) {
        reply.code(206);
        reply.header('Content-Range', `bytes ${start}-${end}/${fileSize}`);
        reply.header('Content-Length', String(end - start + 1));
        return fs.createReadStream(fullPath, { start, end });
      }
    }
  }

  reply.header('Content-Length', String(fileSize));
  return fs.createReadStream(fullPath);
});

app.post('/api/admin/guests/:guestId/ban', { preHandler: requireMod }, async (req, reply) => {
  const { guestId } = req.params as { guestId: string };
  const { isBanned } = req.body as { isBanned: boolean };
  const guest = store.banGuest(guestId, Boolean(isBanned));
  if (!guest) return reply.code(404).send({ error: 'Guest not found' });
  return guest;
});

app.delete('/api/admin/guests/:guestId', { preHandler: requireAdmin }, async (req, reply) => {
  const { guestId } = req.params as { guestId: string };
  if (!store.deleteGuest(guestId)) return reply.code(404).send({ error: 'Guest not found' });
  return { ok: true };
});

// ---- Quiz CRUD & Live Controls ----
app.get('/api/quiz/live', async () => quizEngine.getPublicState());

app.get('/api/admin/quizzes', { preHandler: requireMod }, async () => store.listQuizzes());

const quizCreateSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(300).default(''),
  questions: z
    .array(
      z
        .object({
          questionType: z
            .enum(['MULTIPLE_CHOICE', 'YES_NO', 'OPEN_TEXT', 'OPEN_JUDGE'])
            .default('MULTIPLE_CHOICE'),
          questionText: z.string().min(1).max(300),
          imageUrl: z.string().optional().nullable(),
          options: z.array(z.string().max(120)).max(4).default([]),
          correctIndex: z.number().int().min(-1).max(3).default(0),
          timeLimitSec: z.number().int().min(5).max(120).default(15),
          basePoints: z.number().int().min(100).max(2000).default(500)
        })
        .refine(
          (q) =>
            q.questionType === 'OPEN_TEXT' ||
            q.questionType === 'OPEN_JUDGE' ||
            (q.options.length >= 2 && q.options.every((o) => o.trim().length > 0)),
          { message: 'คำถามแบบตัวเลือกต้องมีตัวเลือกครบทุกช่อง' }
        )
    )
    .min(1)
});

app.post('/api/admin/quizzes', { preHandler: requireMod }, async (req, reply) => {
  const parsed = quizCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: 'ข้อมูลชุดคำถามไม่ครบถ้วน', details: parsed.error.flatten() });
  }
  return store.createQuiz(parsed.data);
});

app.put('/api/admin/quizzes/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  const parsed = quizCreateSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: 'ข้อมูลไม่ถูกต้อง' });
  }
  const updated = store.updateQuiz(id, parsed.data);
  if (!updated) return reply.code(404).send({ error: 'Quiz not found' });
  return updated;
});

app.delete('/api/admin/quizzes/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  if (!store.deleteQuiz(id)) return reply.code(404).send({ error: 'Quiz not found' });
  return { ok: true };
});

app.post('/api/admin/quiz/control', { preHandler: requireMod }, async (req, reply) => {
  const body = req.body as {
    action:
      | 'OPEN_LOBBY'
      | 'TOGGLE_PIN'
      | 'NEXT'
      | 'REVEAL'
      | 'EXTEND_TIME'
      | 'REROLL_OPEN_ANSWERS'
      | 'TOGGLE_JUDGE_GROUP'
      | 'LEADERBOARD'
      | 'FINISH'
      | 'RESET';
    quizId?: string;
    pinEnabled?: boolean;
    shuffleQuestions?: boolean;
    shuffleOptions?: boolean;
    extraSec?: number;
    groupKey?: string;
  };

  let res: { ok: boolean; error?: string } = { ok: true };
  switch (body.action) {
    case 'OPEN_LOBBY':
      res = quizEngine.openLobby(body.quizId ?? '', {
        pinEnabled: Boolean(body.pinEnabled),
        shuffleQuestions: Boolean(body.shuffleQuestions),
        shuffleOptions: Boolean(body.shuffleOptions)
      });
      break;
    case 'TOGGLE_PIN':
      quizEngine.togglePin(Boolean(body.pinEnabled));
      break;
    case 'NEXT':
      res = quizEngine.nextQuestion();
      break;
    case 'REVEAL':
      res = quizEngine.revealAnswer();
      break;
    case 'EXTEND_TIME':
      res = quizEngine.extendTime(body.extraSec ?? 10);
      break;
    case 'REROLL_OPEN_ANSWERS':
      res = quizEngine.rerollOpenAnswers();
      break;
    case 'TOGGLE_JUDGE_GROUP':
      res = quizEngine.toggleJudgeGroup(body.groupKey ?? '');
      break;
    case 'LEADERBOARD':
      res = quizEngine.showLeaderboard();
      break;
    case 'FINISH':
      res = quizEngine.finishQuiz();
      break;
    case 'RESET':
      quizEngine.resetQuiz();
      break;
    default:
      return reply.code(400).send({ error: 'Invalid action' });
  }

  if (!res.ok) return reply.code(400).send({ error: res.error });
  return quizEngine.getPublicState();
});

// ---- Message Wall ----
app.get('/api/wall', async (req) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = token ? store.getGuestByToken(token) : undefined;
  return store.listWallMessages(false, guest?.id);
});

app.get('/api/admin/wall', { preHandler: requireMod }, async () => store.listWallMessages(true));

const wallSchema = z.object({
  content: z.string().min(1).max(320),
  cardTheme: z
    .enum(['pink', 'purple', 'midnight', 'gold', 'mint', 'peach', 'lemon', 'rose', 'aurora'])
    .default('pink')
});

app.post('/api/wall', async (req, reply) => {
  const settings = store.getSettings();
  if (!settings.wallEnabled) {
    return reply.code(403).send({ error: 'ระบบ Message Wall ปิดชั่วคราว' });
  }
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนส่งข้อความ' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });

  const rl = await rateLimiter.checkRateLimit(`wall:${guest.id}`, 15000);
  if (!rl.allowed) {
    return reply
      .code(429)
      .send({ error: `ส่งข้อความถี่เกินไป รออีก ${Math.ceil(rl.retryAfterMs / 1000)} วินาทีนะ` });
  }

  const parsed = wallSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: 'ข้อความต้องมีความยาว 1–320 ตัวอักษร' });
  }

  const rawText = sanitizeText(parsed.data.content);
  const flagged = containsProfanity(rawText);
  const status = !flagged && settings.wallAutoApprove ? 'APPROVED' : 'PENDING';

  const msg = store.addWallMessage({
    guestId: guest.id,
    authorName: guest.displayName,
    content: flagged ? maskProfanity(rawText) : rawText,
    cardTheme: parsed.data.cardTheme,
    status
  });

  if (status === 'APPROVED') {
    io.emit('wall:new', msg);
  } else {
    io.to('admin:room').emit('wall:pending', msg);
  }

  return msg;
});

app.patch('/api/admin/wall/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  const body = req.body as { status?: 'PENDING' | 'APPROVED' | 'HIDDEN'; isPinned?: boolean };
  const updated = store.updateWallMessage(id, body);
  if (!updated) return reply.code(404).send({ error: 'Message not found' });
  io.emit('wall:updated', store.listWallMessages(false));
  return updated;
});

app.delete('/api/admin/wall/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  if (!store.deleteWallMessage(id)) return reply.code(404).send({ error: 'Message not found' });
  io.emit('wall:updated', store.listWallMessages(false));
  return { ok: true };
});

app.delete('/api/admin/wall', { preHandler: requireSuperAdmin }, async () => {
  store.clearWallMessages();
  io.emit('wall:updated', []);
  return { ok: true };
});

app.post('/api/wall/:id/like', async (req, reply) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนกดหัวใจ' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });
  const { id } = req.params as { id: string };
  const result = store.toggleLikeWallMessage(id, guest.id);
  if (!result) return reply.code(404).send({ error: 'Message not found' });
  io.emit('wall:liked', { id: result.item.id, likesCount: result.item.likesCount ?? 0 });
  return result.item;
});

// ---- Q&A & Community Awards Polls ----
app.get('/api/qa/prompts', async () => store.listQAPrompts(false));
app.get('/api/qa/responses', async (req) => {
  const { promptId } = req.query as { promptId?: string };
  return store.listQAResponses(promptId, false);
});

app.get('/api/admin/qa/prompts', { preHandler: requireMod }, async () => store.listQAPrompts(true));
app.get('/api/admin/qa/responses', { preHandler: requireMod }, async () =>
  store.listQAResponses(undefined, true)
);

app.post('/api/admin/qa/prompts', { preHandler: requireMod }, async (req, reply) => {
  const schema = z.object({
    questionText: z.string().min(1).max(240),
    promptType: z.enum(['OPEN_TEXT', 'POLL']),
    options: z.array(z.string().min(1).max(120)).default([])
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: 'ข้อมูลคำถามไม่ถูกต้อง' });
  const created = store.createQAPrompt(parsed.data);
  io.emit('qa:updated', store.listQAPrompts(false));
  return created;
});

app.patch('/api/admin/qa/prompts/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  const body = req.body as { isActive?: boolean; questionText?: string };
  const updated = store.updateQAPrompt(id, body);
  if (!updated) return reply.code(404).send({ error: 'Prompt not found' });
  io.emit('qa:updated', store.listQAPrompts(false));
  return updated;
});

app.delete('/api/admin/qa/prompts/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  if (!store.deleteQAPrompt(id)) return reply.code(404).send({ error: 'Prompt not found' });
  io.emit('qa:updated', store.listQAPrompts(false));
  return { ok: true };
});

app.post('/api/qa/respond', async (req, reply) => {
  const settings = store.getSettings();
  if (!settings.qaEnabled) return reply.code(403).send({ error: 'ระบบ Q&A ปิดชั่วคราว' });
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนส่งคำตอบ' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });

  const schema = z.object({
    promptId: z.string().min(1),
    answerText: z.string().max(200).nullable().optional(),
    optionIndex: z.number().int().min(0).max(10).nullable().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: 'ข้อมูลคำตอบไม่ถูกต้อง' });

  const cleanAnswer = parsed.data.answerText ? maskProfanity(sanitizeText(parsed.data.answerText)) : null;
  const status = 'APPROVED' as const;

  const result = store.submitQAResponse({
    promptId: parsed.data.promptId,
    guestId: guest.id,
    authorName: guest.displayName,
    answerText: cleanAnswer,
    optionIndex: parsed.data.optionIndex ?? null,
    status
  });
  if (result.error) return reply.code(400).send({ error: result.error });

  io.emit('qa:updated', store.listQAPrompts(false));
  if (status === 'APPROVED') {
    io.emit('qa:responseNew', result.response);
  }
  return result.response;
});

app.patch('/api/admin/qa/responses/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  const { status } = req.body as { status: 'PENDING' | 'APPROVED' | 'HIDDEN' };
  const updated = store.updateQAResponseStatus(id, status);
  if (!updated) return reply.code(404).send({ error: 'Response not found' });
  io.emit('qa:updated', store.listQAPrompts(false));
  return updated;
});

// ---- Recap (Wrapped & Timeline) ----
app.get('/api/recap', async () => ({
  wrapped: store.listRecapItems('WRAPPED'),
  timeline: store.listRecapItems('TIMELINE')
}));

app.post('/api/recap/:id/like', async (req, reply) => {
  const { id } = req.params as { id: string };
  const item = store.likeRecapItem(id);
  if (!item) return reply.code(404).send({ error: 'Item not found' });
  return item;
});

// ---- Relationship Extras: Ship Heart Counter & Couple Wishes ----
let shipHeartBroadcastTimer: NodeJS.Timeout | null = null;
function scheduleShipHeartBroadcast() {
  if (shipHeartBroadcastTimer) return;
  shipHeartBroadcastTimer = setTimeout(() => {
    shipHeartBroadcastTimer = null;
    io.emit('relationship:heartUpdated', { shipHeartCount: store.getShipHeartCount() });
  }, 400);
}

app.get('/api/relationship/extras', async () => ({
  shipHeartCount: store.getShipHeartCount(),
  wishes: store.listCoupleWishes()
}));

// ---- Chat Persona Game Stats ----
const VALID_PERSONA_IDS = [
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
] as const;

app.get('/api/persona/stats', async (req) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = token ? store.getGuestByToken(token) : undefined;
  return store.getPersonaStats(guest?.id);
});

const personaSubmitSchema = z.object({
  personaId: z.enum(VALID_PERSONA_IDS),
  anonKey: z.string().min(4).max(64).optional()
});

const PERSONA_LABELS: Record<(typeof VALID_PERSONA_IDS)[number], string> = {
  troublemaker: '😈 ชาวแชทสายป่วน',
  lurker: '👀 ชาวแชทสายซุ่มเงียบ',
  captain: '🚢 กัปตันเรือไมเนอร์-เฮียลี',
  supporter: '💖 ชาวแชทสายซัพพอร์ต',
  speedster: '⚡ ชาวแชทมือไว',
  laugher: '😂 ชาวแชทสายขำ',
  donator: '💸 ชาวแชทสายโดเนทแซว',
  vod: '🎬 ชาวแชทสายย้อนหลัง',
  creative: '🎨 ชาวแชทสายครีเอทีฟ',
  veteran: '👑 ชาวแชทพันธุ์แท้'
};

app.post('/api/persona/submit', async (req, reply) => {
  const parsed = personaSubmitSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: 'ข้อมูลผลลัพธ์ไม่ถูกต้อง' });
  }
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = token ? store.getGuestByToken(token) : undefined;
  const key = guest?.id ?? (parsed.data.anonKey ? `anon:${parsed.data.anonKey}` : `ip:${req.ip}`);
  const stats = store.recordPersonaResult(key, parsed.data.personaId);
  store.addActivityLog({
    type: 'PERSONA',
    actorName: guest?.displayName ?? 'ชาวแชท',
    summary: `เล่นทายสายชาวแชท ได้ฉายา "${PERSONA_LABELS[parsed.data.personaId]}"`
  });
  return stats;
});

app.post('/api/relationship/heart', async (req) => {
  const body = (req.body ?? {}) as { count?: number };
  const count = typeof body.count === 'number' ? body.count : 1;
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = token ? store.getGuestByToken(token) : undefined;
  if (guest && !guest.isBanned) {
    store.recordGuestShipHearts(guest.id, count);
  }
  const shipHeartCount = store.addShipHearts(count);
  scheduleShipHeartBroadcast();
  return { shipHeartCount };
});

// ---- Achievements (16 badges across all activities) ----
app.get('/api/achievements', async (req) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = token ? store.getGuestByToken(token) : undefined;
  return store.getGuestAchievements(guest?.id);
});

app.post('/api/achievements/card-created', async (req, reply) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = token ? store.getGuestByToken(token) : undefined;
  if (!guest) return reply.code(401).send({ error: 'Guest required' });
  store.recordGuestCardCreated(guest.id);
  return { ok: true };
});

const coupleWishSchema = z.object({
  content: z.string().min(1).max(200)
});

app.post('/api/relationship/wishes', async (req, reply) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนส่งคำอวยพร' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });

  const rl = await rateLimiter.checkRateLimit(`couple-wish:${guest.id}`, 15000);
  if (!rl.allowed) {
    return reply
      .code(429)
      .send({ error: `ส่งคำอวยพรถี่เกินไป รออีก ${Math.ceil(rl.retryAfterMs / 1000)} วินาทีนะ` });
  }

  const parsed = coupleWishSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: 'คำอวยพรต้องมีความยาว 1–200 ตัวอักษร' });
  }

  const cleanContent = maskProfanity(sanitizeText(parsed.data.content));
  const wish = store.addCoupleWish({
    guestId: guest.id,
    authorName: guest.displayName,
    content: cleanContent
  });
  store.addActivityLog({
    type: 'COUPLE_WISH',
    actorName: guest.displayName,
    summary: `ฝากคำอวยพรหน้า Relationship: "${cleanContent.slice(0, 60)}${cleanContent.length > 60 ? '...' : ''}"`
  });
  io.emit('relationship:wishNew', wish);
  return wish;
});

app.post(
  '/api/admin/relationship/wishes/bulk',
  { preHandler: requireSuperAdmin },
  async (req, reply) => {
    const schema = z.object({
      replaceSeeded: z.boolean().optional(),
      items: z
        .array(
          z.object({
            authorName: z.string().min(1).max(40),
            content: z.string().min(1).max(200),
            createdAt: z.string().optional()
          })
        )
        .min(1)
        .max(100)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'รูปแบบรายการคำอวยพรไม่ถูกต้อง' });
    }
    const created = store.addCoupleWishesBulk(
      parsed.data.items.map((it) => ({
        authorName: sanitizeText(it.authorName),
        content: maskProfanity(sanitizeText(it.content)),
        createdAt: it.createdAt
      })),
      Boolean(parsed.data.replaceSeeded)
    );
    io.emit('relationship:wishesUpdated', store.listCoupleWishes());
    return { ok: true, added: created.length, total: store.listCoupleWishes().length };
  }
);

app.delete(
  '/api/admin/relationship/wishes/:id',
  { preHandler: requireSuperAdmin },
  async (req, reply) => {
    const { id } = req.params as { id: string };
    if (!store.deleteCoupleWish(id)) return reply.code(404).send({ error: 'Wish not found' });
    io.emit('relationship:wishesUpdated', store.listCoupleWishes());
    return { ok: true };
  }
);

app.post('/api/admin/recap', { preHandler: requireSuperAdmin }, async (req, reply) => {
  const schema = z.object({
    section: z.enum(['WRAPPED', 'TIMELINE']),
    title: z.string().min(1).max(120),
    subtitle: z.string().max(240).default(''),
    statValue: z.string().max(60).default(''),
    mediaUrl: z.string().optional().nullable(),
    orderIndex: z.number().int().default(0)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: 'ข้อมูลไม่ถูกต้อง' });
  return store.createRecapItem(parsed.data);
});

app.delete('/api/admin/recap/:id', { preHandler: requireSuperAdmin }, async (req, reply) => {
  const { id } = req.params as { id: string };
  if (!store.deleteRecapItem(id)) return reply.code(404).send({ error: 'Item not found' });
  return { ok: true };
});

// ---- Giveaway Lucky Wheel Pool ----
app.get('/api/admin/giveaway/quiz-runs', { preHandler: requireMod }, async () =>
  store.listQuizHistory().map((r) => ({
    runId: r.runId,
    quizTitle: r.quizTitle,
    playerCount: r.playerCount,
    finishedAt: r.finishedAt
  }))
);

app.get('/api/admin/giveaway/pool', { preHandler: requireMod }, async (req) => {
  const { source, runId } = req.query as { source?: string; runId?: string };
  if (source === 'online') {
    return store
      .getGiveawayPool('all')
      .filter((entry) => onlineGuestConnections.has(entry.guestId));
  }
  if (source === 'quiz' && runId) {
    const run = store.listQuizHistory().find((r) => r.runId === runId);
    if (run) {
      return run.rankings.map((r) => ({ guestId: r.guestId, displayName: r.displayName }));
    }
    return [];
  }
  const validSource = source === 'wall' || source === 'quiz' ? source : 'all';
  return store.getGiveawayPool(validSource);
});

// ---- Mini Doodle Board ----
app.get('/api/doodles', async () => store.listDoodles());

app.post('/api/doodles', async (req, reply) => {
  const settings = store.getSettings();
  if (!settings.doodleEnabled) return reply.code(403).send({ error: 'กระดานวาดรูปปิดชั่วคราว' });
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนส่งภาพวาด' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });

  const rl = await rateLimiter.checkRateLimit(`doodle:${guest.id}`, 20000);
  if (!rl.allowed) {
    return reply
      .code(429)
      .send({ error: `ส่งภาพวาดถี่เกินไป รออีก ${Math.ceil(rl.retryAfterMs / 1000)} วินาทีนะ` });
  }

  const body = req.body as { dataUrl?: string };
  const match = body?.dataUrl?.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/);
  if (!match) return reply.code(400).send({ error: 'รูปแบบภาพวาดไม่ถูกต้อง' });

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 2 * 1024 * 1024) {
    return reply.code(400).send({ error: 'ขนาดภาพวาดใหญ่เกิน 2 MB' });
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const filename = `doodle-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${match[1] === 'jpeg' ? 'jpg' : match[1]}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);

  const item = store.addDoodle({
    guestId: guest.id,
    authorName: guest.displayName,
    imageUrl: `/api/uploads/${filename}`
  });
  io.emit('doodle:new', item);
  return item;
});

app.delete('/api/admin/doodles/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  if (!store.deleteDoodle(id)) return reply.code(404).send({ error: 'Doodle not found' });
  io.emit('doodle:updated', store.listDoodles());
  return { ok: true };
});

app.delete('/api/admin/doodles', { preHandler: requireSuperAdmin }, async () => {
  store.clearDoodles();
  io.emit('doodle:updated', []);
  return { ok: true };
});

// ---- Voice Tape Booth (Cassette Voice Messages) ----
const ALLOWED_TAPE_COLORS = new Set([
  'pink',
  'purple',
  'mint',
  'peach',
  'sky',
  'midnight',
  'aurora',
  'lemon',
  'crimson',
  'gold'
]);
const ALLOWED_VOICE_FILTERS = new Set([
  'normal',
  'chipmunk',
  'boss',
  'lofi',
  'echo',
  'robot',
  'alien',
  'megaphone',
  'reverb',
  'ghost'
]);

app.get('/api/voice', async (req) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = token ? store.getGuestByToken(token) : undefined;
  return store.listVoiceTapes(false, guest?.id);
});

app.post('/api/voice', async (req, reply) => {
  const settings = store.getSettings();
  if (settings.voiceEnabled === false) {
    return reply.code(403).send({ error: 'ตู้เทปฝากเสียงปิดชั่วคราว' });
  }
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนส่งม้วนเทปเสียง' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });

  const rl = await rateLimiter.checkRateLimit(`voice:${guest.id}`, 20000);
  if (!rl.allowed) {
    return reply
      .code(429)
      .send({ error: `ส่งเสียงถี่เกินไป รออีก ${Math.ceil(rl.retryAfterMs / 1000)} วินาทีนะ` });
  }

  const body = req.body as {
    dataUrl?: string;
    title?: string;
    tag?: string;
    tapeColor?: string;
    voiceFilter?: string;
    durationSec?: number;
    isMystery?: boolean;
  };

  const match = body?.dataUrl?.match(
    /^data:audio\/(wav|wave|x-wav|webm|ogg|mp4|mpeg)(?:;[^,]*)?;base64,(.+)$/i
  );
  if (!match) {
    return reply.code(400).send({ error: 'รูปแบบไฟล์เสียงไม่ถูกต้อง' });
  }

  const rawSubtype = match[1].toLowerCase();
  const ext =
    rawSubtype === 'wav' || rawSubtype === 'wave' || rawSubtype === 'x-wav'
      ? 'wav'
      : rawSubtype === 'mpeg'
        ? 'mp3'
        : rawSubtype;

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length < 512) {
    return reply.code(400).send({ error: 'ไฟล์เสียงสั้นเกินไป ลองอัดใหม่อีกครั้งนะ' });
  }
  if (buffer.length > 4 * 1024 * 1024) {
    return reply.code(400).send({ error: 'ไฟล์เสียงใหญ่เกิน 4 MB (จำกัดไม่เกิน 30 วินาที)' });
  }

  const rawTitle = sanitizeText(String(body?.title ?? '')).slice(0, 60);
  const cleanTitle = maskProfanity(rawTitle) || `เทปจาก ${guest.displayName}`;
  const rawTag = sanitizeText(String(body?.tag ?? 'อวยพร')).slice(0, 16) || 'อวยพร';
  const cleanTag = maskProfanity(rawTag) || 'อวยพร';
  const tapeColor = (
    ALLOWED_TAPE_COLORS.has(String(body?.tapeColor)) ? body.tapeColor : 'pink'
  ) as
    | 'pink'
    | 'purple'
    | 'mint'
    | 'peach'
    | 'sky'
    | 'midnight'
    | 'aurora'
    | 'lemon'
    | 'crimson'
    | 'gold';
  const voiceFilter = (
    ALLOWED_VOICE_FILTERS.has(String(body?.voiceFilter)) ? body.voiceFilter : 'normal'
  ) as
    | 'normal'
    | 'chipmunk'
    | 'boss'
    | 'lofi'
    | 'echo'
    | 'robot'
    | 'alien'
    | 'megaphone'
    | 'reverb'
    | 'ghost';
  const durationSec = Math.max(1, Math.min(30, Math.round(Number(body?.durationSec) || 5)));
  const isMystery = Boolean(body?.isMystery);

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const filename = `voice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);

  const status = settings.voiceAutoApprove === false ? 'PENDING' : 'APPROVED';
  const item = store.addVoiceTape({
    guestId: guest.id,
    authorName: guest.displayName,
    title: cleanTitle,
    tag: cleanTag,
    tapeColor,
    voiceFilter,
    audioUrl: `/api/uploads/${filename}`,
    durationSec,
    isMystery,
    status
  });

  if (status === 'APPROVED') {
    io.emit('voice:new', item);
  } else {
    io.to('admin:room').emit('voice:pending', item);
  }
  return item;
});

app.post('/api/voice/:id/like', async (req, reply) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนกดหัวใจ' });
  const { id } = req.params as { id: string };
  const updated = store.toggleVoiceTapeLike(id, guest.id);
  if (!updated) return reply.code(404).send({ error: 'ไม่พบม้วนเทปนี้' });
  io.emit('voice:liked', { id: updated.id, likesCount: updated.likesCount ?? 0 });
  return updated;
});

app.get('/api/admin/voice', { preHandler: requireMod }, async () => {
  return store.listVoiceTapes(true);
});

app.patch('/api/admin/voice/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  const body = req.body as { status?: 'PENDING' | 'APPROVED' | 'HIDDEN'; isPinned?: boolean };
  const updated = store.updateVoiceTape(id, {
    status: body.status,
    isPinned: body.isPinned
  });
  if (!updated) return reply.code(404).send({ error: 'Voice tape not found' });
  io.emit('voice:updated', store.listVoiceTapes(false));
  return updated;
});

app.delete('/api/admin/voice/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  const removed = store.deleteVoiceTape(id);
  if (!removed) return reply.code(404).send({ error: 'Voice tape not found' });
  if (removed.audioUrl?.startsWith('/api/uploads/')) {
    const filePath = path.join(UPLOAD_DIR, path.basename(removed.audioUrl));
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // ignore
      }
    }
  }
  io.emit('voice:updated', store.listVoiceTapes(false));
  return { ok: true };
});

app.delete('/api/admin/voice', { preHandler: requireSuperAdmin }, async () => {
  const removed = store.clearVoiceTapes();
  for (const item of removed) {
    if (item.audioUrl?.startsWith('/api/uploads/')) {
      const filePath = path.join(UPLOAD_DIR, path.basename(item.audioUrl));
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch {
          // ignore
        }
      }
    }
  }
  io.emit('voice:updated', []);
  return { ok: true };
});

// ---- Mini-Games Arcade & Leaderboard (with Server-Side Run Validation) ----
const VALID_MINI_GAMES = new Set(['flappy', 'runner', 'feast', 'sneaky', 'fishing', 'slap']);
type ValidMiniGameId = 'flappy' | 'runner' | 'feast' | 'sneaky' | 'fishing' | 'slap';

const activeGameRuns = new Map<
  string,
  { guestId: string; gameId: ValidMiniGameId; startedAt: number }
>();

// Cleanup stale game run tokens older than 30 minutes
setInterval(() => {
  const cutoff = Date.now() - 30 * 60 * 1000;
  for (const [runId, info] of activeGameRuns.entries()) {
    if (info.startedAt < cutoff) activeGameRuns.delete(runId);
  }
}, 5 * 60 * 1000);

app.get('/api/games/leaderboard', async (req) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = token ? store.getGuestByToken(token) : undefined;
  return store.getMiniGamesLeaderboard(guest?.id);
});

app.post('/api/games/:gameId/start', async (req, reply) => {
  const settings = store.getSettings();
  if (settings.gamesEnabled === false) {
    return reply.code(403).send({ error: 'หมวดหมู่เกมปิดชั่วคราว' });
  }
  const { gameId } = req.params as { gameId: string };
  if (!VALID_MINI_GAMES.has(gameId)) {
    return reply.code(400).send({ error: 'ไม่พบเกมนี้ในระบบ' });
  }
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = token ? store.getGuestByToken(token) : undefined;
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนเริ่มเกม' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });

  const runId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  activeGameRuns.set(runId, {
    guestId: guest.id,
    gameId: gameId as ValidMiniGameId,
    startedAt: Date.now()
  });
  return { ok: true, runId };
});

app.post('/api/games/:gameId/score', async (req, reply) => {
  const settings = store.getSettings();
  if (settings.gamesEnabled === false) {
    return reply.code(403).send({ error: 'หมวดหมู่เกมปิดชั่วคราว' });
  }
  const { gameId } = req.params as { gameId: string };
  if (!VALID_MINI_GAMES.has(gameId)) {
    return reply.code(400).send({ error: 'ไม่พบเกมนี้ในระบบ' });
  }
  const validGameId = gameId as ValidMiniGameId;
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนบันทึกคะแนน' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });

  const rl = await rateLimiter.checkRateLimit(`game:${validGameId}:${guest.id}`, 2000);
  if (!rl.allowed) {
    return reply.code(429).send({ error: 'ส่งคะแนนเร็วเกินไป รอสักครู่' });
  }

  const body = req.body as { score?: number; mascot?: string; runId?: string };
  const rawScore = Math.max(0, Math.floor(Number(body?.score) || 0));
  const mascot = body?.mascot === 'duck' ? 'duck' : 'bear';

  // Anti-cheat: require valid server-issued runId and verify realistic score/sec ceiling
  const runInfo = body?.runId ? activeGameRuns.get(body.runId) : undefined;
  if (!runInfo || runInfo.guestId !== guest.id || runInfo.gameId !== validGameId) {
    return reply.code(400).send({ error: 'ไม่พบเซสชันการเล่นที่ถูกต้อง กรุณาเริ่มรอบใหม่' });
  }
  activeGameRuns.delete(body.runId!);

  const elapsedSec = Math.max(1, (Date.now() - runInfo.startedAt) / 1000);
  const maxPerSec: Record<ValidMiniGameId, { rate: number; base: number; cap: number }> = {
    flappy: { rate: 4.5, base: 10, cap: 2000 },
    runner: { rate: 42, base: 45, cap: 15000 },
    feast: { rate: 55, base: 60, cap: 12000 },
    sneaky: { rate: 48, base: 50, cap: 12000 },
    fishing: { rate: 38, base: 180, cap: 10000 },
    slap: { rate: 55, base: 80, cap: 12000 }
  };
  const limits = maxPerSec[validGameId];
  const maxRealisticScore = Math.ceil(elapsedSec * limits.rate + limits.base);

  if (rawScore > maxRealisticScore) {
    return reply.code(400).send({ error: 'คะแนนผิดปกติเกินเวลาที่เล่นจริง ระบบไม่บันทึกคะแนนนี้' });
  }

  const score = Math.min(limits.cap, rawScore);

  const result = store.submitMiniGameScore({
    gameId: validGameId,
    guestId: guest.id,
    displayName: guest.displayName,
    score,
    mascot
  });

  const snapshot = store.getMiniGamesLeaderboard(guest.id);
  if (result.isNewRecord) {
    io.emit('games:leaderboard', store.getMiniGamesLeaderboard());
  }
  return {
    ok: true,
    isNewRecord: result.isNewRecord,
    entry: result.entry,
    ...snapshot
  };
});

app.delete('/api/admin/games/scores', { preHandler: requireSuperAdmin }, async () => {
  store.clearMiniGameScores();
  io.emit('games:leaderboard', store.getMiniGamesLeaderboard());
  return { ok: true };
});

// ---- Memory & Meme Gallery ----
app.get('/api/gallery', async (req) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = token ? store.getGuestByToken(token) : undefined;
  return store.listGalleryPhotos(false, guest?.id);
});

app.post('/api/gallery', async (req, reply) => {
  const settings = store.getSettings();
  if (!settings.galleryEnabled) return reply.code(403).send({ error: 'แกลเลอรีปิดชั่วคราว' });
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนส่งรูปภาพ' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });

  const rl = await rateLimiter.checkRateLimit(`gallery:${guest.id}`, 20_000);
  if (!rl.allowed) {
    return reply.code(429).send({
      error: `กรุณารออีก ${Math.ceil(rl.retryAfterMs / 1000)} วินาทีก่อนส่งรูปถัดไป`
    });
  }

  const schema = z.object({
    title: z.string().min(1).max(120),
    caption: z.string().max(240).default(''),
    dataUrl: z.string().min(100).max(11_500_000)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: 'กรุณากรอกชื่อภาพและเลือกไฟล์รูปภาพ (ไม่เกิน 8 MB)' });

  const match = parsed.data.dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/);
  if (!match) return reply.code(400).send({ error: 'รองรับเฉพาะไฟล์ภาพ PNG / JPG / WebP / GIF เท่านั้น' });

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.byteLength > 8 * 1024 * 1024) {
    return reply.code(400).send({ error: 'ขนาดไฟล์ภาพต้องไม่เกิน 8 MB' });
  }

  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const filename = `gallery-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);

  const status = settings.galleryAutoApprove ? 'APPROVED' : 'PENDING';
  const created = store.addGalleryPhoto({
    title: parsed.data.title.trim(),
    caption: parsed.data.caption.trim(),
    imageUrl: `/api/uploads/${filename}`,
    uploadedBy: guest.displayName,
    status
  });
  store.addActivityLog({
    type: 'PHOTO_SUBMIT',
    actorName: guest.displayName,
    summary:
      status === 'APPROVED'
        ? `ส่งรูปภาพ "${created.title}" ขึ้นแกลเลอรี (Auto)`
        : `ส่งรูปภาพ "${created.title}" เข้าคิวอนุมัติ`
  });
  if (status === 'APPROVED') {
    io.emit('gallery:updated', store.listGalleryPhotos(false));
  } else {
    io.to('admin:room').emit('gallery:pending', created);
  }
  return created;
});

app.post('/api/gallery/:id/like', async (req, reply) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนกดโหวต' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });
  const { id } = req.params as { id: string };
  const result = store.toggleLikeGalleryPhoto(id, guest.id);
  if (!result) return reply.code(404).send({ error: 'Photo not found' });
  galleryBroadcastDirty = true;
  return result.item;
});

app.get('/api/admin/gallery', { preHandler: requireMod }, async () =>
  store.listGalleryPhotos(true)
);

app.post('/api/admin/gallery', { preHandler: requireMod }, async (req, reply) => {
  const schema = z.object({
    title: z.string().min(1).max(120),
    caption: z.string().max(240).default(''),
    imageUrl: z.string().min(1),
    uploadedBy: z.string().max(60).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: 'ข้อมูลรูปภาพไม่ถูกต้อง' });
  const created = store.addGalleryPhoto({
    ...parsed.data,
    uploadedBy: parsed.data.uploadedBy?.trim() || undefined,
    status: 'APPROVED'
  });
  io.emit('gallery:updated', store.listGalleryPhotos(false));
  return created;
});

app.patch('/api/admin/gallery/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  const schema = z.object({ status: z.enum(['PENDING', 'APPROVED', 'HIDDEN']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: 'Invalid status' });
  const updated = store.updateGalleryPhotoStatus(id, parsed.data.status);
  if (!updated) return reply.code(404).send({ error: 'Photo not found' });
  io.emit('gallery:updated', store.listGalleryPhotos(false));
  return updated;
});

app.delete('/api/admin/gallery/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  if (!store.deleteGalleryPhoto(id)) return reply.code(404).send({ error: 'Photo not found' });
  io.emit('gallery:updated', store.listGalleryPhotos(false));
  return { ok: true };
});

// ---- TikTok Clips of the Year ----
function extractTikTokVideoId(rawUrl: string): string | null {
  const match = rawUrl.match(/\/(?:video|photo)\/(\d{10,25})/);
  if (match) return match[1];
  if (/^\d{10,25}$/.test(rawUrl.trim())) return rawUrl.trim();
  return null;
}

async function fetchTikTokOembedThumb(targetUrl: string): Promise<string | null> {
  try {
    const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(targetUrl)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(oembedUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'application/json'
      }
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { thumbnail_url?: string };
    return data.thumbnail_url || null;
  } catch {
    return null;
  }
}

async function resolveTikTokMeta(rawUrl: string): Promise<{
  videoId: string | null;
  thumbnailUrl: string | null;
}> {
  let finalUrl = rawUrl.trim();
  let videoId = extractTikTokVideoId(finalUrl);

  if (!videoId) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(finalUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
        }
      });
      clearTimeout(timer);
      if (res.url) finalUrl = res.url;
      videoId = extractTikTokVideoId(finalUrl);
    } catch {
      // ignore redirect lookup error
    }
  }

  // Strip tracking query params for cleaner oEmbed lookup
  const cleanCanonical = finalUrl.split('?')[0];
  let remoteThumb = await fetchTikTokOembedThumb(cleanCanonical);
  if (!remoteThumb && videoId) {
    remoteThumb = await fetchTikTokOembedThumb(`https://www.tiktok.com/@tiktok/video/${videoId}`);
  }
  // Fallback: extract cover URL from TikTok embed page HTML if oEmbed fails on datacenter IP
  if (!remoteThumb && videoId) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 5000);
      const embedRes = await fetch(`https://www.tiktok.com/embed/v2/${videoId}`, {
        signal: ctrl.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
        }
      });
      clearTimeout(t);
      if (embedRes.ok) {
        const html = await embedRes.text();
        const m =
          html.match(/"originCover":"(https:[^"]+)"/) ||
          html.match(/"cover":"(https:[^"]+)"/) ||
          html.match(/<meta[^>]+property="og:image"[^>]+content="(https:[^"]+)"/);
        if (m?.[1]) {
          remoteThumb = m[1].replace(/\\u002F/g, '/').replace(/\\u0026/g, '&');
        }
      }
    } catch {
      // ignore
    }
  }

  let thumbnailUrl: string | null = null;
  if (remoteThumb) {
    // Cache thumbnail locally so TikTok CDN signed URLs never expire; fallback to remoteThumb if download fails
    thumbnailUrl = remoteThumb;
    try {
      const imgCtrl = new AbortController();
      const imgTimer = setTimeout(() => imgCtrl.abort(), 5000);
      const imgRes = await fetch(remoteThumb, {
        signal: imgCtrl.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Referer: 'https://www.tiktok.com/'
        }
      });
      clearTimeout(imgTimer);
      if (imgRes.ok) {
        const arrBuf = await imgRes.arrayBuffer();
        if (arrBuf.byteLength > 0 && arrBuf.byteLength <= 3 * 1024 * 1024) {
          const contentType = imgRes.headers.get('content-type') || '';
          const ext = contentType.includes('webp')
            ? 'webp'
            : contentType.includes('png')
              ? 'png'
              : 'jpg';
          const filename = `clip-thumb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
          fs.writeFileSync(path.join(UPLOAD_DIR, filename), Buffer.from(arrBuf));
          thumbnailUrl = `/api/uploads/${filename}`;
        }
      }
    } catch {
      // keep remoteThumb fallback
    }
  }

  return { videoId, thumbnailUrl };
}

app.get('/api/clips', async (req) => {
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = token ? store.getGuestByToken(token) : undefined;
  return store.listClips(false, guest?.id);
});

app.post('/api/clips', async (req, reply) => {
  const settings = store.getSettings();
  if (settings.clipsEnabled === false) return reply.code(403).send({ error: 'เมนูคลิปแห่งปีปิดชั่วคราว' });
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนเสนอคลิป' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });

  const rl = await rateLimiter.checkRateLimit(`clip:${guest.id}`, 20_000);
  if (!rl.allowed) {
    return reply.code(429).send({
      error: `กรุณารออีก ${Math.ceil(rl.retryAfterMs / 1000)} วินาทีก่อนส่งคลิปถัดไป`
    });
  }

  const schema = z.object({
    title: z.string().min(1).max(120),
    caption: z.string().max(240).default(''),
    tiktokUrl: z.string().url().max(500)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: 'กรุณากรอกชื่อคลิปและลิงก์ TikTok ให้ถูกต้อง' });

  const cleanUrl = parsed.data.tiktokUrl.trim();
  if (!cleanUrl.includes('tiktok.com')) {
    return reply.code(400).send({ error: 'กรุณาวางลิงก์จาก TikTok เท่านั้น (tiktok.com)' });
  }

  const { videoId, thumbnailUrl } = await resolveTikTokMeta(cleanUrl);
  const status = settings.clipsAutoApprove ? 'APPROVED' : 'PENDING';
  const created = store.addClip({
    title: parsed.data.title.trim(),
    caption: parsed.data.caption.trim(),
    tiktokUrl: cleanUrl,
    videoId,
    thumbnailUrl,
    uploadedBy: guest.displayName,
    status
  });
  store.addActivityLog({
    type: 'CLIP_SUBMIT',
    actorName: guest.displayName,
    summary:
      status === 'APPROVED'
        ? `เสนอคลิป TikTok "${created.title}" ขึ้นหน้าโหวต (Auto)`
        : `เสนอคลิป TikTok "${created.title}" เข้าคิวอนุมัติ`
  });
  if (status === 'APPROVED') {
    io.emit('clips:updated', store.listClips(false));
  } else {
    io.to('admin:room').emit('clips:pending', created);
  }
  return created;
});

app.post('/api/clips/:id/like', async (req, reply) => {
  const settings = store.getSettings();
  if (settings.clipsEnabled === false) return reply.code(403).send({ error: 'เมนูคลิปแห่งปีปิดชั่วคราว' });
  const token = (req.headers['x-guest-token'] as string | undefined) ?? '';
  const guest = store.getGuestByToken(token);
  if (!guest) return reply.code(401).send({ error: 'กรุณาตั้งชื่อเล่นก่อนกดโหวตคลิป' });
  if (guest.isBanned) return reply.code(403).send({ error: 'บัญชีถูกระงับการใช้งาน' });
  const { id } = req.params as { id: string };
  const result = store.toggleLikeClip(id, guest.id);
  if (!result) return reply.code(404).send({ error: 'Clip not found' });
  clipsBroadcastDirty = true;
  return result.item;
});

app.get('/api/admin/clips', { preHandler: requireMod }, async () => store.listClips(true));

app.post('/api/admin/clips', { preHandler: requireMod }, async (req, reply) => {
  const schema = z.object({
    title: z.string().min(1).max(120),
    caption: z.string().max(240).default(''),
    tiktokUrl: z.string().min(5).max(500),
    uploadedBy: z.string().max(60).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: 'กรุณากรอกชื่อคลิปและลิงก์ TikTok' });
  const { videoId, thumbnailUrl } = await resolveTikTokMeta(parsed.data.tiktokUrl.trim());
  const created = store.addClip({
    title: parsed.data.title.trim(),
    caption: parsed.data.caption.trim(),
    tiktokUrl: parsed.data.tiktokUrl.trim(),
    videoId,
    thumbnailUrl,
    uploadedBy: parsed.data.uploadedBy?.trim() || undefined,
    status: 'APPROVED'
  });
  io.emit('clips:updated', store.listClips(false));
  return created;
});

app.patch('/api/admin/clips/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  const schema = z.object({ status: z.enum(['PENDING', 'APPROVED', 'HIDDEN']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: 'Invalid status' });
  const updated = store.updateClipStatus(id, parsed.data.status);
  if (!updated) return reply.code(404).send({ error: 'Clip not found' });
  io.emit('clips:updated', store.listClips(false));
  return updated;
});

app.delete('/api/admin/clips/:id', { preHandler: requireMod }, async (req, reply) => {
  const { id } = req.params as { id: string };
  if (!store.deleteClip(id)) return reply.code(404).send({ error: 'Clip not found' });
  io.emit('clips:updated', store.listClips(false));
  return { ok: true };
});

// ---- Admin Pending Notification Counts ----
app.get('/api/admin/pending-counts', { preHandler: requireMod }, async () => {
  const wallPending = store.listWallMessages(true).filter((m) => m.status === 'PENDING').length;
  const voicePending = store.listVoiceTapes(true).filter((v) => v.status === 'PENDING').length;
  const clipsPending = store.listClips(true).filter((c) => c.status === 'PENDING').length;
  const galleryPending = store.listGalleryPhotos(true).filter((p) => p.status === 'PENDING').length;
  return {
    wallPending,
    voicePending,
    clipsPending,
    galleryPending,
    funPending: clipsPending + galleryPending
  };
});

// ---- Admin History & Activity Analytics ----
app.get('/api/admin/history', { preHandler: requireAdmin }, async () => {
  const guests = store.listGuests().map((g) => ({
    ...g,
    isOnline: onlineGuestConnections.has(g.id)
  }));
  const quizHistory = store.listQuizHistory();
  const activityLogs = store.listActivityLogs();
  const wallMessages = store.listWallMessages(true);
  const qaResponses = store.listQAResponses(undefined, true);
  const doodles = store.listDoodles();
  const gallery = store.listGalleryPhotos(true);
  const clips = store.listClips(true);
  const personaStats = store.getPersonaStats();
  const coupleWishes = store.listCoupleWishes();

  return {
    stats: {
      totalGuests: guests.length,
      onlineGuestsCount: guests.filter((g) => g.isOnline).length,
      totalQuizRuns: quizHistory.length,
      totalWallMessages: wallMessages.length,
      totalQAResponses: qaResponses.length,
      totalDoodles: doodles.length,
      totalGallery: gallery.length,
      totalClips: clips.length,
      totalPersonaPlayers: personaStats.totalPlayers,
      totalCoupleWishes: coupleWishes.length,
      totalActivityLogs: activityLogs.length
    },
    guests,
    quizHistory,
    activityLogs
  };
});

// ---- Super Admin Only: Pre-Live Cleanup Endpoints ----
app.delete('/api/admin/reset/guests', { preHandler: requireSuperAdmin }, async () => {
  const summary = store.clearGuestsAndQuizResults();
  announcedCardSecrets.clear();
  io.emit('guests:cleared');
  return { ok: true, ...summary };
});

app.delete('/api/admin/reset/bots', { preHandler: requireSuperAdmin }, async () => {
  return { ok: true, ...store.clearLoadTestBots() };
});

app.delete('/api/admin/reset/activity', { preHandler: requireSuperAdmin }, async () => {
  const summary = store.clearAllActivityForPreLive();
  announcedCardSecrets.clear();
  io.emit('guests:cleared');
  io.emit('wall:updated', []);
  io.emit('doodle:updated', []);
  io.emit('voice:updated', []);
  io.emit('qa:updated', store.listQAPrompts(false));
  io.emit('gallery:updated', store.listGalleryPhotos(false));
  io.emit('clips:updated', store.listClips(false));
  return { ok: true, ...summary };
});

// ==========================================
// Start Server
// ==========================================
await store.init();

// Backfill thumbnails in background for any existing clips that don't have one yet
void (async () => {
  const existing = store.listClips(true).filter((c) => !c.thumbnailUrl);
  let updatedAny = false;
  for (const clip of existing) {
    const meta = await resolveTikTokMeta(clip.tiktokUrl);
    if (meta.thumbnailUrl) {
      store.updateClipThumbnail(clip.id, meta.thumbnailUrl);
      updatedAny = true;
    }
  }
  if (updatedAny) {
    io.emit('clips:updated', store.listClips(false));
  }
})();

app.listen({ port: config.port, host: '0.0.0.0' }).then(() => {
  console.log(`🐻 MeekorMeekor Realtime Server listening on http://localhost:${config.port}`);
});
