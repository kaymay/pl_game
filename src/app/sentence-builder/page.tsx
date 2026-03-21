'use client';

import { useCallback, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { WORDS } from '@/data/words';
import { filterWords, shuffleArray } from '@/lib/game-logic';
import { useGameStore } from '@/store/game-store';
import { GameFilterPanel } from '@/components/game/filter-panel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ArrowLeft, CheckCircle2, MessageSquare, RotateCcw, Timer, Volume2, XCircle } from 'lucide-react';
import { speakPolish } from '@/lib/tts';

const QUESTIONS_PER_ROUND = 10;

type SlotKey = 'subject' | 'verb' | 'noun' | 'noun2' | 'adjective';

type TemplatePart =
  | { type: 'slot'; key: SlotKey }
  | { type: 'fixed'; pl: string; en: string };

type SentenceTemplate = {
  id: string;
  parts: TemplatePart[];
};

type SentenceQuestion = {
  id: string;
  promptEnglish: string;
  answer: string[];
  bank: string[];
};

const SENTENCE_TEMPLATES: SentenceTemplate[] = [
  { id: 't01', parts: [{ type: 'slot', key: 'subject' }, { type: 'slot', key: 'verb' }] },
  {
    id: 't02',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'już', en: 'already' }, { type: 'slot', key: 'verb' }],
  },
  {
    id: 't03',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'teraz', en: 'now' }, { type: 'slot', key: 'verb' }],
  },
  {
    id: 't04',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'często', en: 'often' }, { type: 'slot', key: 'verb' }],
  },
  { id: 't05', parts: [{ type: 'slot', key: 'adjective' }, { type: 'slot', key: 'noun' }] },
  {
    id: 't06',
    parts: [{ type: 'fixed', pl: 'bardzo', en: 'very' }, { type: 'slot', key: 'adjective' }, { type: 'slot', key: 'noun' }],
  },
  {
    id: 't07',
    parts: [{ type: 'slot', key: 'noun' }, { type: 'fixed', pl: 'jest', en: 'is' }, { type: 'slot', key: 'adjective' }],
  },
  {
    id: 't08',
    parts: [{ type: 'slot', key: 'noun' }, { type: 'fixed', pl: 'nie', en: 'not' }, { type: 'fixed', pl: 'jest', en: 'is' }, { type: 'slot', key: 'adjective' }],
  },
  { id: 't09', parts: [{ type: 'fixed', pl: 'to', en: 'this' }, { type: 'fixed', pl: 'jest', en: 'is' }, { type: 'slot', key: 'noun' }] },
  {
    id: 't10',
    parts: [{ type: 'slot', key: 'noun' }, { type: 'fixed', pl: 'i', en: 'and' }, { type: 'slot', key: 'noun2' }],
  },
  {
    id: 't11',
    parts: [{ type: 'slot', key: 'noun' }, { type: 'fixed', pl: 'oraz', en: 'and' }, { type: 'slot', key: 'noun2' }],
  },
  {
    id: 't12',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'ma', en: 'has' }, { type: 'slot', key: 'noun' }],
  },
  {
    id: 't13',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'lubi', en: 'likes' }, { type: 'slot', key: 'noun' }],
  },
  {
    id: 't14',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'widzi', en: 'sees' }, { type: 'slot', key: 'noun' }],
  },
  {
    id: 't15',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'kupuje', en: 'buys' }, { type: 'slot', key: 'noun' }],
  },
  {
    id: 't16',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'szuka', en: 'looks for' }, { type: 'slot', key: 'noun' }],
  },
  {
    id: 't17',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'potrzebuje', en: 'needs' }, { type: 'slot', key: 'noun' }],
  },
  {
    id: 't18',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'czyta', en: 'reads' }, { type: 'slot', key: 'noun' }],
  },
  {
    id: 't19',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'pisze', en: 'writes' }, { type: 'slot', key: 'noun' }],
  },
  {
    id: 't20',
    parts: [{ type: 'slot', key: 'noun' }, { type: 'fixed', pl: 'to', en: 'is' }, { type: 'slot', key: 'noun2' }],
  },
  {
    id: 't21',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'slot', key: 'verb' }, { type: 'fixed', pl: 'dziś', en: 'today' }],
  },
  {
    id: 't22',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'slot', key: 'verb' }, { type: 'fixed', pl: 'jutro', en: 'tomorrow' }],
  },
  {
    id: 't23',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'slot', key: 'verb' }, { type: 'fixed', pl: 'teraz', en: 'now' }],
  },
  {
    id: 't24',
    parts: [{ type: 'slot', key: 'noun' }, { type: 'fixed', pl: 'jest', en: 'is' }, { type: 'fixed', pl: 'bardzo', en: 'very' }, { type: 'slot', key: 'adjective' }],
  },
  {
    id: 't25',
    parts: [{ type: 'slot', key: 'noun' }, { type: 'fixed', pl: 'jest', en: 'is' }, { type: 'fixed', pl: 'trochę', en: 'a bit' }, { type: 'slot', key: 'adjective' }],
  },
  {
    id: 't26',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'też', en: 'also' }, { type: 'slot', key: 'verb' }],
  },
  {
    id: 't27',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'znowu', en: 'again' }, { type: 'slot', key: 'verb' }],
  },
  {
    id: 't28',
    parts: [{ type: 'slot', key: 'noun' }, { type: 'fixed', pl: 'albo', en: 'or' }, { type: 'slot', key: 'noun2' }],
  },
  {
    id: 't29',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'slot', key: 'verb' }, { type: 'slot', key: 'noun' }],
  },
  {
    id: 't30',
    parts: [{ type: 'slot', key: 'subject' }, { type: 'fixed', pl: 'nie', en: 'not' }, { type: 'slot', key: 'verb' }],
  },
];

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, index) => item === b[index]);
}

