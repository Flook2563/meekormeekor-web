import type { Server } from 'socket.io';
import type {
  LeaderboardEntry,
  LiveQuizStatePublic,
  OpenAnswerGroup,
  PlayerQuizStatus,
  Quiz,
  QuizPhase
} from '@meekor/shared';
import type { AppStore } from './store.js';
import { maskProfanity, sanitizeText } from './moderation.js';

/**
 * Normalizes Thai/English typed answers for grouping:
 * - trims, lowercases, removes spaces & trailing punctuation
 * - collapses repeated characters (e.g. "แฟนนน" / "แฟนนนน" -> "แฟน", "เป็ดดด" -> "เป็ด")
 */
function normalizeAnswerGroupKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s!?.,~ๆ'"()]+/g, '')
    .replace(/(.)\1+/gu, '$1');
}

interface PlayerRuntime {
  guestId: string;
  displayName: string;
  score: number;
  streak: number;
  maxStreak: number;
  correctCount: number;
  lastScoreDelta: number;
  lastCorrect: boolean | null;
  selectedOption: number | null;
  submittedText: string | null;
  cachedRank: number | null;
}

export class QuizEngine {
  private io: Server;
  private store: AppStore;

  private activeQuiz: Quiz | null = null;
  private phase: QuizPhase = 'IDLE';
  private pinEnabled = false;
  private roomPin: string | null = null;
  private questionIndex = -1;
  private questionStartedAt: number | null = null;
  private questionEndsAt: number | null = null;

  private players = new Map<string, PlayerRuntime>();
  private answeredSet = new Set<string>();
  private optionCounts: number[] = [0, 0, 0, 0];
  private openTextSubmissions: Array<{
    guestId: string;
    authorName: string;
    text: string;
    groupKey: string;
    remainingMs: number;
    totalMs: number;
  }> = [];
  private revealedOpenAnswers: Array<{ authorName: string; text: string }> = [];
  private approvedGroupKeys = new Set<string>();
  private judgeScoreSnapshots = new Map<
    string,
    { score: number; streak: number; maxStreak: number; correctCount: number }
  >();

  private questionTimer: NodeJS.Timeout | null = null;
  private statsBroadcastTimer: NodeJS.Timeout | null = null;
  private statsDirty = false;

  constructor(io: Server, store: AppStore) {
    this.io = io;
    this.store = store;

    // Throttle live player/answer counters to OBS & Admin every 300ms (safe for 1,500+ concurrent users)
    this.statsBroadcastTimer = setInterval(() => {
      if (!this.statsDirty) return;
      this.statsDirty = false;
      this.io.to('quiz:room').emit('quiz:stats', {
        playerCount: this.players.size,
        answeredCount: this.answeredSet.size,
        serverTime: Date.now()
      });
    }, 300);
  }

