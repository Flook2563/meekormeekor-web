import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { getPrisma, initPrisma, isPostgresActive } from './db.js';
import {
  DEFAULT_SITE_SETTINGS,
  type AchievementId,
  type AchievementProgressItem,
  type AchievementsResponse,
  type ActivityLogEntry,
  type ActivityLogType,
  type ClipItem,
  type CoupleWish,
  type DoodleItem,
  type GalleryPhoto,
  type GuestProfile,
  type MascotCharacterId,
  type MiniGameHallEntry,
  type MiniGameId,
  type MiniGameScoreEntry,
  type MiniGamesLeaderboardResponse,
  type ModerationStatus,
  type QAPrompt,
  type QAPromptType,
  type QAResponse,
  type Quiz,
  type QuizHistoryRun,
  type QuizQuestion,
  type RadarActorRole,
  type RadarCategory,
  type RadarLogEntry,
  type RecapItem,
  type RecapSection,
  type SiteSettings,
  type VoiceFilterType,
  type VoiceTapeColor,
  type VoiceTapeItem,
  type WallMessage
} from '@meekor/shared';

interface PersistedData {
  guests: GuestProfile[];
  quizzes: Quiz[];
  wallMessages: WallMessage[];
  qaPrompts: QAPrompt[];
  qaResponses: QAResponse[];
  recapItems: RecapItem[];
  shipHeartCount: number;
  coupleWishes: CoupleWish[];
  doodles: DoodleItem[];
  voiceTapes: VoiceTapeItem[];
  miniGameScores: Record<MiniGameId, Record<string, MiniGameScoreEntry>>;
  runnerScoresRebalancedV1?: boolean;
  galleryPhotos: GalleryPhoto[];
  clips: ClipItem[];
  siteSettings: SiteSettings;
  quizFinalResults: Record<
    string,
    Record<string, { score: number; rank: number; correctCount: number; maxStreak: number; quizTitle: string }>
  >;
  quizHistory: QuizHistoryRun[];
  activityLogs: ActivityLogEntry[];
  personaResults: Record<string, string>;
  guestExtras: Record<string, { shipHeartsSent?: number; cardCreated?: boolean; cardSecret?: boolean }>;
  radarLogs: RadarLogEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, `${config.brand}-store.json`);

function createSeedData(): PersistedData {
  const now = new Date().toISOString();

  if (config.brand === 'ananped') {
    const ananQuizId = 'quiz-ananped-2026';
    return {
      guests: [],
      quizzes: [
        {
          id: ananQuizId,
          title: 'Ananped Fan Quiz 2026 🐥✨',
          description: 'ทดสอบความเป็นแฟนพันธุ์แท้ช่อง Ananped! ตอบไวได้คะแนนเยอะกว่านะ',
          status: 'ACTIVE',
          createdAt: now,
          questions: [
            {
              id: 'aq-1',
              quizId: ananQuizId,
              orderIndex: 0,
              questionText: 'ช่อง YouTube สำหรับสตรีมเกมของ Ananped ชื่อว่าอะไร?',
              options: ['@Ananped', '@godpedgame', '@pedlive', '@ananstream'],
              correctIndex: 1,
              timeLimitSec: 15,
              basePoints: 500
            },
            {
              id: 'aq-2',
              quizId: ananQuizId,
              orderIndex: 1,
              questionText: 'แพลตฟอร์มสตรีมสดอีกช่องทางของ Ananped คือข้อไหน?',
              options: ['Kick', 'Facebook Gaming', 'NimoTV', 'Bigo Live'],
              correctIndex: 0,
              timeLimitSec: 15,
              basePoints: 500
            }
          ]
        }
      ],
      wallMessages: [],
      qaPrompts: [
        {
          id: 'anan-qa-1',
          questionText: '🏆 โมเมนต์ไหนของช่อง Ananped ในปีนี้ที่คุณชอบที่สุด?',
          promptType: 'POLL',
          options: [
            'ซีนฮาหลุดขำทั้งแชท',
            'เกมตึงๆ ลุ้นจนลืมหายใจ',
            'ช่วงคุยเล่นกับคนดู',
            'คลิปหลักใน YouTube @Ananped'
          ],
          isActive: true,
          createdAt: now
        },
        {
          id: 'anan-qa-2',
          questionText: '💬 ปีหน้าอยากเห็น Ananped เล่นเกมอะไร หรือทำคลิปแนวไหน?',
          promptType: 'OPEN_TEXT',
          options: [],
          isActive: true,
          createdAt: now
        }
      ],
      qaResponses: [],
      recapItems: [],
      doodles: [],
      voiceTapes: [],
      miniGameScores: { flappy: {}, runner: {}, feast: {}, sneaky: {}, fishing: {}, slap: {} },
      shipHeartCount: 0,
      coupleWishes: [],
      galleryPhotos: [],
      clips: [],
      siteSettings: {
        ...DEFAULT_SITE_SETTINGS,
        recapEnabled: false,
        eventTitle: 'Ananped Community Hub 2026 🐥✨',
        eventDescription:
          'พื้นที่ของชาวแชท Ananped! แค่ตั้งชื่อเล่นก็ร่วมเล่น Live Quiz, ฝากความในใจ, อัดเสียงใส่ตลับเทป, วาดรูป และโหวตโมเมนต์แห่งปีได้ทันที',
        streamerThankYouNote:
          'ขอบคุณทุกคนที่แวะมาดูสตรีมและอยู่ด้วยกันตลอดทั้งปีนะ! ปีหน้ามาสนุกด้วยกันอีกนะ 🐥💛',
        streamerThankYouNotes: [
          'ขอบคุณทุกคนที่แวะมาดูสตรีมและอยู่ด้วยกันตลอดทั้งปีนะ! ปีหน้ามาสนุกด้วยกันอีกนะ 🐥💛',
          'ขอให้ปีหน้าเป็นปีที่ใจดีกับทุกคนมากๆ นะ เหงาเมื่อไหร่ก็แวะมาเจอกันในไลฟ์ได้เสมอ ✨',
          'ขอบคุณที่เป็นกำลังใจให้กันทุกคลิปและทุกสตรีมเลยนะ อยู่ด้วยกันไปนานๆ น้า 🎉🐥'
        ]
      },
      quizFinalResults: {},
      quizHistory: [],
      activityLogs: [],
      personaResults: {},
      guestExtras: {},
      radarLogs: []
    };
  }

  const sampleQuizId = 'quiz-meekor-2026';

  return {
    guests: [],
    quizzes: [
      {
        id: sampleQuizId,
        title: 'MeekorMeekor Fan Quiz 2026 🐻💖',
        description: 'ทดสอบความเป็นแฟนพันธุ์แท้ MeekorMeekor! ตอบไวได้คะแนนเยอะกว่านะ',
        status: 'ACTIVE',
        createdAt: now,
        questions: [
          {
            id: 'q-1',
            quizId: sampleQuizId,
            orderIndex: 0,
            questionText: 'ชื่อด้อม (ชื่อเรียกคนดู) ของช่อง MeekorMeekor คืออะไร?',
            options: ['ลูกแมว', 'ลูกหมี', 'ลูกเจี๊ยบ', 'ลูกเป็ด'],
            correctIndex: 1,
            timeLimitSec: 15,
            basePoints: 500
          },
          {
            id: 'q-2',
            quizId: sampleQuizId,
            orderIndex: 1,
            questionText: 'สตรีมเมอร์ MeekorMeekor มีชื่อเล่นว่าอะไร?',
            options: ['เมเจอร์', 'ไมเนอร์', 'มินนี่', 'มายด์'],
            correctIndex: 1,
            timeLimitSec: 15,
            basePoints: 500
          },
          {
            id: 'q-3',
            quizId: sampleQuizId,
            orderIndex: 2,
            questionText: 'แพลตฟอร์มหลักที่ MeekorMeekor ไลฟ์สตรีมอยู่ตอนนี้คือช่องทางไหน?',
            options: ['Kick', 'Facebook Gaming', 'NimoTV', 'Bigo Live'],
            correctIndex: 0,
            timeLimitSec: 15,
            basePoints: 500
          },
          {
            id: 'q-4',
            quizId: sampleQuizId,
            orderIndex: 3,
            questionText: 'โทนสีประจำแบนเนอร์ช่อง MeekorMeekor คือสีอะไร?',
            options: [
              'เขียว-เหลืองนีออน',
              'น้ำเงิน-ส้มเมทัลลิก',
              'ชมพู-ม่วงนีออนคาวาอี้',
              'ขาว-ดำมินิมอล'
            ],
            correctIndex: 2,
            timeLimitSec: 15,
            basePoints: 500
          },
          {
            id: 'q-5',
            quizId: sampleQuizId,
            orderIndex: 4,
            questionText: 'เวลาเหงาๆ คำโปรยหน้าช่องบอกให้คนดูไปไหน?',
            options: ['ไปนอน', 'จิ้มดิสจิ (เข้า Discord)', 'ไปกินหมูกระทะ', 'ไปวิ่งรอบบ้าน'],
            correctIndex: 1,
            timeLimitSec: 15,
            basePoints: 600
          }
        ]
      }
    ],
    wallMessages: [],
    qaPrompts: [
      {
        id: 'qa-award-1',
        questionText: '🏆 โมเมนต์ไหนของช่อง MeekorMeekor ในปีนี้ที่คุณชอบที่สุด?',
        promptType: 'POLL',
        options: [
          'ซีนฮาหลุดขำทั้งแชท',
          'ช่วงคุยเล่นดึกๆ อบอุ่นใจ',
          'เกมตึงๆ ลุ้นจนลืมหายใจ',
          'กิจกรรมเล่นกับแชทในดิส'
        ],
        isActive: true,
        createdAt: now
      },
      {
        id: 'qa-open-1',
        questionText: '💬 ปีหน้าอยากเห็นพี่ไมเนอร์เล่นเกมอะไร หรือทำคอนเทนต์แบบไหน?',
        promptType: 'OPEN_TEXT',
        options: [],
        isActive: true,
        createdAt: now
      }
    ],
    qaResponses: [
      {
        id: 'qar-1',
        promptId: 'qa-open-1',
        guestId: 'seed-guest-1',
        authorName: 'ลูกหมีเบอร์ 1',
        answerText: 'อยากเห็นเล่นเกมผีกับแชทตอนเที่ยงคืนครับ!',
        optionIndex: null,
        status: 'APPROVED',
        createdAt: now
      },
      {
        id: 'qar-2',
        promptId: 'qa-award-1',
        guestId: 'seed-guest-1',
        authorName: 'ลูกหมีเบอร์ 1',
        answerText: null,
        optionIndex: 0,
        status: 'APPROVED',
        createdAt: now
      }
    ],
    recapItems: [
      {
        id: 'wrap-1',
        section: 'WRAPPED',
        title: 'ครอบครัวลูกหมีเติบโตขึ้น!',
        subtitle: 'ยอดผู้ติดตามบน Kick ทะลุเป้าหมายใหม่ของปี',
        statValue: '34.7K+',
        orderIndex: 0,
        likesCount: 128
      },
      {
        id: 'wrap-2',
        section: 'WRAPPED',
        title: 'ชั่วโมงแห่งความสุขด้วยกัน',
        subtitle: 'รวมเวลาไลฟ์สตรีมพูดคุยและเล่นเกมตลอดทั้งปี',
        statValue: '850+ ชม.',
        orderIndex: 1,
        likesCount: 94
      },
      {
        id: 'wrap-3',
        section: 'WRAPPED',
        title: 'มีมและเสียงหัวเราะนับไม่ถ้วน',
        subtitle: 'ข้อความในแชทที่ส่งกำลังใจและปั่นกันทุกค่ำคืน',
        statValue: '1.2M+ แชท',
        orderIndex: 2,
        likesCount: 156
      },
      {
        id: 'tl-1',
        section: 'TIMELINE',
        title: 'ม.ค. – มี.ค. : เริ่มต้นปีใหม่กับบ้านลูกหมี',
        subtitle: 'เปิดซีซันใหม่พร้อมสตรีมมาราธอนและห้องดิสคอร์ดสุดคึกคัก',
        statValue: 'Q1',
        orderIndex: 0,
        likesCount: 62
      },
      {
        id: 'tl-2',
        section: 'TIMELINE',
        title: 'เม.ย. – มิ.ย. : ทะลุ 20K Followers!',
        subtitle: 'ฉลองยอดฟอลพร้อมกิจกรรมแจกของและเล่นเกมกับคนดูทั้งคืน',
        statValue: 'Q2',
        orderIndex: 1,
        likesCount: 89
      },
      {
        id: 'tl-3',
        section: 'TIMELINE',
        title: 'ก.ค. – ก.ย. : โฉมใหม่ Neon Kawaii',
        subtitle: 'อัปเกรดแบนเนอร์และธีมช่องชมพู-ม่วงนีออนสุดน่ารักพร้อมน้องแมว',
        statValue: 'Q3',
        orderIndex: 2,
        likesCount: 112
      },
      {
        id: 'tl-4',
        section: 'TIMELINE',
        title: 'ต.ค. – ธ.ค. : ทะยานสู่ 34.7K & งาน Year-End 2026',
        subtitle: 'รวมตัวลูกหมีนับพันส่งท้ายปีเก่าต้อนรับปีใหม่ไปด้วยกัน!',
        statValue: 'Q4',
        orderIndex: 3,
        likesCount: 204
      }
    ],
    doodles: [],
    voiceTapes: [],
    miniGameScores: { flappy: {}, runner: {}, feast: {}, sneaky: {}, fishing: {}, slap: {} },
    shipHeartCount: 0,
    coupleWishes: [],
    galleryPhotos: [
      {
        id: 'gal-1',
        title: 'รูปคู่สุดน่ารัก Minor & Lee 💕',
        caption: 'ความทรงจำอบอุ่นของลูกหมีและเป็ด',
        imageUrl: '/images/relationship/couple-illustration.jpg',
        likesCount: 24,
        createdAt: now
      }
    ],
    clips: [],
    siteSettings: { ...DEFAULT_SITE_SETTINGS },
    quizFinalResults: {},
    quizHistory: [],
    activityLogs: [],
    personaResults: {},
    guestExtras: {},
    radarLogs: []
  };
}

