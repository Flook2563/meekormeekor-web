export type QuizPhase =
  | 'IDLE'
  | 'LOBBY'
  | 'QUESTION'
  | 'REVEAL'
  | 'LEADERBOARD'
  | 'FINISHED';

export type ModerationStatus = 'PENDING' | 'APPROVED' | 'HIDDEN';

export type QAPromptType = 'OPEN_TEXT' | 'POLL';

export type RecapSection = 'WRAPPED' | 'TIMELINE';

export interface GuestProfile {
  id: string;
  displayName: string;
  sessionToken: string;
  isBanned: boolean;
  createdAt: string;
}

export type QuizQuestionType = 'MULTIPLE_CHOICE' | 'YES_NO' | 'OPEN_TEXT' | 'OPEN_JUDGE';

export interface QuizQuestion {
  id: string;
  quizId: string;
  orderIndex: number;
  questionType?: QuizQuestionType;
  questionText: string;
  imageUrl?: string | null;
  options: string[];
  correctIndex: number;
  timeLimitSec: number;
  basePoints: number;
}

export interface QuizQuestionPublic {
  id: string;
  orderIndex: number;
  totalQuestions: number;
  questionType?: QuizQuestionType;
  questionText: string;
  imageUrl?: string | null;
  options: string[];
  timeLimitSec: number;
  basePoints: number;
}

export interface Quiz {
  id: string;
  title: string;
  description: string;
  status: 'DRAFT' | 'ACTIVE' | 'FINISHED';
  questions: QuizQuestion[];
  createdAt: string;
}

export interface LeaderboardEntry {
  guestId: string;
  displayName: string;
  score: number;
  rank: number;
  streak: number;
  delta?: number;
}

export interface OpenAnswerGroup {
  key: string;
  label: string;
  variants: string[];
  count: number;
  approved: boolean;
}

export interface LiveQuizStatePublic {
  quizId: string | null;
  quizTitle: string;
  phase: QuizPhase;
  pinEnabled: boolean;
  roomPin: string | null;
  playerCount: number;
  questionIndex: number;
  totalQuestions: number;
  currentQuestion: QuizQuestionPublic | null;
  questionStartedAt: number | null;
  questionEndsAt: number | null;
  answeredCount: number;
  optionCounts: number[];
  correctIndex: number | null;
  openTextAnswers?: Array<{ authorName: string; text: string }>;
  openAnswerGroups?: OpenAnswerGroup[];
  leaderboard: LeaderboardEntry[];
  serverTime: number;
}

export interface PlayerQuizStatus {
  joined: boolean;
  hasAnswered: boolean;
  selectedOption: number | null;
  submittedText?: string | null;
  lastScoreDelta: number;
  lastCorrect: boolean | null;
  totalScore: number;
  rank: number | null;
  streak: number;
  totalPlayers: number;
}

export type WallCardTheme =
  | 'pink'
  | 'purple'
  | 'midnight'
  | 'gold'
  | 'mint'
  | 'peach'
  | 'lemon'
  | 'rose'
  | 'aurora';

export interface WallMessage {
  id: string;
  guestId: string;
  authorName: string;
  content: string;
  cardTheme: WallCardTheme;
  status: ModerationStatus;
  isPinned: boolean;
  likesCount?: number;
  likedBy?: string[];
  likedByMe?: boolean;
  createdAt: string;
}

export interface QAPrompt {
  id: string;
  questionText: string;
  promptType: QAPromptType;
  options: string[];
  isActive: boolean;
  createdAt: string;
  pollCounts?: number[];
  totalResponses?: number;
}

export interface QAResponse {
  id: string;
  promptId: string;
  guestId: string;
  authorName: string;
  answerText: string | null;
  optionIndex: number | null;
  status: ModerationStatus;
  createdAt: string;
}

export interface RecapItem {
  id: string;
  section: RecapSection;
  title: string;
  subtitle: string;
  statValue: string;
  mediaUrl?: string | null;
  orderIndex: number;
  likesCount: number;
}