  private generatePin(): string {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  private clearQuestionTimer(): void {
    if (this.questionTimer) {
      clearTimeout(this.questionTimer);
      this.questionTimer = null;
    }
  }

  private computeSortedPlayers(): PlayerRuntime[] {
    return Array.from(this.players.values()).sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.correctCount - a.correctCount;
    });
  }

  private getTopLeaderboard(limit = 10): LeaderboardEntry[] {
    const sorted = this.computeSortedPlayers();
    return sorted.slice(0, limit).map((p, idx) => ({
      guestId: p.guestId,
      displayName: p.displayName,
      score: p.score,
      rank: idx + 1,
      streak: p.streak,
      delta: p.lastScoreDelta
    }));
  }

  getPublicState(): LiveQuizStatePublic {
    const currentQ =
      this.activeQuiz && this.questionIndex >= 0
        ? this.activeQuiz.questions[this.questionIndex] ?? null
        : null;

    const showAnswer =
      this.phase === 'REVEAL' || this.phase === 'LEADERBOARD' || this.phase === 'FINISHED';

    return {
      quizId: this.activeQuiz?.id ?? null,
      quizTitle: this.activeQuiz?.title ?? '',
      phase: this.phase,
      pinEnabled: this.pinEnabled,
      roomPin: this.pinEnabled ? this.roomPin : null,
      playerCount: this.players.size,
      questionIndex: this.questionIndex,
      totalQuestions: this.activeQuiz?.questions.length ?? 0,
      currentQuestion: currentQ
        ? {
            id: currentQ.id,
            orderIndex: currentQ.orderIndex,
            totalQuestions: this.activeQuiz?.questions.length ?? 0,
            questionType: currentQ.questionType ?? 'MULTIPLE_CHOICE',
            questionText: currentQ.questionText,
            imageUrl: currentQ.imageUrl,
            options: currentQ.options,
            timeLimitSec: currentQ.timeLimitSec,
            basePoints: currentQ.basePoints
          }
        : null,
      questionStartedAt: this.questionStartedAt,
      questionEndsAt: this.questionEndsAt,
      answeredCount: this.answeredSet.size,
      optionCounts: showAnswer ? [...this.optionCounts] : [],
      correctIndex:
        showAnswer &&
        currentQ &&
        ((currentQ.questionType ?? 'MULTIPLE_CHOICE') === 'MULTIPLE_CHOICE' ||
          currentQ.questionType === 'YES_NO')
          ? currentQ.correctIndex
          : null,
      openTextAnswers:
        showAnswer && currentQ?.questionType === 'OPEN_TEXT' ? [...this.revealedOpenAnswers] : [],
      openAnswerGroups:
        showAnswer && currentQ?.questionType === 'OPEN_JUDGE' ? this.computeOpenAnswerGroups() : [],
      leaderboard:
        this.phase === 'LEADERBOARD' || this.phase === 'FINISHED'
          ? this.getTopLeaderboard(10)
          : [],
      serverTime: Date.now()
    };
  }

  getPlayerStatus(guestId: string): PlayerQuizStatus {
    const player = this.players.get(guestId);
    if (!player) {
      return {
        joined: false,
        hasAnswered: false,
        selectedOption: null,
        submittedText: null,
        lastScoreDelta: 0,
        lastCorrect: null,
        totalScore: 0,
        rank: null,
        streak: 0,
        totalPlayers: this.players.size
      };
    }

    return {
      joined: true,
      hasAnswered: this.answeredSet.has(guestId),
      selectedOption: player.selectedOption,
      submittedText: player.submittedText,
      lastScoreDelta: player.lastScoreDelta,
      lastCorrect: player.lastCorrect,
      totalScore: player.score,
      rank: player.cachedRank,
      streak: player.streak,
      totalPlayers: this.players.size
    };
  }

  private broadcastState(): void {
    this.io.to('quiz:room').emit('quiz:state', this.getPublicState());
  }

  private broadcastIndividualRanks(): void {
    const sorted = this.computeSortedPlayers();
    const totalPlayers = sorted.length;
    sorted.forEach((player, idx) => {
      player.cachedRank = idx + 1;
      this.io.to(`guest:${player.guestId}`).emit('quiz:playerStatus', {
        joined: true,
        hasAnswered: this.answeredSet.has(player.guestId),
        selectedOption: player.selectedOption,
        submittedText: player.submittedText,
        lastScoreDelta: player.lastScoreDelta,
        lastCorrect: player.lastCorrect,
        totalScore: player.score,
        rank: player.cachedRank,
        streak: player.streak,
        totalPlayers
      } satisfies PlayerQuizStatus);
    });
  }

  // ---- Admin Controls ----
  openLobby(
    quizId: string,
    options: { pinEnabled: boolean; shuffleQuestions?: boolean; shuffleOptions?: boolean }
  ): { ok: boolean; error?: string } {
    const quiz = this.store.getQuiz(quizId);
    if (!quiz) return { ok: false, error: 'ไม่พบชุดคำถามที่เลือก' };
    if (quiz.questions.length === 0) return { ok: false, error: 'ชุดคำถามนี้ยังไม่มีข้อคำถาม' };

    // Deep-clone questions so shuffling never mutates the saved quiz in DB
    let runtimeQuestions = quiz.questions.map((q) => ({
      ...q,
      options: [...q.options]
    }));

    if (options.shuffleQuestions) {
      for (let i = runtimeQuestions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [runtimeQuestions[i], runtimeQuestions[j]] = [runtimeQuestions[j], runtimeQuestions[i]];
      }
      runtimeQuestions = runtimeQuestions.map((q, idx) => ({ ...q, orderIndex: idx }));
    }

    if (options.shuffleOptions) {
      runtimeQuestions = runtimeQuestions.map((q) => {
        if ((q.questionType ?? 'MULTIPLE_CHOICE') !== 'MULTIPLE_CHOICE' || q.options.length < 2) {
          return q;
        }
        const indexed = q.options.map((text, idx) => ({ text, isCorrect: idx === q.correctIndex }));
        for (let i = indexed.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
        }
        return {
          ...q,
          options: indexed.map((x) => x.text),
          correctIndex: indexed.findIndex((x) => x.isCorrect)
        };
      });
    }

    this.clearQuestionTimer();
    this.activeQuiz = { ...quiz, questions: runtimeQuestions };
    this.phase = 'LOBBY';
    this.pinEnabled = options.pinEnabled;
    this.roomPin = options.pinEnabled ? this.generatePin() : null;
    this.questionIndex = -1;
    this.questionStartedAt = null;
    this.questionEndsAt = null;
    this.players.clear();
    this.answeredSet.clear();
    this.optionCounts = [0, 0, 0, 0];
    this.openTextSubmissions = [];
    this.revealedOpenAnswers = [];
    this.approvedGroupKeys.clear();
    this.judgeScoreSnapshots.clear();

    this.broadcastState();
    return { ok: true };
  }

  togglePin(pinEnabled: boolean): void {
    this.pinEnabled = pinEnabled;
    this.roomPin = pinEnabled ? this.roomPin || this.generatePin() : null;
    this.broadcastState();
  }

  nextQuestion(): { ok: boolean; error?: string } {
    if (!this.activeQuiz) return { ok: false, error: 'ยังไม่ได้เปิดห้อง Quiz' };
    const nextIdx = this.questionIndex + 1;
    if (nextIdx >= this.activeQuiz.questions.length) {
      return this.finishQuiz();
    }

    this.clearQuestionTimer();
    this.questionIndex = nextIdx;
    this.phase = 'QUESTION';
    this.answeredSet.clear();
    const q = this.activeQuiz.questions[nextIdx];
    this.optionCounts = new Array(q.options.length).fill(0);
    this.openTextSubmissions = [];
    this.revealedOpenAnswers = [];
    this.approvedGroupKeys.clear();
    this.judgeScoreSnapshots.clear();

    for (const player of this.players.values()) {
      player.selectedOption = null;
      player.submittedText = null;
      player.lastScoreDelta = 0;
      player.lastCorrect = null;
      if (q.questionType === 'OPEN_JUDGE') {
        this.judgeScoreSnapshots.set(player.guestId, {
          score: player.score,
          streak: player.streak,
          maxStreak: player.maxStreak,
          correctCount: player.correctCount
        });
      }
    }

    const now = Date.now();
    this.questionStartedAt = now;
    this.questionEndsAt = now + q.timeLimitSec * 1000;

    this.questionTimer = setTimeout(() => {
      if (this.phase === 'QUESTION') {
        this.revealAnswer();
      }
    }, q.timeLimitSec * 1000);

    this.broadcastState();
    this.broadcastIndividualRanks();
    return { ok: true };
  }

  private computeOpenAnswerGroups(limit = 30): OpenAnswerGroup[] {
    const groups = new Map<
      string,
      { key: string; countsByText: Map<string, number>; total: number }
    >();
    for (const sub of this.openTextSubmissions) {
      const key = sub.groupKey || sub.text.toLowerCase();
      let g = groups.get(key);
      if (!g) {
        g = { key, countsByText: new Map(), total: 0 };
        groups.set(key, g);
      }
      g.total += 1;
      g.countsByText.set(sub.text, (g.countsByText.get(sub.text) ?? 0) + 1);
    }

    return Array.from(groups.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, limit)
      .map((g) => {
        const sortedVariants = Array.from(g.countsByText.entries()).sort((a, b) => {
          if (b[1] !== a[1]) return b[1] - a[1];
          return a[0].length - b[0].length;
        });
        const label = sortedVariants[0]?.[0] ?? g.key;
        const variants = sortedVariants.slice(0, 4).map(([t]) => t);
        return {
          key: g.key,
          label,
          variants,
          count: g.total,
          approved: this.approvedGroupKeys.has(g.key)
        };
      });
  }

  toggleJudgeGroup(groupKey: string): { ok: boolean; error?: string } {
    if (!this.activeQuiz || this.phase !== 'REVEAL') {
      return { ok: false, error: 'กดตรวจคำตอบได้เฉพาะช่วงเฉลยเท่านั้น' };
    }
    const q = this.activeQuiz.questions[this.questionIndex];
    if (!q || q.questionType !== 'OPEN_JUDGE') {
      return { ok: false, error: 'ข้อนี้ไม่ใช่โหมดตรวจคำตอบแบบรวมกลุ่ม' };
    }

    if (this.approvedGroupKeys.has(groupKey)) {
      this.approvedGroupKeys.delete(groupKey);
    } else {
      this.approvedGroupKeys.add(groupKey);
    }

    // Recompute all players' scores for this question deterministically from pre-question snapshots
    const subByGuest = new Map(this.openTextSubmissions.map((s) => [s.guestId, s]));
    for (const player of this.players.values()) {
      const snap = this.judgeScoreSnapshots.get(player.guestId) ?? {
        score: player.score,
        streak: player.streak,
        maxStreak: player.maxStreak,
        correctCount: player.correctCount
      };
      const sub = subByGuest.get(player.guestId);
      if (sub && this.approvedGroupKeys.has(sub.groupKey)) {
        const nextStreak = snap.streak + 1;
        const speedBonus = Math.round(q.basePoints * (sub.remainingMs / sub.totalMs));
        const streakBonus = nextStreak >= 3 ? 100 : 0;
        const earned = q.basePoints + speedBonus + streakBonus;
        player.score = snap.score + earned;
        player.streak = nextStreak;
        player.maxStreak = Math.max(snap.maxStreak, nextStreak);
        player.correctCount = snap.correctCount + 1;
        player.lastScoreDelta = earned;
        player.lastCorrect = true;
      } else {
        player.score = snap.score;
        player.streak = 0;
        player.maxStreak = snap.maxStreak;
        player.correctCount = snap.correctCount;
        player.lastScoreDelta = 0;
        player.lastCorrect = false;
      }
    }

    this.broadcastState();
    this.broadcastIndividualRanks();
    return { ok: true };
  }

  private sampleOpenAnswers(limit = 8): Array<{ authorName: string; text: string }> {
    const pool = [...this.openTextSubmissions];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, limit).map(({ authorName, text }) => ({ authorName, text }));
  }

  rerollOpenAnswers(): { ok: boolean; error?: string } {
    if (!this.activeQuiz || this.phase !== 'REVEAL') {
      return { ok: false, error: 'สุ่มคำตอบเพิ่มได้เฉพาะตอนเฉลยเท่านั้น' };
    }
    const q = this.activeQuiz.questions[this.questionIndex];
    if (q?.questionType !== 'OPEN_TEXT') {
      return { ok: false, error: 'ข้อนี้ไม่ใช่คำถามปลายเปิด' };
    }
    this.revealedOpenAnswers = this.sampleOpenAnswers(8);
    this.broadcastState();
    return { ok: true };
  }

  revealAnswer(): { ok: boolean; error?: string } {
    if (!this.activeQuiz || this.phase !== 'QUESTION') {
      return { ok: false, error: 'ไม่ได้อยู่ในช่วงตอบคำถาม' };
    }
    this.clearQuestionTimer();
    this.phase = 'REVEAL';

    const currentQ = this.activeQuiz.questions[this.questionIndex];
    const qType = currentQ?.questionType ?? 'MULTIPLE_CHOICE';

    if (qType === 'OPEN_TEXT') {
      this.revealedOpenAnswers = this.sampleOpenAnswers(8);
      // Open-ended fun questions never break player streaks
      for (const player of this.players.values()) {
        if (!this.answeredSet.has(player.guestId)) {
          player.lastCorrect = false;
          player.lastScoreDelta = 0;
        }
      }
    } else if (qType === 'OPEN_JUDGE') {
      // Wait for streamer/admin to tick approved groups; mark unanswered as wrong
      for (const player of this.players.values()) {
        if (!this.answeredSet.has(player.guestId)) {
          player.streak = 0;
          player.lastCorrect = false;
          player.lastScoreDelta = 0;
        } else {
          player.lastCorrect = null; // pending judge
          player.lastScoreDelta = 0;
        }
      }
    } else if (qType === 'YES_NO' && currentQ.correctIndex === -1) {
      // Side-pick poll mode: never break player streaks
      for (const player of this.players.values()) {
        if (!this.answeredSet.has(player.guestId)) {
          player.lastCorrect = false;
          player.lastScoreDelta = 0;
        }
      }
    } else {
      // Reset streak for players who did not answer multiple-choice questions
      for (const player of this.players.values()) {
        if (!this.answeredSet.has(player.guestId)) {
          player.streak = 0;
          player.lastCorrect = false;
          player.lastScoreDelta = 0;
        }
      }
    }

    this.broadcastState();
    this.broadcastIndividualRanks();
    return { ok: true };
  }

  extendTime(extraSec = 10): { ok: boolean; error?: string } {
    if (!this.activeQuiz || this.phase !== 'QUESTION' || !this.questionEndsAt) {
      return { ok: false, error: 'สามารถต่อเวลาได้เฉพาะตอนกำลังตอบคำถามเท่านั้น' };
    }
    const now = Date.now();
    this.questionEndsAt = Math.max(now, this.questionEndsAt) + extraSec * 1000;
    const remainingMs = Math.max(1000, this.questionEndsAt - now);

    this.clearQuestionTimer();
    this.questionTimer = setTimeout(() => {
      if (this.phase === 'QUESTION') {
        this.revealAnswer();
      }
    }, remainingMs);

    this.broadcastState();
    return { ok: true };
  }

  showLeaderboard(): { ok: boolean; error?: string } {
    if (!this.activeQuiz) return { ok: false, error: 'ยังไม่ได้เปิดห้อง Quiz' };
    this.clearQuestionTimer();
    this.phase = 'LEADERBOARD';
    this.broadcastState();
    this.broadcastIndividualRanks();
    return { ok: true };
  }

  finishQuiz(): { ok: boolean; error?: string } {
    if (!this.activeQuiz) return { ok: false, error: 'ยังไม่ได้เปิดห้อง Quiz' };
    this.clearQuestionTimer();
    this.phase = 'FINISHED';

    const sorted = this.computeSortedPlayers();
    this.store.saveQuizFinalResults(
      this.activeQuiz.id,
      this.activeQuiz.title,
      sorted.map((p, idx) => ({
        guestId: p.guestId,
        displayName: p.displayName,
        score: p.score,
        rank: idx + 1,
        correctCount: p.correctCount,
        maxStreak: p.maxStreak
      }))
    );

    this.broadcastState();
    this.broadcastIndividualRanks();
    return { ok: true };
  }

  resetQuiz(): void {
    this.clearQuestionTimer();
    this.activeQuiz = null;
    this.phase = 'IDLE';
    this.questionIndex = -1;
    this.questionStartedAt = null;
    this.questionEndsAt = null;
    this.players.clear();
    this.answeredSet.clear();
    this.optionCounts = [0, 0, 0, 0];
    this.openTextSubmissions = [];
    this.revealedOpenAnswers = [];
    this.approvedGroupKeys.clear();
    this.judgeScoreSnapshots.clear();
    this.broadcastState();
  }

  // ---- Player Actions ----
  joinPlayer(
    guestId: string,
    displayName: string,
    pin?: string
  ): { ok: boolean; error?: string; status?: PlayerQuizStatus } {
    if (this.phase === 'IDLE' || !this.activeQuiz) {
      return { ok: false, error: 'ตอนนี้ยังไม่ได้เปิดห้อง Quiz รอสตรีมเมอร์เปิดห้องนะ!' };
    }

    const existing = this.players.get(guestId);
    if (!existing && this.pinEnabled) {
      if (!pin || pin.trim() !== this.roomPin) {
        return { ok: false, error: 'รหัสห้อง (Room PIN) ไม่ถูกต้อง ลองดูที่หน้าจอไลฟ์นะ!' };
      }
    }

    if (!existing) {
      this.players.set(guestId, {
        guestId,
        displayName,
        score: 0,
        streak: 0,
        maxStreak: 0,
        correctCount: 0,
        lastScoreDelta: 0,
        lastCorrect: null,
        selectedOption: null,
        submittedText: null,
        cachedRank: null
      });
      this.statsDirty = true;
    } else if (this.phase === 'LOBBY') {
      existing.displayName = displayName;
    }

    return { ok: true, status: this.getPlayerStatus(guestId) };
  }

  submitAnswer(
    guestId: string,
    optionIndex: number
  ): { ok: boolean; error?: string; status?: PlayerQuizStatus } {
    if (this.phase !== 'QUESTION' || !this.activeQuiz) {
      return { ok: false, error: 'หมดเวลาตอบคำถามแล้ว' };
    }
    const player = this.players.get(guestId);
    if (!player) {
      return { ok: false, error: 'กรุณาเข้าร่วมห้อง Quiz ก่อนตอบคำถาม' };
    }
    if (this.answeredSet.has(guestId)) {
      return { ok: false, error: 'คุณตอบข้อนี้ไปแล้ว' };
    }

    const question = this.activeQuiz.questions[this.questionIndex];
    const qType = question?.questionType ?? 'MULTIPLE_CHOICE';
    if (!question || (qType !== 'MULTIPLE_CHOICE' && qType !== 'YES_NO')) {
      return { ok: false, error: 'ข้อนี้เป็นคำถามปลายเปิด กรุณาพิมพ์คำตอบ' };
    }
    if (optionIndex < 0 || optionIndex >= question.options.length) {
      return { ok: false, error: 'ตัวเลือกไม่ถูกต้อง' };
    }

    const now = Date.now();
    const endsAt = this.questionEndsAt ?? now;
    const totalMs = Math.max(1000, question.timeLimitSec * 1000);
    const remainingMs = Math.max(0, Math.min(totalMs, endsAt - now));

    this.answeredSet.add(guestId);
    this.optionCounts[optionIndex] = (this.optionCounts[optionIndex] ?? 0) + 1;
    player.selectedOption = optionIndex;

    if (qType === 'YES_NO' && question.correctIndex === -1) {
      // Side-pick poll mode: everyone who votes in time gets equal bonus points!
      const bonus = question.basePoints;
      player.score += bonus;
      player.correctCount += 1;
      player.lastScoreDelta = bonus;
      player.lastCorrect = true;
    } else {
      const isCorrect = optionIndex === question.correctIndex;
      if (isCorrect) {
        player.correctCount += 1;
        player.streak += 1;
        if (player.streak > player.maxStreak) {
          player.maxStreak = player.streak;
        }
        const speedBonus = Math.round(question.basePoints * (remainingMs / totalMs));
        const streakBonus = player.streak >= 3 ? 100 : 0;
        const earned = question.basePoints + speedBonus + streakBonus;
        player.score += earned;
        player.lastScoreDelta = earned;
        player.lastCorrect = true;
      } else {
        player.streak = 0;
        player.lastScoreDelta = 0;
        player.lastCorrect = false;
      }
    }

    this.statsDirty = true;
    return { ok: true, status: this.getPlayerStatus(guestId) };
  }

  submitOpenAnswer(
    guestId: string,
    rawText: string
  ): { ok: boolean; error?: string; status?: PlayerQuizStatus } {
    if (this.phase !== 'QUESTION' || !this.activeQuiz) {
      return { ok: false, error: 'หมดเวลาตอบคำถามแล้ว' };
    }
    const player = this.players.get(guestId);
    if (!player) {
      return { ok: false, error: 'กรุณาเข้าร่วมห้อง Quiz ก่อนตอบคำถาม' };
    }
    if (this.answeredSet.has(guestId)) {
      return { ok: false, error: 'คุณส่งคำตอบข้อนี้ไปแล้ว' };
    }
    const question = this.activeQuiz.questions[this.questionIndex];
    if (!question || (question.questionType !== 'OPEN_TEXT' && question.questionType !== 'OPEN_JUDGE')) {
      return { ok: false, error: 'ข้อนี้เป็นแบบเลือกตัวเลือก A–D' };
    }

    const clean = maskProfanity(sanitizeText(rawText)).slice(0, 100);
    if (!clean) {
      return { ok: false, error: 'กรุณาพิมพ์คำตอบก่อนกดส่ง' };
    }

    const now = Date.now();
    const endsAt = this.questionEndsAt ?? now;
    const totalMs = Math.max(1000, question.timeLimitSec * 1000);
    const remainingMs = Math.max(0, Math.min(totalMs, endsAt - now));
    const groupKey = normalizeAnswerGroupKey(clean) || clean.toLowerCase();

    this.answeredSet.add(guestId);
    player.submittedText = clean;
    this.openTextSubmissions.push({
      guestId,
      authorName: player.displayName,
      text: clean,
      groupKey,
      remainingMs,
      totalMs
    });

    if (question.questionType === 'OPEN_TEXT') {
      // Everyone who answers in time gets equal bonus points without breaking Streak
      const bonus = question.basePoints;
      player.score += bonus;
      player.correctCount += 1;
      player.lastScoreDelta = bonus;
      player.lastCorrect = true;
    } else {
      // OPEN_JUDGE: wait for streamer/admin to tick approved groups during REVEAL
      if (!this.judgeScoreSnapshots.has(guestId)) {
        this.judgeScoreSnapshots.set(guestId, {
          score: player.score,
          streak: player.streak,
          maxStreak: player.maxStreak,
          correctCount: player.correctCount
        });
      }
      player.lastScoreDelta = 0;
      player.lastCorrect = null;
    }

    this.statsDirty = true;
    return { ok: true, status: this.getPlayerStatus(guestId) };
  }

  destroy(): void {
    this.clearQuestionTimer();
    if (this.statsBroadcastTimer) {
      clearInterval(this.statsBroadcastTimer);
      this.statsBroadcastTimer = null;
    }
  }
}
