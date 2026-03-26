import type { Word, VerbPair, MultipleChoiceQuestion, VerbAspectQuestion, CEFRLevel, GameFilter, BotDifficulty } from '@/types';

export function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function filterWords(words: Word[], filter: GameFilter): Word[] {
  return words.filter((word) => {
    if (filter.bookIds.length > 0 && !filter.bookIds.includes(word.bookId)) return false;
    if (filter.chapters.length > 0 && !filter.chapters.includes(word.chapter)) return false;
    if (filter.cefrLevels.length > 0 && !filter.cefrLevels.includes(word.cefrLevel)) return false;
    if (filter.categories.length > 0 && !filter.categories.includes(word.category)) return false;
    return true;
  });
}

export function filterVerbPairs(pairs: VerbPair[], cefrLevels: CEFRLevel[]): VerbPair[] {
  if (cefrLevels.length === 0) return pairs;
  return pairs.filter((p) => cefrLevels.includes(p.cefrLevel));
}

export function pickRandomSubset<T>(array: T[], count: number, usedIds?: Set<string>): T[] {
  let available = array;
  if (usedIds && usedIds.size > 0) {
    available = array.filter((item) => !usedIds.has((item as { id: string }).id));
  }
  if (available.length === 0) available = array;
  const shuffled = shuffleArray(available);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

export function generateMultipleChoiceQuestion(
  targetWord: Word,
  allWords: Word[],
  direction: 'pl-to-en' | 'en-to-pl',
  usedIds: Set<string>
): MultipleChoiceQuestion {
  const isPLtoEN = direction === 'pl-to-en';
  const correctAnswer = isPLtoEN ? targetWord.english : targetWord.polish;
  const answerKey = correctAnswer.toLowerCase().trim();

  const sameLevel = allWords.filter(
    (w) =>
      w.cefrLevel === targetWord.cefrLevel &&
      w.id !== targetWord.id &&
      w.category === targetWord.category &&
      (isPLtoEN ? w.english : w.polish).toLowerCase().trim() !== answerKey
  );

  const fallback = allWords.filter(
    (w) =>
      w.id !== targetWord.id &&
      (isPLtoEN ? w.english : w.polish).toLowerCase().trim() !== answerKey
  );
  const distractorPool = sameLevel.length >= 3 ? sameLevel : fallback;

  const shuffled = shuffleArray(distractorPool);
  const distractors: Word[] = [];
  const usedTexts = new Set<string>();
  for (const word of shuffled) {
    if (distractors.length >= 3) break;
    const text = (isPLtoEN ? word.english : word.polish).toLowerCase().trim();
    if (!usedTexts.has(text)) {
      usedTexts.add(text);
      distractors.push(word);
    }
  }

  const options = shuffleArray([
    correctAnswer,
    ...distractors.map((d) => (isPLtoEN ? d.english : d.polish)),
  ]);

  usedIds.add(targetWord.id);

  return {
    id: `mcq_${targetWord.id}_${Date.now()}`,
    prompt: isPLtoEN ? targetWord.polish : targetWord.english,
    promptLanguage: isPLtoEN ? 'pl' : 'en',
    options,
    correctIndex: options.indexOf(correctAnswer),
    wordId: targetWord.id,
    mode: 'vocabulary',
  };
}

export function generateVerbAspectQuestion(
  targetPair: VerbPair,
  allPairs: VerbPair[],
  direction: 'niedokonany-to-dokonany' | 'dokonany-to-niedokonany',
  usedIds: Set<string>
): VerbAspectQuestion {
  const askingNiedokonany = direction === 'niedokonany-to-dokonany';
  const correctAnswer = askingNiedokonany ? targetPair.dokonany : targetPair.niedokonany;
  const answerKey = correctAnswer.toLowerCase().trim();

  const sameLevel = allPairs.filter(
    (p) =>
      p.cefrLevel === targetPair.cefrLevel &&
      p.id !== targetPair.id &&
      (askingNiedokonany ? p.dokonany : p.niedokonany).toLowerCase().trim() !== answerKey
  );
  const fallback = allPairs.filter(
    (p) =>
      p.id !== targetPair.id &&
      (askingNiedokonany ? p.dokonany : p.niedokonany).toLowerCase().trim() !== answerKey
  );
  const distractorPool = sameLevel.length >= 3 ? sameLevel : fallback;

  const shuffled = shuffleArray(distractorPool);
  const distractors: VerbPair[] = [];
  const usedTexts = new Set<string>();
  for (const pair of shuffled) {
    if (distractors.length >= 3) break;
    const text = (askingNiedokonany ? pair.dokonany : pair.niedokonany).toLowerCase().trim();
    if (!usedTexts.has(text)) {
      usedTexts.add(text);
      distractors.push(pair);
    }
  }

  const options = shuffleArray([
    correctAnswer,
    ...distractors.map((d) => (askingNiedokonany ? d.dokonany : d.niedokonany)),
  ]);

  usedIds.add(targetPair.id);

  return {
    id: `vaq_${targetPair.id}_${Date.now()}`,
    prompt: askingNiedokonany ? targetPair.niedokonany : targetPair.dokonany,
    promptType: askingNiedokonany ? 'niedokonany' : 'dokonany',
    options,
    correctIndex: options.indexOf(correctAnswer),
    verbPairId: targetPair.id,
  };
}

const BOT_ACCURACY: Record<BotDifficulty, number> = {
  A1: 0.4,
  A2: 0.55,
  B1: 0.7,
  B2: 0.82,
  C1: 0.92,
  C2: 0.97,
};

const BOT_SPEED_RANGE: Record<BotDifficulty, [number, number]> = {
  A1: [3000, 6000],
  A2: [2500, 5000],
  B1: [2000, 4000],
  B2: [1500, 3000],
  C1: [800, 2000],
  C2: [500, 1500],
};

export function getBotAnswer(
  correctIndex: number,
  optionCount: number,
  difficulty: BotDifficulty,
  maxDelayMs?: number
): { answerIndex: number; delayMs: number } {
  const accuracy = BOT_ACCURACY[difficulty];
  const [minSpeed, maxSpeed] = BOT_SPEED_RANGE[difficulty];
  const isCorrect = Math.random() < accuracy;

  let answerIndex: number;
  if (isCorrect) {
    answerIndex = correctIndex;
  } else {
    do {
      answerIndex = Math.floor(Math.random() * optionCount);
    } while (answerIndex === correctIndex);
  }

  const cap = maxDelayMs ?? Infinity;
  const effectiveMax = Math.min(maxSpeed, cap);
  const effectiveMin = Math.min(minSpeed, effectiveMax);
  const delayMs = effectiveMin + Math.random() * (effectiveMax - effectiveMin);

  return { answerIndex, delayMs };
}

export function normalizePolish(input: string): string {
  return input.trim().toLowerCase();
}

export function isPolishMatch(input: string, target: string, strict: boolean): boolean {
  const normalizedInput = normalizePolish(input);
  const normalizedTarget = normalizePolish(target);

  if (strict) {
    return normalizedInput === normalizedTarget;
  }

  const withoutDiacritics = normalizedTarget
    .replace(/ą/g, 'a')
    .replace(/ć/g, 'c')
    .replace(/ę/g, 'e')
    .replace(/ł/g, 'l')
    .replace(/ń/g, 'n')
    .replace(/ó/g, 'o')
    .replace(/ś/g, 's')
    .replace(/ź/g, 'z')
    .replace(/ż/g, 'z');

  const inputWithoutDiacritics = normalizedInput
    .replace(/ą/g, 'a')
    .replace(/ć/g, 'c')
    .replace(/ę/g, 'e')
    .replace(/ł/g, 'l')
    .replace(/ń/g, 'n')
    .replace(/ó/g, 'o')
    .replace(/ś/g, 's')
    .replace(/ź/g, 'z')
    .replace(/ż/g, 'z');

  return inputWithoutDiacritics === withoutDiacritics;
}

export function calculateXP(
  correctAnswers: number,
  totalQuestions: number,
  streakDays: number,
  gameMode: string
): number {
  const accuracy = totalQuestions > 0 ? correctAnswers / totalQuestions : 0;
  let baseXP = correctAnswers * 10;

  if (accuracy === 1.0) baseXP += 15;
  else if (accuracy >= 0.8) baseXP += 5;

  const streakMultiplier = Math.min(1.5, 1 + streakDays * 0.05);
  baseXP = Math.round(baseXP * streakMultiplier);

  if (gameMode === 'battle-zone') baseXP = Math.round(baseXP * 1.5);
  if (gameMode === 'typing-challenge') baseXP = Math.round(baseXP * 1.2);

  return baseXP;
}

export function sm2(
  quality: number,
  repetitions: number,
  previousEF: number,
  previousInterval: number
): { interval: number; repetitions: number; easeFactor: number } {
  if (quality >= 3) {
    let interval: number;
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.ceil(previousInterval * previousEF);

    const newEF = previousEF + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    return {
      interval,
      repetitions: repetitions + 1,
      easeFactor: Math.max(1.3, newEF),
    };
  }

  return { interval: 1, repetitions: 0, easeFactor: previousEF };
}
