import type { CEFRLevel, GameMode } from '@/types';

const STORAGE_PREFIX = 'polish-arena-';
const SESSIONS_KEY = `${STORAGE_PREFIX}game-sessions`;
const STREAK_KEY = `${STORAGE_PREFIX}streak`;
const ACHIEVEMENTS_KEY = `${STORAGE_PREFIX}achievements`;
const WORD_PROGRESS_KEY = `${STORAGE_PREFIX}word-progress`;

const ACHIEVEMENT_IDS = [
  'first_steps',
  'word_warrior',
  'streak_3',
  'battle_first',
  'perfect_round',
  'speed_demon',
] as const;

type AchievementId = (typeof ACHIEVEMENT_IDS)[number];

export type StoredGameSession = {
  id: string;
  mode: GameMode;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  xpEarned: number;
  duration: number;
  cefrLevel: CEFRLevel;
  battleBotScore?: number;
  createdAt: string;
};

type SaveSessionInput = {
  mode: GameMode;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  xpEarned: number;
  duration: number;
  cefrLevel: CEFRLevel;
  battleBotScore?: number;
};

type StreakData = {
  currentStreak: number;
  lastPlayedDate: string | null;
};

export type WordProgressData = {
  timesCorrect: number;
  timesIncorrect: number;
  lastSeen: string | null;
};

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

function readJSON<T>(key: string, fallback: T): T {
  if (!isBrowser()) return fallback;

  const raw = window.localStorage.getItem(key);
  if (!raw) return fallback;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function toDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDayDifference(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.floor((utcA - utcB) / (1000 * 60 * 60 * 24));
}

function getWordProgressMap(): Record<string, WordProgressData> {
  return readJSON<Record<string, WordProgressData>>(WORD_PROGRESS_KEY, {});
}

export function getAllWordProgress(): Record<string, WordProgressData> {
  return getWordProgressMap();
}

export function saveGameSession(session: SaveSessionInput): void {
  const sessions = getGameSessions();
  const next: StoredGameSession = {
    ...session,
    id: `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };

  sessions.push(next);
  writeJSON(SESSIONS_KEY, sessions);
}

export function getGameSessions(): StoredGameSession[] {
  return readJSON<StoredGameSession[]>(SESSIONS_KEY, []);
}

export function getTotalXP(): number {
  return getGameSessions().reduce((sum, session) => sum + session.xpEarned, 0);
}

export function getStreak(): StreakData {
  return readJSON<StreakData>(STREAK_KEY, {
    currentStreak: 0,
    lastPlayedDate: null,
  });
}

export function updateStreak(): StreakData {
  const current = getStreak();
  const today = new Date();
  const todayDateOnly = toDateOnly(today);

  if (!current.lastPlayedDate) {
    const initial = { currentStreak: 1, lastPlayedDate: todayDateOnly };
    writeJSON(STREAK_KEY, initial);
    return initial;
  }

  const lastPlayed = new Date(current.lastPlayedDate);
  const dayDiff = getDayDifference(today, lastPlayed);

  if (dayDiff === 0) return current;

  const nextStreak = dayDiff === 1 ? current.currentStreak + 1 : 1;
  const next = { currentStreak: nextStreak, lastPlayedDate: todayDateOnly };
  writeJSON(STREAK_KEY, next);
  return next;
}

export function getAchievements(): AchievementId[] {
  return readJSON<AchievementId[]>(ACHIEVEMENTS_KEY, []);
}

export function checkAndUnlockAchievements(): AchievementId[] {
  const unlocked = new Set<AchievementId>(getAchievements());
  const sessions = getGameSessions();
  const streak = getStreak();

  if (sessions.length >= 1) unlocked.add('first_steps');

  const totalCorrect = sessions.reduce((sum, session) => sum + session.correctAnswers, 0);
  if (totalCorrect >= 100) unlocked.add('word_warrior');

  if (streak.currentStreak >= 3) unlocked.add('streak_3');

  const hasBattleWin = sessions.some(
    (session) =>
      session.mode === 'battle-zone' &&
      typeof session.battleBotScore === 'number' &&
      session.score > session.battleBotScore
  );
  if (hasBattleWin) unlocked.add('battle_first');

  const hasPerfectRound = sessions.some(
    (session) =>
      session.mode !== 'battle-zone' &&
      session.totalQuestions >= 5 &&
      session.correctAnswers === session.totalQuestions
  );
  if (hasPerfectRound) unlocked.add('perfect_round');

  const hasSpeedDemon = sessions.some(
    (session) =>
      session.mode === 'typing-challenge' &&
      session.totalQuestions > 0 &&
      session.correctAnswers / session.totalQuestions >= 0.8
  );
  if (hasSpeedDemon) unlocked.add('speed_demon');

  const sortedUnlocked = ACHIEVEMENT_IDS.filter((id) => unlocked.has(id));
  const previous = getAchievements();
  const newlyUnlocked = sortedUnlocked.filter((id) => !previous.includes(id));

  writeJSON(ACHIEVEMENTS_KEY, sortedUnlocked);

  return newlyUnlocked;
}

export function getWordProgress(wordId: string): WordProgressData {
  const progress = getWordProgressMap();
  return (
    progress[wordId] ?? {
      timesCorrect: 0,
      timesIncorrect: 0,
      lastSeen: null,
    }
  );
}

export function updateWordProgress(wordId: string, correct: boolean): WordProgressData {
  const progress = getWordProgressMap();
  const current = getWordProgress(wordId);

  const next: WordProgressData = {
    timesCorrect: current.timesCorrect + (correct ? 1 : 0),
    timesIncorrect: current.timesIncorrect + (correct ? 0 : 1),
    lastSeen: new Date().toISOString(),
  };

  progress[wordId] = next;
  writeJSON(WORD_PROGRESS_KEY, progress);
  return next;
}