export default function SentenceBuilderPage() {
  const { filter } = useGameStore();

  const [isStarted, setIsStarted] = useState(false);
  const [questions, setQuestions] = useState<SentenceQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [availableWords, setAvailableWords] = useState<string[]>([]);
  const [isAnswered, setIsAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [score, setScore] = useState(0);
  const [startTime, setStartTime] = useState(0);

  const filteredWords = useMemo(() => filterWords([...WORDS], filter), [filter]);

  const pools = useMemo(() => {
    const nouns = filteredWords.filter((w) => w.category === 'noun');
    const verbs = filteredWords.filter((w) => w.category === 'verb');
    const adjectives = filteredWords.filter((w) => w.category === 'adjective');
    const pronouns = filteredWords.filter((w) => w.category === 'pronoun');
    const subjects = [...pronouns, ...nouns];

    return {
      nouns,
      verbs,
      adjectives,
      subjects,
      distractorWords: filteredWords.map((w) => w.polish),
    };
  }, [filteredWords]);

  const canStart =
    pools.subjects.length > 0 &&
    pools.verbs.length > 0 &&
    pools.nouns.length > 1 &&
    pools.adjectives.length > 0;

  const buildQuestion = useCallback(
    (template: SentenceTemplate, index: number): SentenceQuestion | null => {
      const slotWords: Partial<Record<SlotKey, (typeof WORDS)[number]>> = {};

      const pickWord = (key: SlotKey) => {
        const byKey: Record<SlotKey, (typeof WORDS)[number][]> = {
          subject: pools.subjects,
          verb: pools.verbs,
          noun: pools.nouns,
          noun2: pools.nouns,
          adjective: pools.adjectives,
        };

        const pool = byKey[key];
        if (pool.length === 0) return null;

        if (key === 'noun2') {
          const firstNoun = slotWords.noun;
          const candidates = firstNoun ? pool.filter((w) => w.id !== firstNoun.id) : pool;
          if (candidates.length === 0) return null;
          return candidates[Math.floor(Math.random() * candidates.length)];
        }

        return pool[Math.floor(Math.random() * pool.length)];
      };

      for (const part of template.parts) {
        if (part.type !== 'slot') continue;
        if (slotWords[part.key]) continue;

        const picked = pickWord(part.key);
        if (!picked) return null;
        slotWords[part.key] = picked;
      }

      const answer = template.parts.map((part) => {
        if (part.type === 'fixed') return part.pl;
        return slotWords[part.key]!.polish;
      });

      const promptEnglish = template.parts
        .map((part) => {
          if (part.type === 'fixed') return part.en;
          return slotWords[part.key]!.english;
        })
        .join(' ');

      const distractorCandidates = pools.distractorWords.filter((w) => !answer.includes(w));
      const distractorCount = Math.random() < 0.5 ? 1 : 2;
      const distractors = shuffleArray(distractorCandidates).slice(
        0,
        Math.min(distractorCount, distractorCandidates.length)
      );
      const bank = shuffleArray([...answer, ...distractors]);

      return {
        id: `${template.id}_${index}`,
        promptEnglish,
        answer,
        bank,
      };
    },
    [pools]
  );

  const initializeQuestion = useCallback((question: SentenceQuestion | undefined) => {
    setSelectedWords([]);
    setAvailableWords(question ? question.bank : []);
    setIsAnswered(false);
    setIsCorrect(null);
  }, []);

  const startGame = useCallback(() => {
    const roundQuestions: SentenceQuestion[] = [];
    const templates = shuffleArray([...SENTENCE_TEMPLATES]);

    let templateIndex = 0;
    let safety = 0;
    while (roundQuestions.length < QUESTIONS_PER_ROUND && safety < 200) {
      const template = templates[templateIndex % templates.length];
      const built = buildQuestion(template, roundQuestions.length + 1);
      if (built) {
        roundQuestions.push(built);
      }
      templateIndex += 1;
      safety += 1;
    }

    setQuestions(roundQuestions);
    setCurrentIndex(0);
    setCorrectCount(0);
    setScore(0);
    setStartTime(Date.now());
    setIsStarted(true);
    initializeQuestion(roundQuestions[0]);
  }, [buildQuestion, initializeQuestion]);

  const currentQuestion = questions[currentIndex];
  const isFinished = isStarted && currentIndex >= questions.length;

  const progress = questions.length > 0 ? (currentIndex / questions.length) * 100 : 0;

  const selectWord = (index: number) => {
    if (isAnswered) return;
    setAvailableWords((prev) => {
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      if (picked) {
        setSelectedWords((old) => [...old, picked]);
      }
      return next;
    });
  };

  const removeSelectedWord = (index: number) => {
    if (isAnswered) return;
    setSelectedWords((prev) => {
      const next = [...prev];
      const [removed] = next.splice(index, 1);
      if (removed) {
        setAvailableWords((old) => [...old, removed]);
      }
      return next;
    });
  };

  const checkAnswer = () => {
    if (!currentQuestion || isAnswered) return;
    const correct = arraysEqual(selectedWords, currentQuestion.answer);
    setIsAnswered(true);
    setIsCorrect(correct);
    if (correct) {
      setCorrectCount((prev) => prev + 1);
      setScore((prev) => prev + 1);
    }
  };

  const nextQuestion = () => {
    const nextIndex = currentIndex + 1;
    setCurrentIndex(nextIndex);
    initializeQuestion(questions[nextIndex]);
  };

  if (!isStarted) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Sentence Builder</h1>
          <p className="text-muted-foreground mt-1">
            Build Polish phrases by selecting word tiles in the correct order.
          </p>
        </div>

        <GameFilterPanel />

        <div className="rounded-xl border border-border bg-card p-6 text-center space-y-3">
          <p className="text-muted-foreground">10 sentences per round with 1–2 distractors each</p>
          <p className="text-sm text-muted-foreground">
            Pool: {pools.subjects.length} subjects · {pools.verbs.length} verbs · {pools.nouns.length}{' '}
            nouns · {pools.adjectives.length} adjectives
          </p>
          <Button onClick={startGame} disabled={!canStart} size="lg">
            <MessageSquare className="h-5 w-5 mr-2" />
            Start Builder
          </Button>
          {!canStart && (
            <p className="text-sm text-red-500">Need subject, verb, noun, and adjective words in current filter.</p>
          )}
        </div>
      </div>
    );
  }

  if (isFinished) {
    const total = questions.length;
    const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const timeTaken = Math.round((Date.now() - startTime) / 1000);

    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Round Complete!</h1>
        <div className="rounded-xl border border-border bg-card p-8 text-center space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg bg-teal-500/10 p-4">
              <p className="text-3xl font-bold text-teal-600">{score}</p>
              <p className="text-sm text-muted-foreground">Score</p>
            </div>
            <div className="rounded-lg bg-blue-500/10 p-4">
              <p className="text-3xl font-bold text-blue-600">{accuracy}%</p>
              <p className="text-sm text-muted-foreground">Accuracy</p>
            </div>
            <div className="rounded-lg bg-purple-500/10 p-4">
              <p className="text-3xl font-bold text-purple-600">{timeTaken}s</p>
              <p className="text-sm text-muted-foreground">Time Taken</p>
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
        <h1 className="text-2xl font-bold">Sentence Builder</h1>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5">
            <Timer className="h-3.5 w-3.5" />
            {Math.round((Date.now() - startTime) / 1000)}s
          </Badge>
          <Badge variant="outline">
            {currentIndex + 1}/{questions.length}
          </Badge>
        </div>
      </div>

      <Progress value={progress} className="h-2" />

      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="rounded-xl border-2 border-border bg-card p-8 text-center space-y-2"
        >
          <p className="text-xs text-muted-foreground uppercase tracking-wider">Arrange in Polish</p>
          <p className="text-2xl font-bold">{currentQuestion.promptEnglish}</p>
        </motion.div>
      </AnimatePresence>

      <div className="rounded-xl border border-border bg-card p-5 space-y-3">
        <p className="text-sm text-muted-foreground">Your sentence</p>
        <div className="min-h-16 rounded-lg bg-muted/40 p-3 flex flex-wrap gap-2">
          <AnimatePresence>
            {selectedWords.map((word, index) => (
              <motion.div key={`${word}_${index}`} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                <Button variant="secondary" onClick={() => removeSelectedWord(index)} disabled={isAnswered}>
                  {word}
                </Button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 space-y-3">
        <p className="text-sm text-muted-foreground">Word tiles</p>
        <div className="flex flex-wrap gap-2">
          <AnimatePresence>
            {availableWords.map((word, index) => (
              <motion.div key={`${word}_${index}`} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} whileTap={{ scale: 0.97 }}>
                <Button variant="outline" onClick={() => selectWord(index)} disabled={isAnswered}>
                  {word}
                </Button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      <div className="flex justify-center gap-3">
        {!isAnswered ? (
          <Button onClick={checkAnswer} disabled={!currentQuestion || selectedWords.length !== currentQuestion.answer.length}>
            Check Order
          </Button>
        ) : (
          <Button onClick={nextQuestion}>{currentIndex < questions.length - 1 ? 'Next Sentence' : 'See Results'}</Button>
        )}
      </div>

      {isAnswered && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-border bg-card p-4 text-center space-y-2">
          {isCorrect ? (
            <p className="text-green-600 font-semibold inline-flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5" /> Correct order!
            </p>
          ) : (
            <p className="text-red-600 font-semibold inline-flex items-center gap-2">
              <XCircle className="h-5 w-5" /> Not quite.
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            Correct: <span className="font-medium text-foreground">{currentQuestion.answer.join(' ')}</span>
            <button
              onClick={() => speakPolish(currentQuestion.answer.join(' '))}
              className="ml-2 p-1 rounded-full hover:bg-accent transition-colors inline-flex align-middle"
              aria-label="Listen to pronunciation"
            >
              <Volume2 className="h-4 w-4 text-muted-foreground" />
            </button>
          </p>
        </motion.div>
      )}

      <div className="flex justify-center">
        <Button variant="ghost" size="sm" onClick={() => setIsStarted(false)}>
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to Setup
        </Button>
      </div>
    </div>
  );
}