export class AppStore {
  private data: PersistedData;
  private guestsByToken = new Map<string, GuestProfile>();
  private guestsById = new Map<string, GuestProfile>();
  private rateLimits = new Map<string, number>();
  private saveTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.data = this.load();
    this.rebuildGuestIndexes();
  }

  private rebuildGuestIndexes(): void {
    this.guestsByToken.clear();
    this.guestsById.clear();
    for (const g of this.data.guests) {
      this.guestsByToken.set(g.sessionToken, g);
      this.guestsById.set(g.id, g);
    }
  }

  async init(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }

    const prisma = await initPrisma();
    if (!prisma) {
      if (!fs.existsSync(DATA_FILE)) {
        try {
          fs.mkdirSync(DATA_DIR, { recursive: true });
          fs.writeFileSync(DATA_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
        } catch (err) {
          console.error('[Store] Failed to write initial JSON:', err);
        }
      }
      return;
    }

    try {
      const snapshotRow = await prisma.siteSetting.findUnique({
        where: { key: 'meekor_state_v1' }
      });
      if (snapshotRow?.valueJson && typeof snapshotRow.valueJson === 'object') {
        const parsed = snapshotRow.valueJson as Partial<PersistedData>;
        const seed = createSeedData();
        this.data = {
          guests: parsed.guests ?? seed.guests,
          quizzes: parsed.quizzes ?? seed.quizzes,
          wallMessages: parsed.wallMessages ?? seed.wallMessages,
          qaPrompts: parsed.qaPrompts ?? seed.qaPrompts,
          qaResponses: parsed.qaResponses ?? seed.qaResponses,
          recapItems: parsed.recapItems ?? seed.recapItems,
          shipHeartCount: typeof parsed.shipHeartCount === 'number' ? parsed.shipHeartCount : 0,
          coupleWishes: parsed.coupleWishes ?? [],
          doodles: parsed.doodles ?? seed.doodles,
          voiceTapes: parsed.voiceTapes ?? seed.voiceTapes,
          miniGameScores: {
            flappy: parsed.miniGameScores?.flappy ?? {},
            runner: parsed.miniGameScores?.runner ?? {},
            feast: parsed.miniGameScores?.feast ?? {},
            sneaky: parsed.miniGameScores?.sneaky ?? {},
            fishing: parsed.miniGameScores?.fishing ?? {},
            slap: parsed.miniGameScores?.slap ?? {}
          },
          runnerScoresRebalancedV1: parsed.runnerScoresRebalancedV1 ?? false,
          galleryPhotos: parsed.galleryPhotos ?? seed.galleryPhotos,
          clips: parsed.clips ?? seed.clips,
          siteSettings: { ...DEFAULT_SITE_SETTINGS, ...(parsed.siteSettings ?? {}) },
          quizFinalResults: parsed.quizFinalResults ?? {},
          quizHistory: parsed.quizHistory ?? [],
          activityLogs: parsed.activityLogs ?? [],
          personaResults: parsed.personaResults ?? {},
          guestExtras: parsed.guestExtras ?? {},
          radarLogs: parsed.radarLogs ?? []
        };
        this.rebuildGuestIndexes();
        this.rebalanceLegacyRunnerScoresIfNeeded();
        console.log('🐘 [PostgreSQL] Hydrated state from database');
      } else {
        await this.persistToPostgres(this.data);
        console.log('🐘 [PostgreSQL] Seeded initial state into database');
      }
    } catch (err) {
      console.error('[PostgreSQL] Failed to hydrate state:', err);
    }
  }

  private async persistToPostgres(snapshot: PersistedData): Promise<void> {
    const prisma = getPrisma();
    if (!prisma) return;
    try {
      await prisma.siteSetting.upsert({
        where: { key: 'meekor_state_v1' },
        update: { valueJson: JSON.parse(JSON.stringify(snapshot)) },
        create: { key: 'meekor_state_v1', valueJson: JSON.parse(JSON.stringify(snapshot)) }
      });
    } catch (err) {
      console.error('[PostgreSQL] Write-through failed:', err);
    }
  }

  private load(): PersistedData {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedData>;
        const seed = createSeedData();
        return {
          guests: parsed.guests ?? seed.guests,
          quizzes: parsed.quizzes ?? seed.quizzes,
          wallMessages: parsed.wallMessages ?? seed.wallMessages,
          qaPrompts: parsed.qaPrompts ?? seed.qaPrompts,
          qaResponses: parsed.qaResponses ?? seed.qaResponses,
          recapItems: parsed.recapItems ?? seed.recapItems,
          shipHeartCount: typeof parsed.shipHeartCount === 'number' ? parsed.shipHeartCount : 0,
          coupleWishes: parsed.coupleWishes ?? [],
          doodles: parsed.doodles ?? seed.doodles,
          voiceTapes: parsed.voiceTapes ?? seed.voiceTapes,
          miniGameScores: {
            flappy: parsed.miniGameScores?.flappy ?? {},
            runner: parsed.miniGameScores?.runner ?? {},
            feast: parsed.miniGameScores?.feast ?? {},
            sneaky: parsed.miniGameScores?.sneaky ?? {},
            fishing: parsed.miniGameScores?.fishing ?? {},
            slap: parsed.miniGameScores?.slap ?? {}
          },
          runnerScoresRebalancedV1: parsed.runnerScoresRebalancedV1 ?? false,
          galleryPhotos: parsed.galleryPhotos ?? seed.galleryPhotos,
          clips: parsed.clips ?? seed.clips,
          siteSettings: { ...DEFAULT_SITE_SETTINGS, ...(parsed.siteSettings ?? {}) },
          quizFinalResults: parsed.quizFinalResults ?? {},
          quizHistory: parsed.quizHistory ?? [],
          activityLogs: parsed.activityLogs ?? [],
          personaResults: parsed.personaResults ?? {},
          guestExtras: parsed.guestExtras ?? {},
          radarLogs: parsed.radarLogs ?? []
        };
      }
    } catch (err) {
      console.warn('[Store] Failed to load persisted JSON, using seed data:', err);
    }
    return createSeedData();
  }

  private scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      const snapshot = this.data;
      if (isPostgresActive()) {
        this.persistToPostgres(snapshot).catch(() => {});
        return;
      }
      try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(DATA_FILE, JSON.stringify(snapshot, null, 2), 'utf-8');
      } catch (err) {
        console.error('[Store] Failed to persist JSON:', err);
      }
    }, 2000);
  }

  // ---- Rate Limit ----
  checkRateLimit(key: string, cooldownMs: number): { allowed: boolean; retryAfterMs: number } {
    const now = Date.now();
    const expiresAt = this.rateLimits.get(key) ?? 0;
    if (expiresAt > now) {
      return { allowed: false, retryAfterMs: expiresAt - now };
    }
    this.rateLimits.set(key, now + cooldownMs);
    return { allowed: true, retryAfterMs: 0 };
  }

  // ---- Guests ----
  upsertGuest(displayName: string, sessionToken?: string): GuestProfile {
    if (sessionToken) {
      const existing = this.guestsByToken.get(sessionToken);
      if (existing) {
        existing.displayName = displayName;
        this.scheduleSave();
        return existing;
      }
    }
    const guest: GuestProfile = {
      id: crypto.randomUUID(),
      displayName,
      sessionToken: sessionToken || crypto.randomBytes(24).toString('hex'),
      isBanned: false,
      createdAt: new Date().toISOString()
    };
    this.data.guests.push(guest);
    this.guestsByToken.set(guest.sessionToken, guest);
    this.guestsById.set(guest.id, guest);
    this.scheduleSave();
    return guest;
  }

  getGuestByToken(sessionToken: string): GuestProfile | undefined {
    return this.guestsByToken.get(sessionToken);
  }

  getGuestById(guestId: string): GuestProfile | undefined {
    return this.guestsById.get(guestId);
  }

  banGuest(guestId: string, isBanned: boolean): GuestProfile | undefined {
    const guest = this.guestsById.get(guestId);
    if (!guest) return undefined;
    guest.isBanned = isBanned;
    this.scheduleSave();
    return guest;
  }

  deleteGuest(guestId: string): boolean {
    const idx = this.data.guests.findIndex((g) => g.id === guestId);
    if (idx === -1) return false;
    this.data.guests.splice(idx, 1);
    this.rebuildGuestIndexes();
    this.scheduleSave();
    return true;
  }

  // ---- Site Settings ----
  getSettings(): SiteSettings {
    return this.data.siteSettings;
  }

  updateSettings(patch: Partial<SiteSettings>): SiteSettings {
    this.data.siteSettings = { ...this.data.siteSettings, ...patch };
    this.scheduleSave();
    return this.data.siteSettings;
  }

  // ---- Quizzes ----
  listQuizzes(): Quiz[] {
    return this.data.quizzes;
  }

  getQuiz(quizId: string): Quiz | undefined {
    return this.data.quizzes.find((q) => q.id === quizId);
  }

  createQuiz(input: {
    title: string;
    description: string;
    questions: Omit<QuizQuestion, 'id' | 'quizId' | 'orderIndex'>[];
  }): Quiz {
    const quizId = crypto.randomUUID();
    const quiz: Quiz = {
      id: quizId,
      title: input.title,
      description: input.description,
      status: 'DRAFT',
      createdAt: new Date().toISOString(),
      questions: input.questions.map((q, idx) => ({
        ...q,
        id: crypto.randomUUID(),
        quizId,
        orderIndex: idx
      }))
    };
    this.data.quizzes.unshift(quiz);
    this.scheduleSave();
    return quiz;
  }

  updateQuiz(
    quizId: string,
    input: {
      title?: string;
      description?: string;
      status?: Quiz['status'];
      questions?: Omit<QuizQuestion, 'id' | 'quizId' | 'orderIndex'>[];
    }
  ): Quiz | undefined {
    const quiz = this.data.quizzes.find((q) => q.id === quizId);
    if (!quiz) return undefined;
    if (input.title !== undefined) quiz.title = input.title;
    if (input.description !== undefined) quiz.description = input.description;
    if (input.status !== undefined) quiz.status = input.status;
    if (input.questions !== undefined) {
      quiz.questions = input.questions.map((q, idx) => ({
        ...q,
        id: crypto.randomUUID(),
        quizId,
        orderIndex: idx
      }));
    }
    this.scheduleSave();
    return quiz;
  }

  deleteQuiz(quizId: string): boolean {
    const idx = this.data.quizzes.findIndex((q) => q.id === quizId);
    if (idx === -1) return false;
    this.data.quizzes.splice(idx, 1);
    this.scheduleSave();
    return true;
  }

  saveQuizFinalResults(
    quizId: string,
    quizTitle: string,
    results: Array<{
      guestId: string;
      displayName?: string;
      score: number;
      rank: number;
      correctCount: number;
      maxStreak: number;
    }>
  ): void {
    this.data.quizFinalResults[quizId] = {};
    const rankings = results.map((r) => {
      const displayName = r.displayName || this.guestsById.get(r.guestId)?.displayName || 'ผู้เล่น';
      this.data.quizFinalResults[quizId][r.guestId] = {
        score: r.score,
        rank: r.rank,
        correctCount: r.correctCount,
        maxStreak: r.maxStreak,
        quizTitle
      };
      return {
        guestId: r.guestId,
        displayName,
        score: r.score,
        rank: r.rank,
        correctCount: r.correctCount,
        maxStreak: r.maxStreak
      };
    });

    const run: QuizHistoryRun = {
      runId: crypto.randomUUID(),
      quizId,
      quizTitle,
      playerCount: rankings.length,
      finishedAt: new Date().toISOString(),
      rankings
    };
    this.data.quizHistory.unshift(run);
    if (this.data.quizHistory.length > 50) {
      this.data.quizHistory.length = 50;
    }

    const winner = rankings[0];
    this.addActivityLog({
      type: 'QUIZ_FINISH',
      actorName: winner ? winner.displayName : 'Live Quiz',
      summary: `จบเกม "${quizTitle}" (ผู้เล่น ${rankings.length} คน${winner ? ` • แชมป์: ${winner.displayName} ${winner.score} คะแนน` : ''})`
    });
    this.scheduleSave();
  }

  listGuests(): GuestProfile[] {
    return [...this.data.guests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  listQuizHistory(): QuizHistoryRun[] {
    return this.data.quizHistory;
  }

  addActivityLog(input: {
    type: ActivityLogType;
    actorName: string;
    summary: string;
    meta?: string;
  }): ActivityLogEntry {
    const entry: ActivityLogEntry = {
      id: crypto.randomUUID(),
      type: input.type,
      actorName: input.actorName,
      summary: input.summary,
      meta: input.meta,
      createdAt: new Date().toISOString()
    };
    this.data.activityLogs.unshift(entry);
    if (this.data.activityLogs.length > 500) {
      this.data.activityLogs.length = 500;
    }
    this.scheduleSave();
    return entry;
  }

  listActivityLogs(): ActivityLogEntry[] {
    return this.data.activityLogs;
  }

  getLatestGuestQuizResult(guestId: string) {
    const quizIds = Object.keys(this.data.quizFinalResults).reverse();
    for (const qId of quizIds) {
      const entry = this.data.quizFinalResults[qId]?.[guestId];
      if (entry) {
        return { quizId: qId, ...entry, totalPlayers: Object.keys(this.data.quizFinalResults[qId]).length };
      }
    }
    return null;
  }

  // ---- Message Wall ----
  listWallMessages(includeAll = false, viewerGuestId?: string): WallMessage[] {
    const items = includeAll
      ? this.data.wallMessages
      : this.data.wallMessages.filter((m) => m.status === 'APPROVED');
    return [...items]
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      })
      .map(({ likedBy, ...rest }) => ({
        ...rest,
        likedByMe: viewerGuestId ? Boolean(likedBy?.includes(viewerGuestId)) : undefined
      }));
  }

  addWallMessage(input: {
    guestId: string;
    authorName: string;
    content: string;
    cardTheme: WallMessage['cardTheme'];
    status: ModerationStatus;
  }): WallMessage {
    const msg: WallMessage = {
      id: crypto.randomUUID(),
      guestId: input.guestId,
      authorName: input.authorName,
      content: input.content,
      cardTheme: input.cardTheme,
      status: input.status,
      isPinned: false,
      likesCount: 0,
      createdAt: new Date().toISOString()
    };
    this.data.wallMessages.unshift(msg);
    this.scheduleSave();
    return msg;
  }

  updateWallMessage(
    id: string,
    patch: { status?: ModerationStatus; isPinned?: boolean }
  ): WallMessage | undefined {
    const msg = this.data.wallMessages.find((m) => m.id === id);
    if (!msg) return undefined;
    if (patch.status !== undefined) msg.status = patch.status;
    if (patch.isPinned !== undefined) msg.isPinned = patch.isPinned;
    this.scheduleSave();
    return msg;
  }

  deleteWallMessage(id: string): boolean {
    const idx = this.data.wallMessages.findIndex((m) => m.id === id);
    if (idx === -1) return false;
    this.data.wallMessages.splice(idx, 1);
    this.scheduleSave();
    return true;
  }

  clearWallMessages(): void {
    this.data.wallMessages = [];
    this.scheduleSave();
  }

  toggleLikeWallMessage(
    id: string,
    guestId: string
  ): { item: WallMessage; liked: boolean } | undefined {
    const msg = this.data.wallMessages.find((m) => m.id === id);
    if (!msg) return undefined;
    const set = new Set(msg.likedBy ?? []);
    let liked: boolean;
    if (set.has(guestId)) {
      set.delete(guestId);
      msg.likesCount = Math.max(0, (msg.likesCount ?? 0) - 1);
      liked = false;
    } else {
      set.add(guestId);
      msg.likesCount = (msg.likesCount ?? 0) + 1;
      liked = true;
    }
    msg.likedBy = Array.from(set);
    this.scheduleSave();
    const { likedBy: _omit, ...publicMsg } = msg;
    return { item: { ...publicMsg, likedByMe: liked }, liked };
  }

  // ---- Q&A & Polls ----
  listQAPrompts(includeInactive = false): QAPrompt[] {
    const prompts = includeInactive
      ? this.data.qaPrompts
      : this.data.qaPrompts.filter((p) => p.isActive);

    return prompts.map((p) => {
      const responses = this.data.qaResponses.filter(
        (r) => r.promptId === p.id && r.status === 'APPROVED'
      );
      const pollCounts =
        p.promptType === 'POLL'
          ? p.options.map((_, idx) => responses.filter((r) => r.optionIndex === idx).length)
          : undefined;
      return {
        ...p,
        pollCounts,
        totalResponses: responses.length
      };
    });
  }

  createQAPrompt(input: {
    questionText: string;
    promptType: QAPromptType;
    options: string[];
  }): QAPrompt {
    const prompt: QAPrompt = {
      id: crypto.randomUUID(),
      questionText: input.questionText,
      promptType: input.promptType,
      options: input.promptType === 'POLL' ? input.options : [],
      isActive: true,
      createdAt: new Date().toISOString()
    };
    this.data.qaPrompts.unshift(prompt);
    this.scheduleSave();
    return prompt;
  }

  updateQAPrompt(id: string, patch: { isActive?: boolean; questionText?: string }): QAPrompt | undefined {
    const prompt = this.data.qaPrompts.find((p) => p.id === id);
    if (!prompt) return undefined;
    if (patch.isActive !== undefined) prompt.isActive = patch.isActive;
    if (patch.questionText !== undefined) prompt.questionText = patch.questionText;
    this.scheduleSave();
    return prompt;
  }

  deleteQAPrompt(id: string): boolean {
    const idx = this.data.qaPrompts.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    this.data.qaPrompts.splice(idx, 1);
    this.data.qaResponses = this.data.qaResponses.filter((r) => r.promptId !== id);
    this.scheduleSave();
    return true;
  }

  listQAResponses(promptId?: string, includeAll = false): QAResponse[] {
    return this.data.qaResponses.filter((r) => {
      if (promptId && r.promptId !== promptId) return false;
      if (!includeAll && r.status !== 'APPROVED') return false;
      return true;
    });
  }

  submitQAResponse(input: {
    promptId: string;
    guestId: string;
    authorName: string;
    answerText: string | null;
    optionIndex: number | null;
    status: ModerationStatus;
  }): { response?: QAResponse; error?: string } {
    const prompt = this.data.qaPrompts.find((p) => p.id === input.promptId && p.isActive);
    if (!prompt) return { error: 'ไม่พบคำถามนี้ หรือปิดรับคำตอบแล้ว' };

    if (prompt.promptType === 'POLL') {
      const alreadyVoted = this.data.qaResponses.find(
        (r) => r.promptId === input.promptId && r.guestId === input.guestId
      );
      if (alreadyVoted) {
        alreadyVoted.optionIndex = input.optionIndex;
        this.scheduleSave();
        return { response: alreadyVoted };
      }
    }

    const res: QAResponse = {
      id: crypto.randomUUID(),
      promptId: input.promptId,
      guestId: input.guestId,
      authorName: input.authorName,
      answerText: input.answerText,
      optionIndex: input.optionIndex,
      status: input.status,
      createdAt: new Date().toISOString()
    };
    this.data.qaResponses.unshift(res);
    this.scheduleSave();
    return { response: res };
  }

  updateQAResponseStatus(id: string, status: ModerationStatus): QAResponse | undefined {
    const res = this.data.qaResponses.find((r) => r.id === id);
    if (!res) return undefined;
    res.status = status;
    this.scheduleSave();
    return res;
  }

  // ---- Recap Items ----
  listRecapItems(section?: RecapSection): RecapItem[] {
    const items = section
      ? this.data.recapItems.filter((i) => i.section === section)
      : this.data.recapItems;
    return [...items].sort((a, b) => a.orderIndex - b.orderIndex);
  }

  createRecapItem(input: Omit<RecapItem, 'id' | 'likesCount'>): RecapItem {
    const item: RecapItem = {
      ...input,
      id: crypto.randomUUID(),
      likesCount: 0
    };
    this.data.recapItems.push(item);
    this.scheduleSave();
    return item;
  }

  deleteRecapItem(id: string): boolean {
    const idx = this.data.recapItems.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    this.data.recapItems.splice(idx, 1);
    this.scheduleSave();
    return true;
  }

  likeRecapItem(id: string): RecapItem | undefined {
    const item = this.data.recapItems.find((i) => i.id === id);
    if (!item) return undefined;
    item.likesCount += 1;
    this.scheduleSave();
    return item;
  }

  // ---- Relationship Extras (Ship Heart Counter & Couple Wishes) ----
  getShipHeartCount(): number {
    return this.data.shipHeartCount ?? 0;
  }

  addShipHearts(delta: number): number {
    const safeDelta = Math.max(1, Math.min(10, Math.floor(delta || 1)));
    this.data.shipHeartCount = (this.data.shipHeartCount ?? 0) + safeDelta;
    this.scheduleSave();
    return this.data.shipHeartCount;
  }

  listCoupleWishes(): CoupleWish[] {
    return [...(this.data.coupleWishes ?? [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  addCoupleWish(input: {
    guestId: string;
    authorName: string;
    content: string;
    createdAt?: string;
  }): CoupleWish {
    if (!this.data.coupleWishes) this.data.coupleWishes = [];
    const wish: CoupleWish = {
      id: crypto.randomUUID(),
      guestId: input.guestId,
      authorName: input.authorName,
      content: input.content,
      createdAt: input.createdAt ?? new Date().toISOString()
    };
    this.data.coupleWishes.unshift(wish);
    this.scheduleSave();
    return wish;
  }

  addCoupleWishesBulk(
    items: Array<{ authorName: string; content: string; createdAt?: string }>,
    replaceSeeded = false
  ): CoupleWish[] {
    if (!this.data.coupleWishes) this.data.coupleWishes = [];
    if (replaceSeeded) {
      this.data.coupleWishes = this.data.coupleWishes.filter((w) => w.guestId !== 'community-seed');
    }
    const existingContents = new Set(this.data.coupleWishes.map((w) => w.content.trim()));
    const created: CoupleWish[] = [];
    for (const item of items) {
      const clean = item.content.trim();
      if (!clean || existingContents.has(clean)) continue;
      existingContents.add(clean);
      const wish: CoupleWish = {
        id: crypto.randomUUID(),
        guestId: 'community-seed',
        authorName: item.authorName.trim().slice(0, 40) || 'กำลังใจจากชาวแชท',
        content: clean.slice(0, 200),
        createdAt: item.createdAt ?? new Date().toISOString()
      };
      this.data.coupleWishes.unshift(wish);
      created.push(wish);
    }
    if (created.length > 0 || replaceSeeded) {
      this.scheduleSave();
    }
    return created;
  }

  deleteCoupleWish(id: string): boolean {
    if (!this.data.coupleWishes) return false;
    const idx = this.data.coupleWishes.findIndex((w) => w.id === id);
    if (idx === -1) return false;
    this.data.coupleWishes.splice(idx, 1);
    this.scheduleSave();
    return true;
  }

  // ---- Giveaway Pool ----
  getGiveawayPool(source: 'all' | 'wall' | 'quiz'): Array<{ guestId: string; displayName: string }> {
    const map = new Map<string, string>();
    if (source === 'wall') {
      for (const m of this.data.wallMessages) {
        if (m.status !== 'HIDDEN') map.set(m.guestId, m.authorName);
      }
    } else if (source === 'quiz') {
      const quizIds = Object.keys(this.data.quizFinalResults).reverse();
      if (quizIds.length > 0) {
        const latest = this.data.quizFinalResults[quizIds[0]];
        for (const guestId of Object.keys(latest)) {
          const g = this.data.guests.find((x) => x.id === guestId);
          map.set(guestId, g?.displayName ?? 'ชาวแชท');
        }
      }
    } else {
      for (const g of this.data.guests) {
        if (!g.isBanned) map.set(g.id, g.displayName);
      }
    }
    return Array.from(map.entries()).map(([guestId, displayName]) => ({ guestId, displayName }));
  }

  // ---- Doodles ----
  listDoodles(): DoodleItem[] {
    return [...this.data.doodles].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  addDoodle(input: { guestId: string; authorName: string; imageUrl: string }): DoodleItem {
    const item: DoodleItem = {
      id: crypto.randomUUID(),
      guestId: input.guestId,
      authorName: input.authorName,
      imageUrl: input.imageUrl,
      createdAt: new Date().toISOString()
    };
    this.data.doodles.unshift(item);
    this.scheduleSave();
    return item;
  }

  deleteDoodle(id: string): boolean {
    const idx = this.data.doodles.findIndex((d) => d.id === id);
    if (idx === -1) return false;
    this.data.doodles.splice(idx, 1);
    this.scheduleSave();
    return true;
  }

  clearDoodles(): void {
    this.data.doodles = [];
    this.scheduleSave();
  }

  // ---- Voice Tapes (Cassette Booth) ----
  listVoiceTapes(includeAll = false, viewerGuestId?: string): VoiceTapeItem[] {
    const items = includeAll
      ? [...this.data.voiceTapes]
      : this.data.voiceTapes.filter((t) => (t.status ?? 'APPROVED') === 'APPROVED');

    return items
      .sort((a, b) => {
        if (includeAll) {
          const order = { PENDING: 0, APPROVED: 1, HIDDEN: 2 } as const;
          const diff = order[a.status ?? 'APPROVED'] - order[b.status ?? 'APPROVED'];
          if (diff !== 0) return diff;
        }
        if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      })
      .map((t) => {
        const likedBy = t.likedBy ?? [];
        const { likedBy: _omit, ...rest } = t;
        return {
          ...rest,
          likesCount: t.likesCount ?? likedBy.length,
          likedByMe: viewerGuestId ? likedBy.includes(viewerGuestId) : false
        };
      });
  }

  addVoiceTape(input: {
    guestId: string;
    authorName: string;
    title: string;
    tag: string;
    tapeColor: VoiceTapeColor;
    voiceFilter: VoiceFilterType;
    audioUrl: string;
    durationSec: number;
    isMystery?: boolean;
    status: ModerationStatus;
  }): VoiceTapeItem {
    const item: VoiceTapeItem = {
      id: crypto.randomUUID(),
      guestId: input.guestId,
      authorName: input.authorName,
      title: input.title,
      tag: input.tag,
      tapeColor: input.tapeColor,
      voiceFilter: input.voiceFilter,
      audioUrl: input.audioUrl,
      durationSec: input.durationSec,
      isMystery: Boolean(input.isMystery),
      status: input.status,
      isPinned: false,
      likesCount: 0,
      likedBy: [],
      createdAt: new Date().toISOString()
    };
    this.data.voiceTapes.unshift(item);
    this.scheduleSave();
    return item;
  }

  updateVoiceTape(
    id: string,
    patch: { status?: ModerationStatus; isPinned?: boolean }
  ): VoiceTapeItem | null {
    const found = this.data.voiceTapes.find((t) => t.id === id);
    if (!found) return null;
    if (patch.status !== undefined) found.status = patch.status;
    if (patch.isPinned !== undefined) found.isPinned = patch.isPinned;
    this.scheduleSave();
    return found;
  }

  toggleVoiceTapeLike(id: string, guestId: string): VoiceTapeItem | null {
    const found = this.data.voiceTapes.find((t) => t.id === id);
    if (!found) return null;
    const likedBy = found.likedBy ?? [];
    const idx = likedBy.indexOf(guestId);
    if (idx === -1) {
      likedBy.push(guestId);
    } else {
      likedBy.splice(idx, 1);
    }
    found.likedBy = likedBy;
    found.likesCount = likedBy.length;
    this.scheduleSave();
    const { likedBy: _omit, ...rest } = found;
    return {
      ...rest,
      likesCount: found.likesCount,
      likedByMe: idx === -1
    };
  }

  deleteVoiceTape(id: string): VoiceTapeItem | null {
    const idx = this.data.voiceTapes.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    const [removed] = this.data.voiceTapes.splice(idx, 1);
    this.scheduleSave();
    return removed ?? null;
  }

  clearVoiceTapes(): VoiceTapeItem[] {
    const removed = [...this.data.voiceTapes];
    this.data.voiceTapes = [];
    this.scheduleSave();
    return removed;
  }

  // ---- Mini-Games Arcade & Leaderboards ----
  private ensureMiniGameBuckets(): void {
    const ids: MiniGameId[] = ['flappy', 'runner', 'feast', 'sneaky', 'fishing', 'slap'];
    if (!this.data.miniGameScores) {
      this.data.miniGameScores = {
        flappy: {},
        runner: {},
        feast: {},
        sneaky: {},
        fishing: {},
        slap: {}
      };
    }
    for (const id of ids) {
      if (!this.data.miniGameScores[id]) this.data.miniGameScores[id] = {};
    }
  }

  submitMiniGameScore(input: {
    gameId: MiniGameId;
    guestId: string;
    displayName: string;
    score: number;
    mascot: MascotCharacterId;
  }): { entry: MiniGameScoreEntry; isNewRecord: boolean } {
    this.ensureMiniGameBuckets();
    const bucket = this.data.miniGameScores[input.gameId];
    const existing = bucket[input.guestId];
    const safeScore = Math.max(0, Math.min(50000, Math.floor(input.score)));
    const isNewRecord = !existing || safeScore > existing.bestScore;

    const entry: MiniGameScoreEntry = {
      guestId: input.guestId,
      displayName: input.displayName,
      bestScore: isNewRecord ? safeScore : existing.bestScore,
      playsCount: (existing?.playsCount ?? 0) + 1,
      mascot: isNewRecord ? input.mascot : (existing?.mascot ?? input.mascot),
      updatedAt: isNewRecord ? new Date().toISOString() : (existing?.updatedAt ?? new Date().toISOString())
    };
    bucket[input.guestId] = entry;
    this.scheduleSave();
    return { entry, isNewRecord };
  }

  getMiniGamesLeaderboard(viewerGuestId?: string): MiniGamesLeaderboardResponse {
    this.ensureMiniGameBuckets();
    const sortEntries = (bucket: Record<string, MiniGameScoreEntry>) =>
      Object.values(bucket)
        .filter((e) => e.bestScore > 0)
        .sort((a, b) => {
          const diff = b.bestScore - a.bestScore;
          if (diff !== 0) return diff;
          return a.updatedAt.localeCompare(b.updatedAt);
        })
        .slice(0, 20);

    const gameIds: MiniGameId[] = ['flappy', 'runner', 'feast', 'sneaky', 'fishing', 'slap'];
    const leaderboards: Record<MiniGameId, MiniGameScoreEntry[]> = {
      flappy: sortEntries(this.data.miniGameScores.flappy),
      runner: sortEntries(this.data.miniGameScores.runner),
      feast: sortEntries(this.data.miniGameScores.feast),
      sneaky: sortEntries(this.data.miniGameScores.sneaky),
      fishing: sortEntries(this.data.miniGameScores.fishing),
      slap: sortEntries(this.data.miniGameScores.slap)
    };

    const RANK_POINTS = [100, 85, 72, 62, 54, 47, 41, 36, 32, 28, 25, 22, 20, 18, 16, 14, 13, 12, 11, 10];
    const pointsForRank = (idx: number) => RANK_POINTS[idx] ?? 10;

    const hallMap = new Map<string, MiniGameHallEntry>();
    for (const gid of gameIds) {
      leaderboards[gid].forEach((e, idx) => {
        const pts = pointsForRank(idx);
        let cur = hallMap.get(e.guestId);
        if (!cur) {
          cur = {
            guestId: e.guestId,
            displayName: e.displayName,
            totalScore: 0,
            flappyBest: 0,
            runnerBest: 0,
            feastBest: 0,
            sneakyBest: 0,
            fishingBest: 0,
            slapBest: 0,
            mascot: e.mascot
          };
          hallMap.set(e.guestId, cur);
        }
        cur.displayName = e.displayName;
        cur.totalScore += pts;
        if (gid === 'flappy') cur.flappyBest = e.bestScore;
        if (gid === 'runner') cur.runnerBest = e.bestScore;
        if (gid === 'feast') cur.feastBest = e.bestScore;
        if (gid === 'sneaky') cur.sneakyBest = e.bestScore;
        if (gid === 'fishing') cur.fishingBest = e.bestScore;
        if (gid === 'slap') cur.slapBest = e.bestScore;
      });
    }

    const hallOfFame = Array.from(hallMap.values())
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, 20);

    return {
      leaderboards,
      hallOfFame,
      myBest: {
        flappy: viewerGuestId ? (this.data.miniGameScores.flappy[viewerGuestId]?.bestScore ?? 0) : 0,
        runner: viewerGuestId ? (this.data.miniGameScores.runner[viewerGuestId]?.bestScore ?? 0) : 0,
        feast: viewerGuestId ? (this.data.miniGameScores.feast[viewerGuestId]?.bestScore ?? 0) : 0,
        sneaky: viewerGuestId ? (this.data.miniGameScores.sneaky[viewerGuestId]?.bestScore ?? 0) : 0,
        fishing: viewerGuestId ? (this.data.miniGameScores.fishing[viewerGuestId]?.bestScore ?? 0) : 0,
        slap: viewerGuestId ? (this.data.miniGameScores.slap[viewerGuestId]?.bestScore ?? 0) : 0
      }
    };
  }

  clearMiniGameScores(): void {
    this.data.miniGameScores = {
      flappy: {},
      runner: {},
      feast: {},
      sneaky: {},
      fishing: {},
      slap: {}
    };
    this.scheduleSave();
  }

  /**
   * One-time migration: smoothly scales down legacy Dash Runner scores (> 400)
   * recorded before the Fever Rush rebalance so old scores align with new runs.
   */
  private rebalanceLegacyRunnerScoresIfNeeded(): void {
    if (this.data.runnerScoresRebalancedV1) return;
    this.ensureMiniGameBuckets();
    let changed = false;
    for (const entry of Object.values(this.data.miniGameScores.runner)) {
      if (entry.bestScore > 400) {
        entry.bestScore = Math.round(400 + (entry.bestScore - 400) * 0.32);
        changed = true;
      }
    }
    this.data.runnerScoresRebalancedV1 = true;
    if (changed) {
      this.scheduleSave();
    }
  }

  // ---- Memory & Meme Gallery ----
  listGalleryPhotos(includeAll = false, viewerGuestId?: string): GalleryPhoto[] {
    const items = includeAll
      ? [...this.data.galleryPhotos]
      : this.data.galleryPhotos.filter((p) => (p.status ?? 'APPROVED') === 'APPROVED');

    return items
      .sort((a, b) => {
        if (includeAll) {
          const order = { PENDING: 0, APPROVED: 1, HIDDEN: 2 } as const;
          const sa = order[a.status ?? 'APPROVED'];
          const sb = order[b.status ?? 'APPROVED'];
          if (sa !== sb) return sa - sb;
        }
        if (b.likesCount !== a.likesCount) return b.likesCount - a.likesCount;
        return a.createdAt.localeCompare(b.createdAt);
      })
      .map(({ likedBy, ...rest }) => ({
        ...rest,
        likedByMe: viewerGuestId ? Boolean(likedBy?.includes(viewerGuestId)) : undefined
      }));
  }

  addGalleryPhoto(input: {
    title: string;
    caption: string;
    imageUrl: string;
    uploadedBy?: string;
    status?: ModerationStatus;
  }): GalleryPhoto {
    const item: GalleryPhoto = {
      id: crypto.randomUUID(),
      title: input.title,
      caption: input.caption,
      imageUrl: input.imageUrl,
      uploadedBy: input.uploadedBy || undefined,
      status: input.status ?? 'APPROVED',
      likesCount: 0,
      createdAt: new Date().toISOString()
    };
    this.data.galleryPhotos.push(item);
    this.scheduleSave();
    return item;
  }

  updateGalleryPhotoStatus(id: string, status: ModerationStatus): GalleryPhoto | undefined {
    const item = this.data.galleryPhotos.find((p) => p.id === id);
    if (!item) return undefined;
    item.status = status;
    this.scheduleSave();
    return item;
  }

  toggleLikeGalleryPhoto(
    id: string,
    guestId: string
  ): { item: GalleryPhoto; liked: boolean } | undefined {
    const item = this.data.galleryPhotos.find((p) => p.id === id);
    if (!item) return undefined;
    const set = new Set(item.likedBy ?? []);
    let liked: boolean;
    if (set.has(guestId)) {
      set.delete(guestId);
      item.likesCount = Math.max(0, item.likesCount - 1);
      liked = false;
    } else {
      set.add(guestId);
      item.likesCount += 1;
      liked = true;
    }
    item.likedBy = Array.from(set);
    this.scheduleSave();
    const { likedBy: _omit, ...publicItem } = item;
    return { item: { ...publicItem, likedByMe: liked }, liked };
  }

  deleteGalleryPhoto(id: string): boolean {
    const idx = this.data.galleryPhotos.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    this.data.galleryPhotos.splice(idx, 1);
    this.scheduleSave();
    return true;
  }

  // ---- TikTok Clips of the Year ----
  listClips(includeAll = false, viewerGuestId?: string): ClipItem[] {
    const items = includeAll
      ? [...this.data.clips]
      : this.data.clips.filter((c) => (c.status ?? 'APPROVED') === 'APPROVED');

    return items
      .sort((a, b) => {
        if (includeAll) {
          const order = { PENDING: 0, APPROVED: 1, HIDDEN: 2 } as const;
          const sa = order[a.status ?? 'APPROVED'];
          const sb = order[b.status ?? 'APPROVED'];
          if (sa !== sb) return sa - sb;
        }
        if (b.likesCount !== a.likesCount) return b.likesCount - a.likesCount;
        return a.createdAt.localeCompare(b.createdAt);
      })
      .map(({ likedBy, ...rest }) => ({
        ...rest,
        likedByMe: viewerGuestId ? Boolean(likedBy?.includes(viewerGuestId)) : undefined
      }));
  }

  addClip(input: {
    title: string;
    caption: string;
    tiktokUrl: string;
    videoId: string | null;
    thumbnailUrl?: string | null;
    uploadedBy?: string;
    status?: ModerationStatus;
  }): ClipItem {
    const item: ClipItem = {
      id: crypto.randomUUID(),
      title: input.title,
      caption: input.caption,
      tiktokUrl: input.tiktokUrl,
      videoId: input.videoId,
      thumbnailUrl: input.thumbnailUrl ?? null,
      uploadedBy: input.uploadedBy || undefined,
      status: input.status ?? 'APPROVED',
      likesCount: 0,
      createdAt: new Date().toISOString()
    };
    this.data.clips.push(item);
    this.scheduleSave();
    return item;
  }

  updateClipThumbnail(id: string, thumbnailUrl: string): void {
    const item = this.data.clips.find((c) => c.id === id);
    if (!item) return;
    item.thumbnailUrl = thumbnailUrl;
    this.scheduleSave();
  }

  updateClipStatus(id: string, status: ModerationStatus): ClipItem | undefined {
    const item = this.data.clips.find((c) => c.id === id);
    if (!item) return undefined;
    item.status = status;
    this.scheduleSave();
    return item;
  }

  toggleLikeClip(id: string, guestId: string): { item: ClipItem; liked: boolean } | undefined {
    const item = this.data.clips.find((c) => c.id === id);
    if (!item) return undefined;
    const set = new Set(item.likedBy ?? []);
    let liked: boolean;
    if (set.has(guestId)) {
      set.delete(guestId);
      item.likesCount = Math.max(0, item.likesCount - 1);
      liked = false;
    } else {
      set.add(guestId);
      item.likesCount += 1;
      liked = true;
    }
    item.likedBy = Array.from(set);
    this.scheduleSave();
    const { likedBy: _omit, ...publicItem } = item;
    return { item: { ...publicItem, likedByMe: liked }, liked };
  }

  deleteClip(id: string): boolean {
    const idx = this.data.clips.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    this.data.clips.splice(idx, 1);
    this.scheduleSave();
    return true;
  }

  // ---- Persona Game Global Stats ----
  recordPersonaResult(key: string, personaId: string) {
    if (!this.data.personaResults) this.data.personaResults = {};
    // Keep 1 entry per guest/session key so replaying updates their slot without inflating total %
    this.data.personaResults[key] = personaId;
    this.scheduleSave();
    return this.getPersonaStats(key);
  }

  getPersonaStats(viewerKey?: string) {
    const map = this.data.personaResults ?? {};
    const counts: Record<string, number> = {};
    let totalPlayers = 0;
    for (const pid of Object.values(map)) {
      counts[pid] = (counts[pid] ?? 0) + 1;
      totalPlayers += 1;
    }
    return {
      totalPlayers,
      counts,
      myPersonaId: viewerKey ? (map[viewerKey] ?? null) : null
    };
  }

  // ---- Public Community Stats ----
  getPublicStats() {
    const approvedPhotos = this.listGalleryPhotos(false);
    const approvedClips = this.listClips(false);
    const approvedWall = this.data.wallMessages.filter((m) => m.status === 'APPROVED').length;
    const activeGuests = this.data.guests.filter((g) => !g.isBanned).length;

    return {
      totalGuests: activeGuests,
      totalWallMessages: approvedWall,
      totalDoodles: this.data.doodles.length,
      totalVoiceTapes: this.data.voiceTapes.filter((t) => (t.status ?? 'APPROVED') === 'APPROVED').length,
      totalGallery: approvedPhotos.length,
      totalClips: approvedClips.length,
      topPhoto: approvedPhotos[0] ?? null,
      topClip: approvedClips[0] ?? null
    };
  }

  // ---- Achievements (16 badges across all activities) ----
  recordGuestShipHearts(guestId: string, count = 1): void {
    const safe = Math.max(1, Math.min(50, Math.floor(count)));
    const cur = this.data.guestExtras[guestId] ?? {};
    cur.shipHeartsSent = (cur.shipHeartsSent ?? 0) + safe;
    this.data.guestExtras[guestId] = cur;
    this.scheduleSave();
  }

  recordGuestCardCreated(guestId: string): void {
    const cur = this.data.guestExtras[guestId] ?? {};
    if (!cur.cardCreated) {
      cur.cardCreated = true;
      this.data.guestExtras[guestId] = cur;
      this.scheduleSave();
    }
  }

  recordGuestCardSecret(guestId: string): void {
    const cur = this.data.guestExtras[guestId] ?? {};
    if (!cur.cardSecret || !cur.cardCreated) {
      cur.cardCreated = true;
      cur.cardSecret = true;
      this.data.guestExtras[guestId] = cur;
      this.scheduleSave();
    }
  }

  getGuestAchievements(viewerGuestId?: string): AchievementsResponse {
    const activeGuests = this.data.guests.filter((g) => !g.isBanned);
    const totalGuests = Math.max(1, activeGuests.length);
    const nameToIds = new Map<string, string[]>();
    for (const g of activeGuests) {
      const key = g.displayName.trim().toLowerCase();
      const arr = nameToIds.get(key) ?? [];
      arr.push(g.id);
      nameToIds.set(key, arr);
    }

    // Pre-aggregate per guestId in O(N)
    const wallCount = new Map<string, number>();
    const wallMaxLikes = new Map<string, number>();
    const likesGiven = new Map<string, number>();
    for (const m of this.data.wallMessages) {
      wallCount.set(m.guestId, (wallCount.get(m.guestId) ?? 0) + 1);
      const likes = m.likesCount ?? 0;
      if (likes > (wallMaxLikes.get(m.guestId) ?? 0)) {
        wallMaxLikes.set(m.guestId, likes);
      }
      for (const likerId of m.likedBy ?? []) {
        likesGiven.set(likerId, (likesGiven.get(likerId) ?? 0) + 1);
      }
    }

    const doodleCount = new Map<string, number>();
    for (const d of this.data.doodles) {
      doodleCount.set(d.guestId, (doodleCount.get(d.guestId) ?? 0) + 1);
    }

    const coupleWishCount = new Map<string, number>();
    for (const w of this.data.coupleWishes) {
      coupleWishCount.set(w.guestId, (coupleWishCount.get(w.guestId) ?? 0) + 1);
    }

    const qaCount = new Map<string, number>();
    for (const r of this.data.qaResponses) {
      qaCount.set(r.guestId, (qaCount.get(r.guestId) ?? 0) + 1);
    }

    const approvedMediaCount = new Map<string, number>();
    const mediaMaxLikes = new Map<string, number>();
    for (const p of this.data.galleryPhotos) {
      for (const likerId of p.likedBy ?? []) {
        likesGiven.set(likerId, (likesGiven.get(likerId) ?? 0) + 1);
      }
      if ((p.status ?? 'APPROVED') !== 'APPROVED' || !p.uploadedBy) continue;
      const ids = nameToIds.get(p.uploadedBy.trim().toLowerCase()) ?? [];
      for (const gid of ids) {
        approvedMediaCount.set(gid, (approvedMediaCount.get(gid) ?? 0) + 1);
        if (p.likesCount > (mediaMaxLikes.get(gid) ?? 0)) {
          mediaMaxLikes.set(gid, p.likesCount);
        }
      }
    }
    for (const c of this.data.clips) {
      for (const likerId of c.likedBy ?? []) {
        likesGiven.set(likerId, (likesGiven.get(likerId) ?? 0) + 1);
      }
      if ((c.status ?? 'APPROVED') !== 'APPROVED' || !c.uploadedBy) continue;
      const ids = nameToIds.get(c.uploadedBy.trim().toLowerCase()) ?? [];
      for (const gid of ids) {
        approvedMediaCount.set(gid, (approvedMediaCount.get(gid) ?? 0) + 1);
        if (c.likesCount > (mediaMaxLikes.get(gid) ?? 0)) {
          mediaMaxLikes.set(gid, c.likesCount);
        }
      }
    }

    const quizPlayed = new Set<string>();
    const quizTop3 = new Set<string>();
    for (const run of this.data.quizHistory) {
      for (const r of run.rankings) {
        quizPlayed.add(r.guestId);
        if (r.rank <= 3) quizTop3.add(r.guestId);
      }
    }
    for (const qRes of Object.values(this.data.quizFinalResults)) {
      for (const [gid, r] of Object.entries(qRes)) {
        quizPlayed.add(gid);
        if (r.rank <= 3) quizTop3.add(gid);
      }
    }

    const secretFromLogs = new Set<string>();
    for (const log of this.data.activityLogs) {
      if (log.type === 'CARD_SECRET') {
        const ids = nameToIds.get(log.actorName.trim().toLowerCase()) ?? [];
        for (const gid of ids) secretFromLogs.add(gid);
      }
    }

    const evalGuest = (gid: string): Record<AchievementId, { progress: number; target: number; unlocked: boolean }> => {
      const extras = this.data.guestExtras[gid] ?? {};
      const hasSecret = Boolean(extras.cardSecret || secretFromLogs.has(gid));
      const hasCard = Boolean(extras.cardCreated || hasSecret);
      const wCnt = wallCount.get(gid) ?? 0;
      const dCnt = doodleCount.get(gid) ?? 0;
      const hasPersona = Boolean(this.data.personaResults[gid]);
      const lGiven = likesGiven.get(gid) ?? 0;
      const cwCnt = coupleWishCount.get(gid) ?? 0;
      const qCnt = qaCount.get(gid) ?? 0;
      const mCnt = approvedMediaCount.get(gid) ?? 0;
      const shipHearts = extras.shipHeartsSent ?? 0;
      const playedQuiz = quizPlayed.has(gid) ? 1 : 0;
      const wLikes = wallMaxLikes.get(gid) ?? 0;
      const mLikes = mediaMaxLikes.get(gid) ?? 0;
      const top3 = quizTop3.has(gid) ? 1 : 0;

      const base: Omit<Record<AchievementId, { progress: number; target: number; unlocked: boolean }>, 'legend_2026'> = {
        first_wall: { progress: Math.min(1, wCnt), target: 1, unlocked: wCnt >= 1 },
        first_doodle: { progress: Math.min(1, dCnt), target: 1, unlocked: dCnt >= 1 },
        persona_done: { progress: hasPersona ? 1 : 0, target: 1, unlocked: hasPersona },
        vip_card: { progress: hasCard ? 1 : 0, target: 1, unlocked: hasCard },
        supporter_heart: { progress: Math.min(1, lGiven), target: 1, unlocked: lGiven >= 1 },
        couple_wish: { progress: Math.min(1, cwCnt), target: 1, unlocked: cwCnt >= 1 },
        qa_voice: { progress: Math.min(1, qCnt), target: 1, unlocked: qCnt >= 1 },
        moment_keeper: { progress: Math.min(1, mCnt), target: 1, unlocked: mCnt >= 1 },
        ship_captain: { progress: Math.min(50, shipHearts), target: 50, unlocked: shipHearts >= 50 },
        quiz_challenger: { progress: playedQuiz, target: 1, unlocked: playedQuiz >= 1 },
        wall_viral: { progress: Math.min(15, wLikes), target: 15, unlocked: wLikes >= 15 },
        media_viral: { progress: Math.min(30, mLikes), target: 30, unlocked: mLikes >= 30 },
        super_fan_liker: { progress: Math.min(10, lGiven), target: 10, unlocked: lGiven >= 10 },
        quiz_podium: { progress: top3, target: 1, unlocked: top3 >= 1 },
        card_secret: { progress: hasSecret ? 1 : 0, target: 1, unlocked: hasSecret }
      };
      const unlockedOthers = Object.values(base).filter((b) => b.unlocked).length;
      return {
        ...base,
        legend_2026: { progress: Math.min(10, unlockedOthers), target: 10, unlocked: unlockedOthers >= 10 }
      };
    };

    const ALL_IDS: AchievementId[] = [
      'first_wall',
      'first_doodle',
      'persona_done',
      'vip_card',
      'supporter_heart',
      'couple_wish',
      'qa_voice',
      'moment_keeper',
      'ship_captain',
      'quiz_challenger',
      'wall_viral',
      'media_viral',
      'super_fan_liker',
      'quiz_podium',
      'card_secret',
      'legend_2026'
    ];

    const globalUnlockedCounts: Record<AchievementId, number> = Object.fromEntries(
      ALL_IDS.map((id) => [id, 0])
    ) as Record<AchievementId, number>;

    for (const g of activeGuests) {
      const res = evalGuest(g.id);
      for (const id of ALL_IDS) {
        if (res[id].unlocked) globalUnlockedCounts[id] += 1;
      }
    }

    const viewerRes = viewerGuestId ? evalGuest(viewerGuestId) : null;
    const items: AchievementProgressItem[] = ALL_IDS.map((id) => {
      const cnt = globalUnlockedCounts[id];
      const pct = activeGuests.length > 0 ? Math.round((cnt / totalGuests) * 1000) / 10 : 0;
      const v = viewerRes ? viewerRes[id] : { progress: 0, target: id === 'ship_captain' ? 50 : id === 'wall_viral' ? 15 : id === 'media_viral' ? 30 : id === 'super_fan_liker' || id === 'legend_2026' ? 10 : 1, unlocked: false };
      return {
        id,
        unlocked: v.unlocked,
        progress: v.progress,
        target: v.target,
        unlockedCount: cnt,
        unlockedPercent: pct
      };
    });

    return {
      totalGuests: activeGuests.length,
      unlockedCount: items.filter((i) => i.unlocked).length,
      totalCount: ALL_IDS.length,
      items
    };
  }

  // ---- Super Admin Cleanup Helpers ----
  addRadarLog(input: {
    category: RadarCategory;
    role: RadarActorRole;
    actorName: string;
    page: string;
    action: string;
    detail?: string;
  }): RadarLogEntry {
    if (!this.data.radarLogs) this.data.radarLogs = [];
    const entry: RadarLogEntry = {
      id: crypto.randomUUID(),
      category: input.category,
      role: input.role,
      actorName: input.actorName.slice(0, 48),
      page: input.page.slice(0, 120),
      action: input.action.slice(0, 160),
      detail: input.detail ? input.detail.slice(0, 220) : undefined,
      createdAt: new Date().toISOString()
    };
    this.data.radarLogs.unshift(entry);
    if (this.data.radarLogs.length > 600) {
      this.data.radarLogs = this.data.radarLogs.slice(0, 600);
    }
    this.scheduleSave();
    return entry;
  }

  listRadarLogs(limit = 600): RadarLogEntry[] {
    return (this.data.radarLogs ?? []).slice(0, limit);
  }

  clearRadarLogs(): void {
    this.data.radarLogs = [];
    this.scheduleSave();
  }
  clearGuestsAndQuizResults(): { removedGuests: number } {
    const removedGuests = this.data.guests.length;
    this.data.guests = [];
    this.rebuildGuestIndexes();
    this.data.quizFinalResults = {};
    this.scheduleSave();
    return { removedGuests };
  }

  clearLoadTestBots(): { removedBots: number } {
    const botIds = new Set(
      this.data.guests.filter((g) => g.displayName.startsWith('LookMee_Bot_')).map((g) => g.id)
    );
    this.data.guests = this.data.guests.filter((g) => !botIds.has(g.id));
    this.rebuildGuestIndexes();
    for (const qId of Object.keys(this.data.quizFinalResults)) {
      for (const bId of botIds) {
        delete this.data.quizFinalResults[qId][bId];
      }
    }
    this.scheduleSave();
    return { removedBots: botIds.size };
  }

  clearAllActivityForPreLive(): {
    removedGuests: number;
    removedWall: number;
    removedDoodles: number;
    removedVoiceTapes: number;
    removedQAResponses: number;
    resetGalleryLikes: number;
    resetClipLikes: number;
  } {
    const summary = {
      removedGuests: this.data.guests.length,
      removedWall: this.data.wallMessages.length,
      removedDoodles: this.data.doodles.length,
      removedVoiceTapes: this.data.voiceTapes.length,
      removedQAResponses: this.data.qaResponses.length,
      resetGalleryLikes: this.data.galleryPhotos.length,
      resetClipLikes: this.data.clips.length
    };
    this.data.guests = [];
    this.rebuildGuestIndexes();
    this.data.wallMessages = [];
    this.data.doodles = [];
    this.data.voiceTapes = [];
    this.data.miniGameScores = {
      flappy: {},
      runner: {},
      feast: {},
      sneaky: {},
      fishing: {},
      slap: {}
    };
    this.data.qaResponses = [];
    this.data.quizFinalResults = {};
    this.data.quizHistory = [];
    this.data.activityLogs = [];
    this.data.personaResults = {};
    this.data.guestExtras = {};
    // Reset test vote counts on photos, clips & recap without deleting uploaded items
    for (const p of this.data.galleryPhotos) {
      p.likesCount = 0;
      p.likedBy = [];
    }
    for (const c of this.data.clips) {
      c.likesCount = 0;
      c.likedBy = [];
    }
    for (const r of this.data.recapItems) {
      r.likesCount = 0;
    }
    this.scheduleSave();
    return summary;
  }
}
