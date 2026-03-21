'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/store/game-store';
import { WORDS, VERB_PAIRS } from '@/data/words';
import {
  filterWords,
  filterVerbPairs,
  shuffleArray,
  generateMultipleChoiceQuestion,
  generateVerbAspectQuestion,
  calculateXP,
} from '@/lib/game-logic';
import { checkAndUnlockAchievements, saveGameSession, updateStreak, updateWordProgress } from '@/lib/storage';
import { GameFilterPanel } from '@/components/game/filter-panel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { MultipleChoiceQuestion, VerbAspectQuestion } from '@/types';
import { RotateCcw, ArrowLeft, CheckCircle2, XCircle, Zap, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { speakPolish } from '@/lib/tts';

type QuizQuestion = MultipleChoiceQuestion | VerbAspectQuestion;

const QUESTIONS_PER_ROUND = 20;

export default function MultipleChoicePage() {
  const { filter, multipleChoiceMode, setMultipleChoiceMode, incrementScore, resetSession } =
    useGameStore();

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [isStarted, setIsStarted] = useState(false);
  const [sessionPersisted, setSessionPersisted] = useState(false);
  const [startTime, setStartTime] = useState(0);
  const [wordAttempts, setWordAttempts] = useState<Array<{ wordId: string; correct: boolean }>>([]);
  const [verbDirection, setVerbDirection] = useState<
    'niedokonany-to-dokonany' | 'dokonany-to-niedokonany'
  >('niedokonany-to-dokonany');
  const [vocabDirection, setVocabDirection] = useState<'pl-to-en' | 'en-to-pl'>('pl-to-en');

  const filteredWords = useMemo(() => filterWords([...WORDS], filter), [filter]);
  const filteredVerbs = useMemo(
    () => filterVerbPairs([...VERB_PAIRS], filter.cefrLevels),
    [filter.cefrLevels]
  );

  const startGame = useCallback(() => {
    const usedIds = new Set<string>();

    if (multipleChoiceMode === 'vocabulary') {
      const pool = shuffleArray(filteredWords);
      const qs: MultipleChoiceQuestion[] = [];
      for (let i = 0; i < Math.min(QUESTIONS_PER_ROUND, pool.length); i++) {
        qs.push(
          generateMultipleChoiceQuestion(pool[i], filteredWords, vocabDirection, usedIds)
        );
      }
      setQuestions(qs);
    } else {
      const pool = shuffleArray(filteredVerbs);
      const qs: VerbAspectQuestion[] = [];
      for (let i = 0; i < Math.min(QUESTIONS_PER_ROUND, pool.length); i++) {
        qs.push(generateVerbAspectQuestion(pool[i], filteredVerbs, verbDirection, usedIds));
      }
      setQuestions(qs);
    }

    setCurrentIndex(0);
    setSelectedIndex(null);
    setIsAnswered(false);
    setCorrectCount(0);
    setStreak(0);
    setMaxStreak(0);
    setSessionPersisted(false);
    setStartTime(Date.now());
    setWordAttempts([]);
    resetSession();
    setIsStarted(true);
  }, [filteredWords, filteredVerbs, multipleChoiceMode, vocabDirection, verbDirection, resetSession]);

  const currentQuestion = questions[currentIndex];
  const isFinished = isStarted && currentIndex >= questions.length;

  const handleAnswer = (index: number) => {
    if (isAnswered) return;
    setSelectedIndex(index);
    setIsAnswered(true);

    const correct = index === currentQuestion.correctIndex;
    if ('wordId' in currentQuestion) {
      setWordAttempts((prev) => [...prev, { wordId: currentQuestion.wordId, correct }]);
    }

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

    const xp = correct ? 10 + Math.min(streak, 5) * 2 : 0;
    incrementScore(correct, xp);
  };

  const nextQuestion = () => {
    setSelectedIndex(null);
    setIsAnswered(false);
    setCurrentIndex((i) => i + 1);
  };

  const progress = questions.length > 0 ? (currentIndex / questions.length) * 100 : 0;
  const poolSize =
    multipleChoiceMode === 'vocabulary' ? filteredWords.length : filteredVerbs.length;

  useEffect(() => {
    if (!isFinished || sessionPersisted || questions.length === 0) return;

    const streakData = updateStreak();
    const totalXP = calculateXP(
      correctCount,
      questions.length,
      streakData.currentStreak,
      'multiple-choice'
    );

    const firstQuestion = questions[0];
    const sessionLevel =
      'wordId' in firstQuestion
        ? (WORDS.find((w) => w.id === firstQuestion.wordId)?.cefrLevel ?? 'A1')
        : (VERB_PAIRS.find((v) => v.id === firstQuestion.verbPairId)?.cefrLevel ?? 'A1');

    saveGameSession({
      mode: 'multiple-choice',
      score: correctCount,
      totalQuestions: questions.length,
      correctAnswers: correctCount,
      xpEarned: totalXP,
      duration: Math.max(0, Math.round((Date.now() - startTime) / 1000)),
      cefrLevel: sessionLevel,
    });

    wordAttempts.forEach((attempt) => {
      updateWordProgress(attempt.wordId, attempt.correct);
    });

    const newlyUnlocked = checkAndUnlockAchievements();
    newlyUnlocked.forEach((achievementId) => {
      toast.success('Achievement unlocked!', { description: achievementId.replace(/_/g, ' ') });
    });

    setSessionPersisted(true);
  }, [isFinished, sessionPersisted, questions, correctCount, startTime, wordAttempts]);

  if (!isStarted) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Multiple Choice</h1>
          <p className="text-muted-foreground mt-1">
            Test your knowledge with randomized quizzes. Two modes available.
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            variant={multipleChoiceMode === 'vocabulary' ? 'default' : 'outline'}
            onClick={() => setMultipleChoiceMode('vocabulary')}
          >
            Vocabulary Quiz
          </Button>
          <Button
            variant={multipleChoiceMode === 'verb-aspects' ? 'default' : 'outline'}
            onClick={() => setMultipleChoiceMode('verb-aspects')}
          >
            Aspekt Quiz (Czasowniki)
          </Button>
        </div>

        <GameFilterPanel />

        {multipleChoiceMode === 'vocabulary' ? (
          <div className="flex gap-2">
            <Button
              variant={vocabDirection === 'pl-to-en' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setVocabDirection('pl-to-en')}
            >
              Polski → English
            </Button>
            <Button
              variant={vocabDirection === 'en-to-pl' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setVocabDirection('en-to-pl')}
            >
              English → Polski
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Button
              variant={verbDirection === 'niedokonany-to-dokonany' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setVerbDirection('niedokonany-to-dokonany')}
            >
              Niedokonany → Dokonany
            </Button>
            <Button
              variant={verbDirection === 'dokonany-to-niedokonany' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setVerbDirection('dokonany-to-niedokonany')}
            >
              Dokonany → Niedokonany
            </Button>
          </div>
        )}

        <div className="rounded-lg border border-border bg-card p-6 text-center">
          <p className="text-muted-foreground mb-4">
            {poolSize} {multipleChoiceMode === 'vocabulary' ? 'words' : 'verb pairs'} available
          </p>
          <Button onClick={startGame} disabled={poolSize < 4} size="lg">
            <Zap className="h-5 w-5 mr-2" />
            Start Quiz ({Math.min(QUESTIONS_PER_ROUND, poolSize)} questions)
          </Button>
          {poolSize < 4 && (
            <p className="text-sm text-red-500 mt-2">Need at least 4 items for multiple choice</p>
          )}
        </div>
      </div>
    );
  }

  if (isFinished) {
    const accuracy = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
    const totalXP = calculateXP(correctCount, questions.length, 0, 'multiple-choice');

    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Quiz Complete!</h1>
        <div className="rounded-xl border border-border bg-card p-8 text-center space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-lg bg-green-500/10 p-4">
              <p className="text-3xl font-bold text-green-600">{correctCount}</p>
              <p className="text-sm text-muted-foreground">Correct</p>
            </div>
            <div className="rounded-lg bg-red-500/10 p-4">
              <p className="text-3xl font-bold text-red-600">
                {questions.length - correctCount}
              </p>
              <p className="text-sm text-muted-foreground">Wrong</p>
            </div>
            <div className="rounded-lg bg-yellow-500/10 p-4">
              <p className="text-3xl font-bold text-yellow-600">{maxStreak}</p>
              <p className="text-sm text-muted-foreground">Best Streak</p>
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
        <h1 className="text-2xl font-bold">
          {multipleChoiceMode === 'vocabulary' ? 'Vocabulary' : 'Aspekt'} Quiz
        </h1>
        <div className="flex items-center gap-2">
          {streak >= 3 && (
            <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-300">
              {streak} streak!
            </Badge>
          )}
          <Badge variant="outline">
            {currentIndex + 1}/{questions.length}
          </Badge>
        </div>
      </div>

      <Progress value={progress} className="h-2" />

      <div className="rounded-xl border-2 border-border bg-card p-8 text-center">
        <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">
          {multipleChoiceMode === 'vocabulary'
            ? vocabDirection === 'pl-to-en'
              ? 'Translate from Polish'
              : 'Translate to Polish'
            : (currentQuestion as VerbAspectQuestion).promptType === 'niedokonany'
              ? 'Find the dokonany form'
              : 'Find the niedokonany form'}
        </p>
        <p className="text-3xl font-bold">{currentQuestion.prompt}</p>
        {(multipleChoiceMode === 'verb-aspects' || vocabDirection === 'pl-to-en') && (
          <button
            onClick={() => speakPolish(currentQuestion.prompt)}
            className="mt-3 p-2 rounded-full hover:bg-accent transition-colors inline-flex"
            aria-label="Listen to pronunciation"
          >
            <Volume2 className="h-5 w-5 text-muted-foreground" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {currentQuestion.options.map((option, idx) => {
          const isSelected = selectedIndex === idx;
          const isCorrect = idx === currentQuestion.correctIndex;
          const showResult = isAnswered;

          return (
            <motion.button
              key={idx}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleAnswer(idx)}
              disabled={isAnswered}
              className={cn(
                'p-4 rounded-xl border-2 text-left transition-all font-medium',
                !showResult && 'border-border hover:border-primary/50 bg-card cursor-pointer',
                showResult && isCorrect && 'border-green-500 bg-green-500/10',
                showResult && isSelected && !isCorrect && 'border-red-500 bg-red-500/10',
                showResult && !isSelected && !isCorrect && 'border-border bg-card opacity-50'
              )}
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-current text-sm shrink-0">
                  {String.fromCharCode(65 + idx)}
                </span>
                <span className="text-lg">{option}</span>
                {showResult && isCorrect && (
                  <CheckCircle2 className="h-5 w-5 text-green-600 ml-auto shrink-0" />
                )}
                {showResult && isSelected && !isCorrect && (
                  <XCircle className="h-5 w-5 text-red-600 ml-auto shrink-0" />
                )}
              </div>
            </motion.button>
          );
        })}
      </div>

      {isAnswered && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex justify-center"
        >
          <Button onClick={nextQuestion} size="lg">
            {currentIndex < questions.length - 1 ? 'Next Question' : 'See Results'}
          </Button>
        </motion.div>
      )}
    </div>
  );
}
