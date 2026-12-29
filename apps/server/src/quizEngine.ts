import type { Server } from 'socket.io';
import type {
  LeaderboardEntry,
  LiveQuizStatePublic,
  PlayerQuizStatus,
  Quiz,
  QuizPhase
} from '@meekor/shared';
import type { AppStore } from './store.js';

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
      correctIndex: showAnswer && currentQ ? currentQ.correctIndex : null,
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

    for (const player of this.players.values()) {
      player.selectedOption = null;
      player.lastScoreDelta = 0;
      player.lastCorrect = null;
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

  revealAnswer(): { ok: boolean; error?: string } {
    if (!this.activeQuiz || this.phase !== 'QUESTION') {
      return { ok: false, error: 'ไม่ได้อยู่ในช่วงตอบคำถาม' };
    }
    this.clearQuestionTimer();
    this.phase = 'REVEAL';

    // Reset streak for players who did not answer
    for (const player of this.players.values()) {
      if (!this.answeredSet.has(player.guestId)) {
        player.streak = 0;
        player.lastCorrect = false;
        player.lastScoreDelta = 0;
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
    if (!question || optionIndex < 0 || optionIndex >= question.options.length) {
      return { ok: false, error: 'ตัวเลือกไม่ถูกต้อง' };
    }

    const now = Date.now();
    const endsAt = this.questionEndsAt ?? now;
    const totalMs = Math.max(1000, question.timeLimitSec * 1000);
    const remainingMs = Math.max(0, Math.min(totalMs, endsAt - now));

    this.answeredSet.add(guestId);
    this.optionCounts[optionIndex] = (this.optionCounts[optionIndex] ?? 0) + 1;
    player.selectedOption = optionIndex;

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
