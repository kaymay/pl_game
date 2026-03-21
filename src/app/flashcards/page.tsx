'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/store/game-store';
import { WORDS } from '@/data/words';
import { calculateXP, filterWords, shuffleArray, sm2 } from '@/lib/game-logic';
import { checkAndUnlockAchievements, saveGameSession, updateStreak, updateWordProgress } from '@/lib/storage';
import { GameFilterPanel } from '@/components/game/filter-panel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { RotateCcw, Check, X, ArrowLeft, ArrowRight, Shuffle, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { speakPolish } from '@/lib/tts';

export default function FlashcardsPage() {
  const { filter, flashcardDirection, setFlashcardDirection } = useGameStore();

  const [deck, setDeck] = useState<typeof WORDS>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [known, setKnown] = useState<Set<string>>(new Set());
  const [unknown, setUnknown] = useState<Set<string>>(new Set());
  const [isStarted, setIsStarted] = useState(false);
  const [sessionPersisted, setSessionPersisted] = useState(false);

  const filteredWords = useMemo(() => filterWords([...WORDS], filter), [filter]);

  const startGame = useCallback(() => {
    const shuffled = shuffleArray(filteredWords);
    setDeck(shuffled.slice(0, Math.min(50, shuffled.length)));
    setCurrentIndex(0);
    setIsFlipped(false);
    setKnown(new Set());
    setUnknown(new Set());
    setSessionPersisted(false);
    setIsStarted(true);
  }, [filteredWords]);

  const currentWord = deck[currentIndex];
  const isFinished = isStarted && currentIndex >= deck.length;

  useEffect(() => {
    if (!isFinished || sessionPersisted || deck.length === 0) return;

    const streakData = updateStreak();
    const xpEarned = calculateXP(known.size, deck.length, streakData.currentStreak, 'flashcards');
    const firstLevel = deck[0]?.cefrLevel ?? 'A1';

    saveGameSession({
      mode: 'flashcards',
      score: known.size,
      totalQuestions: deck.length,
      correctAnswers: known.size,
      xpEarned,
      duration: 0,
      cefrLevel: firstLevel,
    });

    known.forEach((wordId) => updateWordProgress(wordId, true));
    unknown.forEach((wordId) => updateWordProgress(wordId, false));

    const newlyUnlocked = checkAndUnlockAchievements();
    newlyUnlocked.forEach((achievementId) => {
      toast.success('Achievement unlocked!', { description: achievementId.replace('_', ' ') });
    });

    setSessionPersisted(true);
  }, [isFinished, sessionPersisted, deck, known, unknown]);

  const front = currentWord
    ? flashcardDirection === 'pl-to-en'
      ? currentWord.polish
      : currentWord.english
    : '';
  const back = currentWord
    ? flashcardDirection === 'pl-to-en'
      ? currentWord.english
      : currentWord.polish
    : '';

  const markKnown = () => {
    if (!currentWord) return;
    setKnown((prev) => new Set(prev).add(currentWord.id));
    setIsFlipped(false);
    setCurrentIndex((i) => i + 1);
  };

  const markUnknown = () => {
    if (!currentWord) return;
    setUnknown((prev) => new Set(prev).add(currentWord.id));
    setIsFlipped(false);
    setCurrentIndex((i) => i + 1);
  };

  const progress = deck.length > 0 ? (currentIndex / deck.length) * 100 : 0;

  if (!isStarted) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Flashcards</h1>
          <p className="text-muted-foreground mt-1">
            Study vocabulary with spaced repetition. Swipe or tap to reveal answers.
          </p>
        </div>

        <GameFilterPanel />

        <div className="flex gap-2">
          <Button
            variant={flashcardDirection === 'pl-to-en' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFlashcardDirection('pl-to-en')}
          >
            Polski → English
          </Button>
          <Button
            variant={flashcardDirection === 'en-to-pl' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFlashcardDirection('en-to-pl')}
          >
            English → Polski
          </Button>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 text-center">
          <p className="text-muted-foreground mb-4">
            {filteredWords.length} words available with current filters
          </p>
          <Button onClick={startGame} disabled={filteredWords.length === 0} size="lg">
            <Shuffle className="h-5 w-5 mr-2" />
            Start Flashcards ({Math.min(50, filteredWords.length)} cards)
          </Button>
        </div>
      </div>
    );
  }

  if (isFinished) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Session Complete!</h1>
        <div className="rounded-xl border border-border bg-card p-8 text-center space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg bg-green-500/10 p-4">
              <p className="text-3xl font-bold text-green-600">{known.size}</p>
              <p className="text-sm text-muted-foreground">Known</p>
            </div>
            <div className="rounded-lg bg-red-500/10 p-4">
              <p className="text-3xl font-bold text-red-600">{unknown.size}</p>
              <p className="text-sm text-muted-foreground">Need Review</p>
            </div>
          </div>
          <p className="text-muted-foreground">
            Accuracy: {deck.length > 0 ? Math.round((known.size / deck.length) * 100) : 0}%
          </p>
          <div className="flex gap-3 justify-center">
            <Button onClick={startGame}>
              <RotateCcw className="h-4 w-4 mr-2" />
              New Deck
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
        <h1 className="text-2xl font-bold">Flashcards</h1>
        <Badge variant="outline">
          {currentIndex + 1} / {deck.length}
        </Badge>
      </div>

      <Progress value={progress} className="h-2" />

      <div className="flex justify-center">
        <div
          className="relative w-full max-w-md h-72 cursor-pointer perspective-1000"
          onClick={() => setIsFlipped(!isFlipped)}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`${currentWord.id}-${isFlipped}`}
              initial={{ rotateY: 90, opacity: 0 }}
              animate={{ rotateY: 0, opacity: 1 }}
              exit={{ rotateY: -90, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="absolute inset-0 rounded-2xl border-2 border-border bg-card shadow-lg flex flex-col items-center justify-center p-8"
            >
              <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">
                {isFlipped
                  ? flashcardDirection === 'pl-to-en'
                    ? 'English'
                    : 'Polski'
                  : flashcardDirection === 'pl-to-en'
                    ? 'Polski'
                    : 'English'}
              </p>
              <p className="text-3xl font-bold text-center">
                {isFlipped ? back : front}
              </p>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  speakPolish(currentWord.polish);
                }}
                className="mt-3 p-2 rounded-full hover:bg-accent transition-colors"
                aria-label="Listen to pronunciation"
              >
                <Volume2 className="h-5 w-5 text-muted-foreground" />
              </button>
              {isFlipped && currentWord.exampleSentence && (
                <p className="text-sm text-muted-foreground mt-4 italic text-center">
                  {currentWord.exampleSentence}
                </p>
              )}
              {!isFlipped && (
                <p className="text-xs text-muted-foreground mt-6">Tap to flip</p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="flex justify-center gap-4">
        <Button
          size="lg"
          variant="outline"
          className="gap-2 border-red-300 text-red-600 hover:bg-red-50"
          onClick={markUnknown}
        >
          <X className="h-5 w-5" />
          Don&apos;t Know
        </Button>
        <Button
          size="lg"
          className="gap-2 bg-green-600 hover:bg-green-700"
          onClick={markKnown}
        >
          <Check className="h-5 w-5" />
          Know It
        </Button>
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