export interface CoupleWish {
  id: string;
  guestId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface DoodleItem {
  id: string;
  guestId: string;
  authorName: string;
  imageUrl: string;
  createdAt: string;
}

export type VoiceTapeColor =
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

export type VoiceFilterType =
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

export interface VoiceTapeItem {
  id: string;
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
  isPinned?: boolean;
  likesCount?: number;
  likedBy?: string[];
  likedByMe?: boolean;
  createdAt: string;
}

export type MiniGameId = 'flappy' | 'runner' | 'feast' | 'sneaky' | 'fishing' | 'slap';

export type MascotCharacterId = 'bear' | 'duck';

export interface MiniGameScoreEntry {
  guestId: string;
  displayName: string;
  bestScore: number;
  playsCount: number;
  mascot: MascotCharacterId;
  updatedAt: string;
}

export interface MiniGameHallEntry {
  guestId: string;
  displayName: string;
  totalScore: number;
  flappyBest: number;
  runnerBest: number;
  feastBest: number;
  sneakyBest: number;
  fishingBest: number;
  slapBest: number;
  mascot: MascotCharacterId;
}

export interface MiniGamesLeaderboardResponse {
  leaderboards: Record<MiniGameId, MiniGameScoreEntry[]>;
  hallOfFame: MiniGameHallEntry[];
  myBest: Record<MiniGameId, number>;
}

export interface GalleryPhoto {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  uploadedBy?: string;
  status?: ModerationStatus;
  likesCount: number;
  likedBy?: string[];
  likedByMe?: boolean;
  createdAt: string;
}

export interface ClipItem {
  id: string;
  title: string;
  caption: string;
  tiktokUrl: string;
  videoId: string | null;
  thumbnailUrl?: string | null;
  uploadedBy?: string;
  status?: ModerationStatus;
  likesCount: number;
  likedBy?: string[];
  likedByMe?: boolean;
  createdAt: string;
}

export interface QuizHistoryEntry {
  guestId: string;
  displayName: string;
  score: number;
  rank: number;
  correctCount: number;
  maxStreak: number;
}

export interface QuizHistoryRun {
  runId: string;
  quizId: string;
  quizTitle: string;
  playerCount: number;
  finishedAt: string;
  rankings: QuizHistoryEntry[];
}

export type ActivityLogType =
  | 'CARD_SECRET'
  | 'CLIP_SUBMIT'
  | 'PHOTO_SUBMIT'
  | 'QUIZ_FINISH'
  | 'PERSONA'
  | 'COUPLE_WISH';

export interface ActivityLogEntry {
  id: string;
  type: ActivityLogType;
  actorName: string;
  summary: string;
  meta?: string;
  createdAt: string;
}

export type PersonaId =
  | 'troublemaker'
  | 'lurker'
  | 'captain'
  | 'supporter'
  | 'speedster'
  | 'laugher'
  | 'donator'
  | 'vod'
  | 'creative'
  | 'veteran';

export interface PersonaStatsResponse {
  totalPlayers: number;
  counts: Record<string, number>;
  myPersonaId?: PersonaId | null;
}

export type AchievementTier = 'EASY' | 'MEDIUM' | 'HARD' | 'SECRET';

export type AchievementId =
  | 'first_wall'
  | 'first_doodle'
  | 'persona_done'
  | 'vip_card'
  | 'supporter_heart'
  | 'couple_wish'
  | 'qa_voice'
  | 'moment_keeper'
  | 'ship_captain'
  | 'quiz_challenger'
  | 'wall_viral'
  | 'media_viral'
  | 'super_fan_liker'
  | 'quiz_podium'
  | 'card_secret'
  | 'legend_2026';

export interface AchievementProgressItem {
  id: AchievementId;
  unlocked: boolean;
  progress: number;
  target: number;
  unlockedPercent: number;
  unlockedCount: number;
}

export interface AchievementsResponse {
  totalGuests: number;
  unlockedCount: number;
  totalCount: number;
  items: AchievementProgressItem[];
}

export type RadarActorRole = 'guest' | 'admin' | 'superadmin' | 'anon';

export type RadarCategory = 'PAGE' | 'STAGE' | 'WISH_READ' | 'MEDIA' | 'ADMIN';

export interface RadarPresenceEntry {
  socketId: string;
  actorName: string;
  role: RadarActorRole;
  page: string;
  enteredAt: string;
  lastActiveAt: string;
}

export interface RadarLogEntry {
  id: string;
  category: RadarCategory;
  role: RadarActorRole;
  actorName: string;
  page: string;
  action: string;
  detail?: string;
  createdAt: string;
}

export interface RadarSnapshot {
  presence: RadarPresenceEntry[];
  logs: RadarLogEntry[];
}

export interface SiteSettings {
  quizEnabled: boolean;
  wallEnabled: boolean;
  qaEnabled: boolean;
  recapEnabled: boolean;
  cardEnabled: boolean;
  doodleEnabled: boolean;
  voiceEnabled: boolean;
  gamesEnabled: boolean;
  galleryEnabled: boolean;
  clipsEnabled: boolean;
  personaEnabled: boolean;
  wallAutoApprove: boolean;
  qaAutoApprove: boolean;
  voiceAutoApprove: boolean;
  galleryAutoApprove?: boolean;
  clipsAutoApprove?: boolean;
  eventTitle: string;
  eventDescription: string;
  streamerThankYouNote: string;
  streamerThankYouNotes: string[];
  coupleGirlName: string;
  coupleGirlNickname: string;
  coupleBoyName: string;
  coupleBoyNickname: string;
  firstMetDate: string;
  talkingStartDate: string;
  datingStartDate: string;
  coupleQuote: string;
  coupleImageUrl: string;
  coupleSongYoutubeUrl: string;
  coupleSongTitle: string;
  coupleSongAutoplay: boolean;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  quizEnabled: true,
  wallEnabled: true,
  qaEnabled: true,
  recapEnabled: true,
  cardEnabled: true,
  doodleEnabled: true,
  voiceEnabled: true,
  gamesEnabled: true,
  galleryEnabled: true,
  clipsEnabled: true,
  personaEnabled: true,
  wallAutoApprove: false,
  qaAutoApprove: true,
  voiceAutoApprove: true,
  galleryAutoApprove: false,
  clipsAutoApprove: false,
  eventTitle: 'MeekorMeekor Year-End Recap 2026',
  eventDescription:
    'ส่งท้ายปีเก่าไปด้วยกันกับ MeekorMeekor และชาวแชททุกคน! แค่ตั้งชื่อเล่นก็ร่วมเล่น Live Quiz, ฝากความในใจ, โหวตโมเมนต์แห่งปี และรับการ์ดที่ระลึกได้ทันที',
  streamerThankYouNote:
    'ขอบคุณชาวแชททุกคนที่อยู่ด้วยกันมาตลอดทั้งปีนะ! ปีหน้ามาสนุกด้วยกันอีกนะ 🐻💖',
  streamerThankYouNotes: [
    'ขอบคุณชาวแชททุกคนที่อยู่ด้วยกันมาตลอดทั้งปีนะ! ปีหน้ามาสนุกด้วยกันอีกนะ 🐻💖',
    'ขอให้ปีหน้าเป็นปีที่ใจดีกับทุกคนมากๆ นะ เหงาเมื่อไหร่ก็แวะมาหาในไลฟ์ได้เสมอ ✨',
    'เก่งมากเลยที่ผ่านปี 2026 มาได้! ปีหน้าขอให้มีแต่รอยยิ้มและดวงเฮงๆ น้า 💖🐾',
    'ขอบคุณที่เป็นกำลังใจให้กันทุกไลฟ์เลยนะ อยู่เป็นชาวแชทที่น่ารักด้วยกันไปนานๆ น้า 🎉'
  ],
  coupleGirlName: 'Minor Ekchaweng',
  coupleGirlNickname: 'ลูกหมี 🐻',
  coupleBoyName: 'Lee Sawada',
  coupleBoyNickname: 'เป็ด 🐥',
  firstMetDate: '2026-08-12',
  talkingStartDate: '2026-09-14',
  datingStartDate: '2026-09-27',
  coupleQuote: 'ขอบคุณที่เข้ามาเป็นเรื่องราวดีๆ ในทุกวันของกันและกันนะ 🐻💖🐥',
  coupleImageUrl: '/images/relationship/couple-illustration.jpg',
  coupleSongYoutubeUrl: '',
  coupleSongTitle: 'Our Special Song 🎵',
  coupleSongAutoplay: true
};

export const QUIZ_OPTION_STYLES = [
  { label: 'A', color: '#FF4D79', name: 'Pink' },
  { label: 'B', color: '#38BDF8', name: 'Cyan' },
  { label: 'C', color: '#FACC15', name: 'Gold' },
  { label: 'D', color: '#4ADE80', name: 'Green' }
] as const;
