'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { WORDS } from '@/data/words';
import { filterWords, shuffleArray } from '@/lib/game-logic';
import { useGameStore } from '@/store/game-store';
import { GameFilterPanel } from '@/components/game/filter-panel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ArrowLeft, RotateCcw, Sparkles, Timer, Volume2, Zap } from 'lucide-react';
import { speakPolish } from '@/lib/tts';

const ROUND_SECONDS = 60;
const DIACRITICS = ['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż'] as const;

const BASE_CHAR: Record<(typeof DIACRITICS)[number], string> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
};

type DiacriticsQuestion = {
  id: string;
  fullWord: string;
  maskedWord: string;
  missingChar: (typeof DIACRITICS)[number];
  baseChar: string;
  english: string;
};

function createQuestion(word: (typeof WORDS)[number]): DiacriticsQuestion | null {
  const chars = [...word.polish];
  const candidates = chars
    .map((char, index) => ({ char, index }))
    .filter((item): item is { char: (typeof DIACRITICS)[number]; index: number } =>
      (DIACRITICS as readonly string[]).includes(item.char)
    );

  if (candidates.length === 0) return null;

  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  const maskedChars = [...chars];
  maskedChars[picked.index] = '_';

  return {
    id: `${word.id}_${picked.index}`,
    fullWord: word.polish,
    maskedWord: maskedChars.join(''),
    missingChar: picked.char,
    baseChar: BASE_CHAR[picked.char],
    english: word.english,
  };
}

