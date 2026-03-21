'use client';

import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/store/game-store';
import { WORDS } from '@/data/words';
import { filterWords, shuffleArray, isPolishMatch, calculateXP } from '@/lib/game-logic';
import { checkAndUnlockAchievements, saveGameSession, updateStreak, updateWordProgress } from '@/lib/storage';
import { GameFilterPanel } from '@/components/game/filter-panel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { RotateCcw, Check, X, Keyboard, ArrowLeft, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { speakPolish } from '@/lib/tts';

const POLISH_CHARS = ['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż'] as const;
const WORDS_PER_ROUND = 15;

export default function TypingChallengePage() {
  const { filter } = useGameStore();
  const inputRef = useRef<HTMLInputElement>(null);

  const [deck, setDeck] = useState<typeof WORDS>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [isChecked, setIsChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [strictMode, setStrictMode] = useState(true);
  const [isStarted, setIsStarted] = useState(false);
  const [startTime, setStartTime] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [sessionPersisted, setSessionPersisted] = useState(false);
  const [wordAttempts, setWordAttempts] = useState<Array<{ wordId: string; correct: boolean }>>([]);

  const filteredWords = useMemo(() => filterWords([...WORDS], filter), [filter]);

  const startGame = useCallback(() => {
    const shuffled = shuffleArray(filteredWords);
    setDeck(shuffled.slice(0, Math.min(WORDS_PER_ROUND, shuffled.length)));
    setCurrentIndex(0);
    setUserInput('');
    setIsChecked(false);
    setIsCorrect(null);
    setCorrectCount(0);
    setStreak(0);
    setMaxStreak(0);
    setStartTime(Date.now());
    setShowHint(false);
    setSessionPersisted(false);
    setWordAttempts([]);
    setIsStarted(true);
  }, [filteredWords]);

  useEffect(() => {
    if (isStarted && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isStarted, currentIndex]);

  const currentWord = deck[currentIndex];
  const isFinished = isStarted && currentIndex >= deck.length;

  const checkAnswer = () => {
    if (!currentWord || isChecked) return;
    const correct = isPolishMatch(userInput, currentWord.polish, strictMode);
    setIsCorrect(correct);
    setIsChecked(true);
    setWordAttempts((prev) => [...prev, { wordId: currentWord.id, correct }]);

    if (correct) {
      setCorrectCount((c) => c + 1);
      setStreak((s) => {
        const next = s + 1;
        setMaxStreak((m) => Math.max(m, next));
        return next;
      });
    } else {
      setStreak(0);
    }
  };

  const nextWord = () => {
    setUserInput('');
    setIsChecked(false);
    setIsCorrect(null);
    setShowHint(false);
    setCurrentIndex((i) => i + 1);
  };

  const insertChar = (char: string) => {
    setUserInput((prev) => prev + char);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (isChecked) nextWord();
      else checkAnswer();
    }
  };

  const progress = deck.length > 0 ? (currentIndex / deck.length) * 100 : 0;

  useEffect(() => {
    if (!isFinished || sessionPersisted || deck.length === 0) return;

    const elapsed = Math.round((Date.now() - startTime) / 1000);
    const streakData = updateStreak();
    const totalXP = calculateXP(correctCount, deck.length, streakData.currentStreak, 'typing-challenge');
    const firstLevel = deck[0]?.cefrLevel ?? 'A1';

    saveGameSession({
      mode: 'typing-challenge',
      score: correctCount,
      totalQuestions: deck.length,
      correctAnswers: correctCount,
      xpEarned: totalXP,
      duration: elapsed,
      cefrLevel: firstLevel,
    });

    wordAttempts.forEach((attempt) => {
      updateWordProgress(attempt.wordId, attempt.correct);
    });

    const newlyUnlocked = checkAndUnlockAchievements();
    newlyUnlocked.forEach((achievementId) => {
      toast.success('Achievement unlocked!', { description: achievementId.replace(/_/g, ' ') });
    });

    setSessionPersisted(true);
  }, [isFinished, sessionPersisted, deck, startTime, correctCount, wordAttempts]);

  if (!isStarted) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Typing Challenge</h1>
          <p className="text-muted-foreground mt-1">
            See the English word, type the Polish translation with correct diacritics.
          </p>
        </div>

        <GameFilterPanel />

        <div className="flex gap-2 items-center">
          <Button
            variant={strictMode ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStrictMode(true)}
          >
            Strict (diacritics required)
          </Button>
          <Button
            variant={!strictMode ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStrictMode(false)}
          >
            Lenient (diacritics optional)
          </Button>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 text-center">
          <p className="text-muted-foreground mb-4">
            {filteredWords.length} words available
          </p>
          <Button onClick={startGame} disabled={filteredWords.length === 0} size="lg">
            <Keyboard className="h-5 w-5 mr-2" />
            Start Challenge ({Math.min(WORDS_PER_ROUND, filteredWords.length)} words)
          </Button>
        </div>
      </div>
    );
  }

  if (isFinished) {
    const elapsed = Math.round((Date.now() - startTime) / 1000);
    const accuracy = deck.length > 0 ? Math.round((correctCount / deck.length) * 100) : 0;
    const totalXP = calculateXP(correctCount, deck.length, 0, 'typing-challenge');

    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Challenge Complete!</h1>
        <div className="rounded-xl border border-border bg-card p-8 text-center space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-lg bg-green-500/10 p-4">
              <p className="text-3xl font-bold text-green-600">{correctCount}</p>
              <p className="text-sm text-muted-foreground">Correct</p>
            </div>
            <div className="rounded-lg bg-red-500/10 p-4">
              <p className="text-3xl font-bold text-red-600">{deck.length - correctCount}</p>
              <p className="text-sm text-muted-foreground">Wrong</p>
            </div>
            <div className="rounded-lg bg-yellow-500/10 p-4">
              <p className="text-3xl font-bold text-yellow-600">{maxStreak}</p>
              <p className="text-sm text-muted-foreground">Best Streak</p>
            </div>
            <div className="rounded-lg bg-blue-500/10 p-4">
              <p className="text-3xl font-bold text-blue-600">{elapsed}s</p>
              <p className="text-sm text-muted-foreground">Time</p>
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-lg font-semibold">Accuracy: {accuracy}%</p>
            <p className="text-muted-foreground">+{totalXP} XP earned</p>
          </div>
          <div className="flex gap-3 justify-center">
            <Button onClick={startGame}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Play Again
            </Button>
            <Button variant="outline" onClick={() => setIsStarted(false)}>
              Change Settings
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Typing Challenge</h1>
        <div className="flex items-center gap-2">
          {streak >= 3 && (
            <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-300">
              {streak} streak!
            </Badge>
          )}
          <Badge variant="outline">
            {currentIndex + 1}/{deck.length}
          </Badge>
        </div>
      </div>

      <Progress value={progress} className="h-2" />

      <div className="rounded-xl border-2 border-border bg-card p-8 text-center space-y-2">
        <p className="text-xs text-muted-foreground uppercase tracking-wider">
          Type in Polish
        </p>
        <p className="text-3xl font-bold">{currentWord.english}</p>
        <button
          onClick={() => speakPolish(currentWord.polish)}
          className="mt-2 p-2 rounded-full hover:bg-accent transition-colors inline-flex"
          aria-label="Listen to pronunciation"
        >
          <Volume2 className="h-5 w-5 text-muted-foreground" />
        </button>
        {currentWord.exampleSentence && showHint && (
          <p className="text-sm text-muted-foreground italic">{currentWord.exampleSentence}</p>
        )}
        {!showHint && (
          <button
            onClick={() => setShowHint(true)}
            className="text-xs text-primary hover:underline"
          >
            Show hint
          </button>
        )}
      </div>

      <div className="max-w-md mx-auto space-y-3">
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isChecked}
            placeholder="Type the Polish word..."
            className={cn(
              'w-full h-14 px-4 text-xl text-center rounded-xl border-2 bg-background font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 transition-colors',
              !isChecked && 'border-border',
              isChecked && isCorrect && 'border-green-500 bg-green-50 text-green-700',
              isChecked && !isCorrect && 'border-red-500 bg-red-50 text-red-700'
            )}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </div>

        <div className="flex flex-wrap justify-center gap-1.5">
          {POLISH_CHARS.map((char) => (
            <button
              key={char}
              onClick={() => insertChar(char)}
              disabled={isChecked}
              className="h-10 w-10 rounded-lg border border-border bg-card text-lg font-medium hover:bg-accent transition-colors disabled:opacity-50"
            >
              {char}
            </button>
          ))}
        </div>

        {isChecked && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center space-y-2"
          >
            {isCorrect ? (
              <p className="text-green-600 font-semibold flex items-center justify-center gap-2">
                <Check className="h-5 w-5" /> Correct!
              </p>
            ) : (
              <div>
                <p className="text-red-600 font-semibold flex items-center justify-center gap-2">
                  <X className="h-5 w-5" /> Incorrect
                </p>
                <p className="text-muted-foreground">
                  Correct answer: <span className="font-bold text-foreground">{currentWord.polish}</span>
                  <button
                    onClick={() => speakPolish(currentWord.polish)}
                    className="ml-2 p-1 rounded-full hover:bg-accent transition-colors inline-flex align-middle"
                    aria-label="Listen to pronunciation"
                  >
                    <Volume2 className="h-4 w-4 text-muted-foreground" />
                  </button>
                </p>
              </div>
            )}
          </motion.div>
        )}

        <div className="flex justify-center">
          {!isChecked ? (
            <Button onClick={checkAnswer} disabled={!userInput.trim()} size="lg">
              Check Answer
            </Button>
          ) : (
            <Button onClick={nextWord} size="lg">
              {currentIndex < deck.length - 1 ? 'Next Word' : 'See Results'}
            </Button>
          )}
        </div>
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
