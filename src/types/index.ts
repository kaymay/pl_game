// ============================================================
// PolishArena — Core Type Definitions
// ============================================================

export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type WordCategory =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'phrase'
  | 'preposition'
  | 'conjunction'
  | 'pronoun'
  | 'number';

export interface Word {
  id: string;
  polish: string;
  english: string;
  bookId: 1 | 2 | 3;
  chapter: number;
  cefrLevel: CEFRLevel;
  category: WordCategory;
  difficulty: number; // 1-10
  exampleSentence?: string;
}

export interface VerbPair {
  id: string;
  niedokonany: string; // imperfective
  dokonany: string; // perfective
  english: string;
  cefrLevel: CEFRLevel;
  exampleSentence: string;
  difficulty: number; // 1-10
}

export interface Book {
  id: 1 | 2 | 3;
  title: string;
  cefrLevel: string;
  chapters: number;
}

export interface Chapter {
  chapter: number;
  title: string;
  topic: string;
}

// ============================================================
// Game State Types
// ============================================================

export type GameMode = 'flashcards' | 'multiple-choice' | 'typing-challenge' | 'battle-zone';
export type FlashcardDirection = 'pl-to-en' | 'en-to-pl';
export type MultipleChoiceMode = 'vocabulary' | 'verb-aspects';

export interface GameFilter {
  bookIds: number[];
  chapters: number[];
  cefrLevels: CEFRLevel[];
  categories: WordCategory[];
}

export interface FlashcardState {
  currentIndex: number;
  deck: Word[];
  direction: FlashcardDirection;
  known: string[]; // word IDs
  unknown: string[]; // word IDs
  isFlipped: boolean;
}

export interface MultipleChoiceQuestion {
  id: string;
  prompt: string;
  promptLanguage: 'pl' | 'en';
  options: string[];
  correctIndex: number;
  wordId: string;
  mode: MultipleChoiceMode;
}

export interface VerbAspectQuestion {
  id: string;
  prompt: string;
  promptType: 'niedokonany' | 'dokonany';
  options: string[];
  correctIndex: number;
  verbPairId: string;
}

export interface TypingChallengeState {
  currentWord: Word;
  userInput: string;
  isCorrect: boolean | null;
  streak: number;
  totalCorrect: number;
  totalAttempted: number;
  startTime: number;
  strictMode: boolean;
}

// ============================================================
// Battle Zone Types
// ============================================================

export type BotDifficulty = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type BattleStatus = 'waiting' | 'ready' | 'countdown' | 'active' | 'finished';
export type BattleOpponentType = 'player' | 'bot';

export interface BattlePlayer {
  id: string;
  displayName: string;
  avatarUrl?: string;
  score: number;
  correctAnswers: number;
  totalAnswers: number;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
}

export interface BattleState {
  id: string;
  status: BattleStatus;
  player1: BattlePlayer;
  player2: BattlePlayer;
  currentQuestion: MultipleChoiceQuestion | null;
  questionIndex: number;
  totalQuestions: number;
  timeRemaining: number; // seconds
  tugPosition: number; // -100 to +100 (0 = center)
  round: number;
  maxRounds: number;
}

export interface BattleConfig {
  duration: number; // seconds (default 60)
  cefrLevel: CEFRLevel;
  opponentType: BattleOpponentType;
  botDifficulty?: BotDifficulty;
  questionMode: MultipleChoiceMode;
}

// ============================================================
// User & Progress Types
// ============================================================

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  totalXp: number;
  cefrLevel: CEFRLevel;
  streakDays: number;
  createdAt: string;
}

export interface WordProgress {
  wordId: string;
  easeFactor: number;
  interval: number;
  repetitions: number;
  dueDate: string;
  lastReviewed: string;
  timesCorrect: number;
  timesIncorrect: number;
}

export interface GameSession {
  id: string;
  userId: string;
  mode: GameMode;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  xpEarned: number;
  duration: number; // seconds
  cefrLevel: CEFRLevel;
  createdAt: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  requirement: number;
  type: 'words_learned' | 'streak' | 'battles_won' | 'xp_earned' | 'perfect_round';
  unlockedAt?: string;
}

// ============================================================
// Leaderboard
// ============================================================

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  totalXp: number;
  wins: number;
  losses: number;
  rank: number;
}