export default function DiacriticsPage() {
  const { filter } = useGameStore();
  const [isStarted, setIsStarted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [attempted, setAttempted] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState<DiacriticsQuestion | null>(null);
  const [questionStartedAt, setQuestionStartedAt] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [feedback, setFeedback] = useState<{ isCorrect: boolean; delta: number } | null>(null);
  const [queue, setQueue] = useState<DiacriticsQuestion[]>([]);

  const eligibleWords = useMemo(() => {
    const filtered = filterWords([...WORDS], filter);
    return filtered.filter((word) => DIACRITICS.some((char) => word.polish.includes(char)));
  }, [filter]);

  const nextQuestion = useCallback(() => {
    setQueue((prev) => {
      const source = prev.length > 0 ? prev : shuffleArray(eligibleWords).flatMap((word) => {
        const q = createQuestion(word);
        return q ? [q] : [];
      });

      const [next, ...rest] = source;
      setCurrentQuestion(next ?? null);
      setQuestionStartedAt(Date.now());
      return rest;
    });
  }, [eligibleWords]);

  const startGame = useCallback(() => {
    const initialQueue = shuffleArray(eligibleWords).flatMap((word) => {
      const q = createQuestion(word);
      return q ? [q] : [];
    });

    const [first, ...rest] = initialQueue;

    setQueue(rest);
    setCurrentQuestion(first ?? null);
    setQuestionStartedAt(Date.now());
    setScore(0);
    setAttempted(0);
    setCorrect(0);
    setTimeLeft(ROUND_SECONDS);
    setFeedback(null);
    setIsLocked(false);
    setIsStarted(true);
  }, [eligibleWords]);

  useEffect(() => {
    if (!isStarted || timeLeft <= 0) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isStarted, timeLeft]);

  const isFinished = isStarted && timeLeft <= 0;

  const handleGuess = (char: string) => {
    if (!currentQuestion || isLocked || isFinished) return;

    const elapsedMs = Date.now() - questionStartedAt;
    const isCorrect = char === currentQuestion.missingChar;
    const fastBonus = isCorrect && elapsedMs <= 2000;
    const delta = isCorrect ? (fastBonus ? 2 : 1) : -0.5;

    setIsLocked(true);
    setFeedback({ isCorrect, delta });
    setAttempted((prev) => prev + 1);
    setScore((prev) => Number((prev + delta).toFixed(2)));

    if (isCorrect) {
      setCorrect((prev) => prev + 1);
    }

    window.setTimeout(() => {
      setFeedback(null);
      setIsLocked(false);
      if (timeLeft > 0) nextQuestion();
    }, 260);
  };

  const options = useMemo(() => {
    if (!currentQuestion) return [...DIACRITICS];
    const set = new Set<string>([...DIACRITICS, currentQuestion.baseChar]);
    return shuffleArray(Array.from(set));
  }, [currentQuestion]);

  const progress = ((ROUND_SECONDS - timeLeft) / ROUND_SECONDS) * 100;

  if (!isStarted) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Diacritics Speed Trainer</h1>
          <p className="text-muted-foreground mt-1">
            Fill in missing Polish diacritics as fast as possible in 60 seconds.
          </p>
        </div>

        <GameFilterPanel />

        <div className="rounded-xl border border-border bg-card p-6 text-center space-y-3">
          <p className="text-muted-foreground">{eligibleWords.length} eligible words available</p>
          <p className="text-sm text-muted-foreground">Correct: +1, Wrong: -0.5, &lt;2s correct: +2</p>
          <Button onClick={startGame} disabled={eligibleWords.length === 0} size="lg">
            <Sparkles className="h-5 w-5 mr-2" />
            Start 60s Round
          </Button>
        </div>
      </div>
    );
  }

  if (isFinished) {
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    const wordsPerMinute = attempted;

    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Time&apos;s Up!</h1>
        <div className="rounded-xl border border-border bg-card p-8 text-center space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg bg-orange-500/10 p-4">
              <p className="text-3xl font-bold text-orange-600">{score.toFixed(1)}</p>
              <p className="text-sm text-muted-foreground">Total Score</p>
            </div>
            <div className="rounded-lg bg-blue-500/10 p-4">
              <p className="text-3xl font-bold text-blue-600">{accuracy}%</p>
              <p className="text-sm text-muted-foreground">Accuracy</p>
            </div>
            <div className="rounded-lg bg-green-500/10 p-4">
              <p className="text-3xl font-bold text-green-600">{wordsPerMinute}</p>
              <p className="text-sm text-muted-foreground">Words / Min</p>
            </div>
          </div>

          <div className="flex gap-3 justify-center">
            <Button onClick={startGame}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Play Again
            </Button>
            <Button variant="outline" onClick={() => setIsStarted(false)}>
              Change Filters
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Diacritics Speed Trainer</h1>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5">
            <Timer className="h-3.5 w-3.5" />
            {timeLeft}s
          </Badge>
          <Badge className="bg-orange-500/10 text-orange-600 border-orange-300">
            Score: {score.toFixed(1)}
          </Badge>
        </div>
      </div>

      <Progress value={progress} className="h-2" />

      <div className="rounded-xl border-2 border-border bg-card p-8 text-center space-y-3">
        <p className="text-xs text-muted-foreground uppercase tracking-wider">Complete the word</p>
        <AnimatePresence mode="wait">
          {currentQuestion && (
            <motion.div
              key={currentQuestion.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-2"
            >
              <p className="text-4xl font-bold tracking-wide">{currentQuestion.maskedWord}</p>
              <p className="text-sm text-muted-foreground">{currentQuestion.english}</p>
              <button
                onClick={() => speakPolish(currentQuestion.fullWord)}
                className="mt-1 p-2 rounded-full hover:bg-accent transition-colors inline-flex"
                aria-label="Listen to pronunciation"
              >
                <Volume2 className="h-5 w-5 text-muted-foreground" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
        {options.map((char) => (
          <motion.div key={char} whileTap={{ scale: 0.96 }}>
            <Button
              variant="outline"
              className="h-12 w-full text-lg"
              disabled={isLocked || !currentQuestion}
              onClick={() => handleGuess(char)}
            >
              {char}
            </Button>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex justify-center"
          >
            <Badge
              className={
                feedback.isCorrect
                  ? 'bg-green-500/10 text-green-600 border-green-300 gap-1.5'
                  : 'bg-red-500/10 text-red-600 border-red-300 gap-1.5'
              }
            >
              {feedback.isCorrect ? <Zap className="h-3.5 w-3.5" /> : null}
              {feedback.isCorrect ? `+${feedback.delta.toFixed(1)}` : feedback.delta.toFixed(1)}
            </Badge>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
        <span>Attempted: {attempted}</span>
        <span>Correct: {correct}</span>
        <span>Accuracy: {attempted > 0 ? Math.round((correct / attempted) * 100) : 0}%</span>
      </div>

      <div className="flex justify-center">
        <Button variant="ghost" size="sm" onClick={() => setIsStarted(false)}>
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to Setup
        </Button>
      </div>
    </div>
  );
}
