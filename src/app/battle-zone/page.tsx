'use client';

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '@/store/game-store';
import { WORDS } from '@/data/words';
import {
  shuffleArray,
  filterWords,
  generateMultipleChoiceQuestion,
  getBotAnswer,
  calculateXP,
} from '@/lib/game-logic';
import {
  checkAndUnlockAchievements,
  saveGameSession,
  updateStreak,
  updateWordProgress,
} from '@/lib/storage';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  createBattleRoom,
  joinBattleRoom,
  broadcastAnswer,
  broadcastNextQuestion,
  onOpponentAnswer,
  onNextQuestion,
  closeBattleRoom,
  onBattleStart,
  broadcastBattleStart,
  onPlayerJoined,
  broadcastPlayerJoined,
  broadcastBattleEnd,
  onBattleEnd,
} from '@/lib/battle-multiplayer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { CEFRLevel, BotDifficulty, MultipleChoiceQuestion, BattleOpponentType } from '@/types';
import {
  Swords,
  Bot,
  Users,
  Timer,
  Clock,
  RotateCcw,
  Wifi,
  ArrowLeft,
  Crown,
} from 'lucide-react';
import { toast } from 'sonner';

const QUESTION_TIME = 5;
const TOTAL_QUESTIONS = 20;
const BATTLE_DURATION = QUESTION_TIME * TOTAL_QUESTIONS;
const CEFR_LEVELS: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

type BattlePhase = 'setup' | 'countdown' | 'active' | 'syncing' | 'finished';

export default function BattleZonePage() {
  const { filter } = useGameStore();
  const supabaseEnabled = isSupabaseConfigured();
  const playerId = useMemo(() => crypto.randomUUID(), []);

  const [phase, setPhase] = useState<BattlePhase>('setup');
  const [opponentType, setOpponentType] = useState<BattleOpponentType>('bot');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('A2');
  const [selectedCefr, setSelectedCefr] = useState<CEFRLevel>('A1');
  const [multiplayerMode, setMultiplayerMode] = useState<'online' | 'local' | null>(null);
  const [roomCode, setRoomCode] = useState('');
  const [joinRoomCode, setJoinRoomCode] = useState('');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [isJoiningRoom, setIsJoiningRoom] = useState(false);
  const [isWaitingForOpponent, setIsWaitingForOpponent] = useState(false);
  const [opponentConnected, setOpponentConnected] = useState(false);
  const [multiplayerError, setMultiplayerError] = useState<string | null>(null);

  const [questions, setQuestions] = useState<MultipleChoiceQuestion[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(BATTLE_DURATION);
  const [questionTimeLeft, setQuestionTimeLeft] = useState(QUESTION_TIME);
  const [countdownValue, setCountdownValue] = useState(3);

  const [playerScore, setPlayerScore] = useState(0);
  const [playerCorrect, setPlayerCorrect] = useState(0);
  const [playerTotal, setPlayerTotal] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [botCorrect, setBotCorrect] = useState(0);
  const [botTotal, setBotTotal] = useState(0);
  const [tugPosition, setTugPosition] = useState(0);

  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [playerAnswered, setPlayerAnswered] = useState(false);
  const [player2Answered, setPlayer2Answered] = useState(false);
  const [player2SelectedAnswer, setPlayer2SelectedAnswer] = useState<number | null>(null);

  const [sessionPersisted, setSessionPersisted] = useState(false);
  const [startTime, setStartTime] = useState(0);
  const [wordAttempts, setWordAttempts] = useState<Array<{ wordId: string; correct: boolean }>>([]);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const questionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const botTimerRef = useRef<NodeJS.Timeout | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const phaseRef = useRef<BattlePhase>('setup');
  const currentQIndexRef = useRef(0);
  const hostRef = useRef(false);
  const startedRef = useRef(false);
  const answerUnsubRef = useRef<(() => void) | null>(null);
  const nextQuestionUnsubRef = useRef<(() => void) | null>(null);
  const joinUnsubRef = useRef<(() => void) | null>(null);
  const startUnsubRef = useRef<(() => void) | null>(null);
  const endUnsubRef = useRef<(() => void) | null>(null);
  const opponentEndReceivedRef = useRef(false);

  const isLocalBattle = opponentType === 'player' && multiplayerMode === 'local';
  const isOnlineBattle = opponentType === 'player' && multiplayerMode === 'online';

  const allWords = useMemo(() => {
    const cefrFilter = {
      bookIds: [],
      chapters: [],
      cefrLevels: [selectedCefr],
      categories: [] as typeof filter.categories,
    };
    return filterWords([...WORDS], cefrFilter);
  }, [selectedCefr, filter.categories]);

  const generateBattleQuestions = useCallback(() => {
    const usedIds = new Set<string>();
    const pool = shuffleArray(allWords);
    const qs: MultipleChoiceQuestion[] = [];
    const count = Math.min(TOTAL_QUESTIONS, pool.length);
    for (let i = 0; i < count; i++) {
      qs.push(generateMultipleChoiceQuestion(pool[i], allWords, 'pl-to-en', usedIds));
    }
    return qs;
  }, [allWords]);

  const initializeBattle = useCallback((qs: MultipleChoiceQuestion[]) => {
    setQuestions(qs);
    setCurrentQIndex(0);
    setTimeRemaining(BATTLE_DURATION);
    setQuestionTimeLeft(QUESTION_TIME);
    setPlayerScore(0);
    setPlayerCorrect(0);
    setPlayerTotal(0);
    setBotScore(0);
    setBotCorrect(0);
    setBotTotal(0);
    setTugPosition(0);
    setSelectedAnswer(null);
    setIsAnswered(false);
    setPlayerAnswered(false);
    setPlayer2Answered(false);
    setPlayer2SelectedAnswer(null);
    setCountdownValue(3);
    setSessionPersisted(false);
    setStartTime(Date.now());
    setWordAttempts([]);
    opponentEndReceivedRef.current = false;
    setPhase('countdown');
  }, []);

  const startBattle = useCallback(() => {
    const qs = generateBattleQuestions();
    initializeBattle(qs);
  }, [generateBattleQuestions, initializeBattle]);

  const resetRealtimeState = useCallback(async () => {
    if (answerUnsubRef.current) {
      answerUnsubRef.current();
      answerUnsubRef.current = null;
    }
    if (nextQuestionUnsubRef.current) {
      nextQuestionUnsubRef.current();
      nextQuestionUnsubRef.current = null;
    }
    if (joinUnsubRef.current) {
      joinUnsubRef.current();
      joinUnsubRef.current = null;
    }
    if (startUnsubRef.current) {
      startUnsubRef.current();
      startUnsubRef.current = null;
    }
    if (endUnsubRef.current) {
      endUnsubRef.current();
      endUnsubRef.current = null;
    }
    if (channelRef.current) {
      await closeBattleRoom(channelRef.current);
      channelRef.current = null;
    }

    hostRef.current = false;
    startedRef.current = false;
    setRoomCode('');
    setJoinRoomCode('');
    setIsCreatingRoom(false);
    setIsJoiningRoom(false);
    setIsWaitingForOpponent(false);
    setOpponentConnected(false);
    setMultiplayerError(null);
  }, []);

  const attachRealtimeListeners = useCallback(
    (channel: RealtimeChannel) => {
      answerUnsubRef.current = onOpponentAnswer(channel, ({ playerId: incomingPlayerId, isCorrect }) => {
        if (incomingPlayerId === playerId) return;
        if (phaseRef.current !== 'active') return;

        setBotTotal((t) => t + 1);
        if (isCorrect) {
          setBotCorrect((c) => c + 1);
          setBotScore((s) => s + 1);
          setTugPosition((p) => Math.max(-100, p - 8));
        }
      });

      nextQuestionUnsubRef.current = onNextQuestion(channel, ({ questionIndex: nextIdx }) => {
        if (phaseRef.current !== 'active') return;
        if (!hostRef.current) {
          setCurrentQIndex(nextIdx);
        }
      });

      joinUnsubRef.current = onPlayerJoined(channel, ({ playerId: joinedPlayerId }) => {
        if (joinedPlayerId === playerId) return;

        setOpponentConnected(true);
        if (!hostRef.current || startedRef.current) return;

        const qs = generateBattleQuestions();
        startedRef.current = true;
        setIsWaitingForOpponent(false);
        void broadcastBattleStart(channel, {
          hostId: playerId,
          cefrLevel: selectedCefr,
          questions: qs,
          startedAt: Date.now(),
        });
        initializeBattle(qs);
      });

      startUnsubRef.current = onBattleStart(channel, ({ hostId, questions: syncedQuestions }) => {
        if (hostId === playerId) return;
        if (startedRef.current) return;

        startedRef.current = true;
        setOpponentConnected(true);
        setIsWaitingForOpponent(false);
        initializeBattle(syncedQuestions);
      });

      endUnsubRef.current = onBattleEnd(channel, ({ playerId: endPlayerId, correct, total }) => {
        if (endPlayerId === playerId) return;
        opponentEndReceivedRef.current = true;
        setBotCorrect(correct);
        setBotTotal(total);
        setBotScore(correct);
        if (phaseRef.current === 'syncing') {
          setPhase('finished');
        }
      });
    },
    [generateBattleQuestions, initializeBattle, playerId, selectedCefr]
  );

  const handleCreateRoom = useCallback(async () => {
    if (!supabaseEnabled || allWords.length < 4) return;

    setMultiplayerMode('online');
    setMultiplayerError(null);
    setIsCreatingRoom(true);

    try {
      await resetRealtimeState();
      const roomId = await createBattleRoom(selectedCefr);
      const channel = await joinBattleRoom(roomId);
      channelRef.current = channel;
      hostRef.current = true;
      startedRef.current = false;
      setRoomCode(roomId);
      setIsWaitingForOpponent(true);
      attachRealtimeListeners(channel);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create room';
      setMultiplayerError(message);
      await resetRealtimeState();
    } finally {
      setIsCreatingRoom(false);
    }
  }, [allWords.length, attachRealtimeListeners, resetRealtimeState, selectedCefr, supabaseEnabled]);

  const handleJoinRoom = useCallback(async () => {
    if (!supabaseEnabled || joinRoomCode.trim().length !== 6) return;

    setMultiplayerMode('online');
    setMultiplayerError(null);
    setIsJoiningRoom(true);

    try {
      await resetRealtimeState();
      const normalizedCode = joinRoomCode.trim().toUpperCase();
      const channel = await joinBattleRoom(normalizedCode);
      channelRef.current = channel;
      hostRef.current = false;
      startedRef.current = false;
      setRoomCode(normalizedCode);
      setIsWaitingForOpponent(true);
      attachRealtimeListeners(channel);
      await broadcastPlayerJoined(channel, { playerId });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to join room';
      setMultiplayerError(message);
      await resetRealtimeState();
    } finally {
      setIsJoiningRoom(false);
    }
  }, [attachRealtimeListeners, joinRoomCode, playerId, resetRealtimeState, supabaseEnabled]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    currentQIndexRef.current = currentQIndex;
  }, [currentQIndex]);

  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdownValue <= 0) {
      setPhase('active');
      return;
    }
    const t = setTimeout(() => setCountdownValue((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, countdownValue]);

  const advanceQuestion = useCallback(() => {
    setCurrentQIndex((prevIdx) => {
      const next = prevIdx + 1;
      const totalQuestions = Math.min(TOTAL_QUESTIONS, questions.length);
      if (next >= totalQuestions) {
        setPhase('syncing');
        return prevIdx;
      }
      if (isOnlineBattle) {
        if (hostRef.current && channelRef.current) {
          void broadcastNextQuestion(channelRef.current, {
            questionIndex: next,
            timestamp: Date.now(),
          });
          return next;
        }
        return prevIdx;
      }
      return next;
    });
  }, [questions.length, isOnlineBattle]);

  useEffect(() => {
    if (phase !== 'active') return;

    setQuestionTimeLeft(QUESTION_TIME);
    setPlayerAnswered(false);
    setPlayer2Answered(false);
    setPlayer2SelectedAnswer(null);
    setSelectedAnswer(null);
    setIsAnswered(false);

    questionTimerRef.current = setInterval(() => {
      setQuestionTimeLeft((t) => {
        if (t <= 1) {
          if (questionTimerRef.current) clearInterval(questionTimerRef.current);
          advanceQuestion();
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => {
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
    };
  }, [phase, currentQIndex, advanceQuestion]);

  useEffect(() => {
    if (phase !== 'active') return;

    timerRef.current = setInterval(() => {
      setTimeRemaining((t) => {
        if (t <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'active' || !questions[currentQIndex] || opponentType !== 'bot') return;

    const q = questions[currentQIndex];
    const { answerIndex, delayMs } = getBotAnswer(q.correctIndex, q.options.length, botDifficulty, 4800);

    botTimerRef.current = setTimeout(() => {
      const correct = answerIndex === q.correctIndex;
      setBotTotal((t) => t + 1);
      if (correct) {
        setBotCorrect((c) => c + 1);
        setBotScore((s) => s + 1);
        setTugPosition((p) => Math.max(-100, p - 8));
      }
    }, delayMs);

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [phase, currentQIndex, questions, botDifficulty, opponentType]);

  const handlePlayerAnswer = (index: number, isPlayer2 = false) => {
    if (phase !== 'active') return;
    const question = questions[currentQIndex];
    if (!question) return;

    if (isLocalBattle && isPlayer2) {
      if (player2Answered) return;
      setPlayer2Answered(true);
      setPlayer2SelectedAnswer(index);
      const correct = index === question.correctIndex;
      setBotTotal((t) => t + 1);
      if (correct) {
        setBotCorrect((c) => c + 1);
        setBotScore((s) => s + 1);
        setTugPosition((p) => Math.max(-100, p - 8));
      }
      return;
    }

    if (playerAnswered) return;
    setPlayerAnswered(true);
    setSelectedAnswer(index);
    setIsAnswered(true);
    setPlayerTotal((t) => t + 1);

    const correct = index === question.correctIndex;
    setWordAttempts((prev) => [...prev, { wordId: question.wordId, correct }]);

    if (correct) {
      setPlayerCorrect((c) => c + 1);
      setPlayerScore((s) => s + 1);
      setTugPosition((p) => Math.min(100, p + 10));
    } else {
      setTugPosition((p) => Math.max(-100, p - 5));
    }

    if (isOnlineBattle && channelRef.current) {
      void broadcastAnswer(channelRef.current, playerId, currentQIndex, index, correct);
    }
  };

  const handleReturnToSetup = useCallback(async () => {
    await resetRealtimeState();
    setMultiplayerMode(null);
    setPhase('setup');
  }, [resetRealtimeState]);

  useEffect(() => {
    if (phase !== 'syncing') return;

    if (opponentType === 'player' && multiplayerMode === 'online' && channelRef.current) {
      void broadcastBattleEnd(channelRef.current, {
        playerId,
        correct: playerCorrect,
        total: playerTotal,
      });

      if (opponentEndReceivedRef.current) {
        setPhase('finished');
        return;
      }

      const timeout = setTimeout(() => {
        setPhase('finished');
      }, 3000);
      return () => clearTimeout(timeout);
    }

    setPhase('finished');
  }, [phase, opponentType, multiplayerMode, playerId, playerCorrect, playerTotal]);

  useEffect(() => {
    if (phase !== 'finished' || sessionPersisted || playerTotal === 0) return;

    const streakData = updateStreak();
    const totalXP = calculateXP(playerCorrect, playerTotal, streakData.currentStreak, 'battle-zone');

    saveGameSession({
      mode: 'battle-zone',
      score: playerScore,
      totalQuestions: playerTotal,
      correctAnswers: playerCorrect,
      xpEarned: totalXP,
      duration: Math.max(0, Math.round((Date.now() - startTime) / 1000)),
      cefrLevel: selectedCefr,
      battleBotScore: botScore,
    });

    wordAttempts.forEach((attempt) => updateWordProgress(attempt.wordId, attempt.correct));

    checkAndUnlockAchievements().forEach((achievementId) => {
      toast.success('Achievement unlocked!', { description: achievementId.replace(/_/g, ' ') });
    });

    setSessionPersisted(true);
  }, [
    phase,
    sessionPersisted,
    playerTotal,
    playerCorrect,
    playerScore,
    startTime,
    selectedCefr,
    botScore,
    wordAttempts,
  ]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
      void resetRealtimeState();
    };
  }, [resetRealtimeState]);

  const currentQuestion = questions[currentQIndex];
  const totalQuestions = Math.min(TOTAL_QUESTIONS, questions.length);
  const tugPercent = ((tugPosition + 100) / 200) * 100;

  // Determine winner: compare correct count first, then accuracy as tiebreaker
  const playerAcc = playerTotal > 0 ? playerCorrect / playerTotal : 0;
  const botAcc = botTotal > 0 ? botCorrect / botTotal : 0;
  const playerWins =
    playerCorrect > botCorrect || (playerCorrect === botCorrect && playerAcc > botAcc);
  const isDraw = playerCorrect === botCorrect && Math.abs(playerAcc - botAcc) < 0.001;

  const opponentLabel = opponentType === 'bot' ? `Bot (${botDifficulty})` : isLocalBattle ? 'Player 2' : 'Opponent';

  if (phase === 'setup') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Swords className="h-7 w-7" /> Battle Zone
          </h1>
          <p className="text-muted-foreground mt-1">
            Compete in timed word battles. 60 seconds. Most correct answers wins.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium mb-2">Opponent</p>
            <div className="flex gap-2">
              <Button
                variant={opponentType === 'bot' ? 'default' : 'outline'}
                onClick={() => {
                  setOpponentType('bot');
                  setMultiplayerMode(null);
                  void resetRealtimeState();
                }}
                className="gap-2"
              >
                <Bot className="h-4 w-4" /> vs Computer
              </Button>
              <Button
                variant={opponentType === 'player' ? 'default' : 'outline'}
                onClick={() => {
                  setOpponentType('player');
                  setMultiplayerMode(supabaseEnabled ? 'online' : 'local');
                }}
                className="gap-2"
              >
                <Users className="h-4 w-4" /> vs Player
                <Badge variant="secondary" className="text-xs">Online</Badge>
              </Button>
            </div>
          </div>

          {opponentType === 'bot' && (
            <div>
              <p className="text-sm font-medium mb-2">Bot Difficulty</p>
              <div className="flex flex-wrap gap-2">
                {CEFR_LEVELS.map((level) => (
                  <Button
                    key={level}
                    variant={botDifficulty === level ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setBotDifficulty(level)}
                  >
                    {level}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="text-sm font-medium mb-2">Word Level</p>
            <div className="flex flex-wrap gap-2">
              {CEFR_LEVELS.map((level) => (
                <Button
                  key={level}
                  variant={selectedCefr === level ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedCefr(level)}
                >
                  {level}
                </Button>
              ))}
            </div>
          </div>

          {opponentType === 'player' && !supabaseEnabled && (
            <div className="rounded-lg border border-border bg-card p-6 text-center space-y-3">
              <Wifi className="h-8 w-8 mx-auto text-muted-foreground" />
              <p className="text-muted-foreground">
                Supabase is not configured. Local 2-Player mode is available.
              </p>
              <p className="text-sm text-muted-foreground">
                Player 1 and Player 2 will answer on the same device in alternating turns.
              </p>
              <p className="text-sm text-muted-foreground">
                {allWords.length} words at {selectedCefr} level
              </p>
              <Button
                onClick={() => {
                  setMultiplayerMode('local');
                  startBattle();
                }}
                disabled={allWords.length < 4}
                size="lg"
                className="gap-2"
              >
                <Users className="h-5 w-5" /> Start Local 2-Player
              </Button>
            </div>
          )}

          {opponentType === 'player' && supabaseEnabled && (
            <div className="rounded-lg border border-border bg-card p-6 space-y-4">
              <div className="text-center space-y-1">
                <Wifi className="h-8 w-8 mx-auto text-muted-foreground" />
                <p className="font-medium">Online Multiplayer</p>
                <p className="text-sm text-muted-foreground">Create a room or join with 6-character code</p>
              </div>

              {isWaitingForOpponent ? (
                <div className="text-center rounded-lg border border-primary/40 bg-primary/5 p-5 space-y-3">
                  <p className="text-sm text-muted-foreground">Waiting for opponent...</p>
                  <p className="text-4xl font-black tracking-widest text-primary">{roomCode}</p>
                  <p className="text-xs text-muted-foreground">
                    {opponentConnected ? 'Opponent connected. Starting...' : 'Share this code with your opponent.'}
                  </p>
                  <Button variant="outline" onClick={() => void resetRealtimeState()}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button
                      onClick={() => void handleCreateRoom()}
                      disabled={isCreatingRoom || isJoiningRoom || allWords.length < 4}
                      className="gap-2"
                    >
                      <Wifi className="h-4 w-4" /> {isCreatingRoom ? 'Creating...' : 'Create Room'}
                    </Button>
                    <div className="flex gap-2 flex-1">
                      <input
                        value={joinRoomCode}
                        onChange={(e) =>
                          setJoinRoomCode(
                            e.target.value
                              .toUpperCase()
                              .replace(/[^A-Z0-9]/g, '')
                              .slice(0, 6)
                          )
                        }
                        placeholder="ROOM CODE"
                        className="flex-1 rounded-md border bg-background px-3 py-2 text-sm tracking-wider uppercase"
                      />
                      <Button
                        variant="secondary"
                        onClick={() => void handleJoinRoom()}
                        disabled={isCreatingRoom || isJoiningRoom || joinRoomCode.trim().length !== 6}
                      >
                        {isJoiningRoom ? 'Joining...' : 'Join'}
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground text-center">
                    {allWords.length} words at {selectedCefr} level
                  </p>
                </>
              )}

              {multiplayerError && (
                <p className="text-sm text-center text-red-600">{multiplayerError}</p>
              )}
            </div>
          )}

          {opponentType === 'bot' && (
            <div className="rounded-lg border border-border bg-card p-6 text-center">
              <p className="text-muted-foreground mb-4">
                {allWords.length} words at {selectedCefr} level
              </p>
              <Button onClick={startBattle} disabled={allWords.length < 4} size="lg" className="gap-2">
                <Swords className="h-5 w-5" />
                Start Battle!
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'countdown') {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <motion.div
          key={countdownValue}
          initial={{ scale: 2, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.5, opacity: 0 }}
          className="text-center"
        >
          {countdownValue > 0 ? (
            <p className="text-8xl font-bold text-primary">{countdownValue}</p>
          ) : (
            <p className="text-5xl font-bold text-green-600">GO!</p>
          )}
        </motion.div>
      </div>
    );
  }

  if (phase === 'finished') {
    const totalXP = calculateXP(playerCorrect, playerTotal, 0, 'battle-zone');
    const resultHeading = isLocalBattle
      ? playerWins
        ? 'Player 1 Wins!'
        : isDraw
          ? 'Draw!'
          : 'Player 2 Wins!'
      : playerWins
        ? 'Victory!'
        : isDraw
          ? 'Draw!'
          : 'Defeat';

    return (
      <div className="space-y-6">
        <div className="text-center space-y-3 py-4">
          {playerWins ? (
            <>
              <Crown className="h-16 w-16 mx-auto text-yellow-500" />
              <h1 className="text-3xl font-bold text-green-600">{resultHeading}</h1>
            </>
          ) : isDraw ? (
            <>
              <Swords className="h-16 w-16 mx-auto text-muted-foreground" />
              <h1 className="text-3xl font-bold">{resultHeading}</h1>
            </>
          ) : (
            <>
              <Swords className="h-16 w-16 mx-auto text-red-500" />
              <h1 className="text-3xl font-bold text-red-600">{resultHeading}</h1>
            </>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="font-bold text-lg">{isLocalBattle ? 'Player 1' : 'You'}</p>
              <p className="text-3xl font-bold text-primary">{playerScore}</p>
              <p className="text-sm text-muted-foreground">
                {playerCorrect}/{playerTotal} correct
              </p>
            </div>
            <div className="flex items-center justify-center">
              <span className="text-2xl font-bold text-muted-foreground">vs</span>
            </div>
            <div>
              <p className="font-bold text-lg flex items-center justify-center gap-1">
                {opponentType === 'bot' ? <Bot className="h-4 w-4" /> : <Users className="h-4 w-4" />}
                {opponentType === 'bot' ? `Bot (${botDifficulty})` : isLocalBattle ? 'Player 2' : 'Opponent'}
              </p>
              <p className="text-3xl font-bold">{botScore}</p>
              <p className="text-sm text-muted-foreground">
                {botCorrect}/{botTotal} correct
              </p>
            </div>
          </div>
        </div>

        <div className="text-center">
          <p className="text-muted-foreground">+{totalXP} XP earned</p>
        </div>

        <div className="flex gap-3 justify-center">
          <Button
            onClick={() => {
              if (opponentType === 'bot') {
                startBattle();
                return;
              }
              if (isLocalBattle) {
                setMultiplayerMode('local');
                startBattle();
                return;
              }
              void handleReturnToSetup();
            }}
            className="gap-2"
          >
            <RotateCcw className="h-4 w-4" /> Rematch
          </Button>
          <Button variant="outline" onClick={() => void handleReturnToSetup()}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Settings
          </Button>
        </div>
      </div>
    );
  }

  if (!currentQuestion) {
    setPhase('syncing');
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1">
            <Timer className="h-3 w-3" />
            {timeRemaining}s
          </Badge>
          <Badge variant="outline" className="gap-1">
            <Clock className="h-3 w-3" />
            {questionTimeLeft}s
          </Badge>
          {isOnlineBattle && roomCode && (
            <Badge variant="secondary" className="tracking-wider">Room {roomCode}</Badge>
          )}
        </div>
        <div className="flex items-center gap-4 text-sm font-medium">
          <span className="text-primary">{isLocalBattle ? 'Player 1' : 'You'}: {playerScore}</span>
          <span className="text-muted-foreground">{opponentLabel}: {botScore}</span>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{isLocalBattle ? 'Player 1' : 'You'}</span>
          <span>{opponentLabel}</span>
        </div>
        <div className="relative h-6 rounded-full bg-muted overflow-hidden">
          <motion.div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 to-blue-400 rounded-full"
            animate={{ width: `${tugPercent}%` }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          />
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">Question {Math.min(currentQIndex + 1, totalQuestions)}/{totalQuestions}</span>
          <div className="w-28 h-2 rounded-full bg-muted overflow-hidden">
            <motion.div
              className="h-full bg-primary"
              animate={{ width: `${(questionTimeLeft / QUESTION_TIME) * 100}%` }}
              transition={{ duration: 0.2 }}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground uppercase tracking-wider text-center">Translate from Polish</p>
        <p className="text-2xl font-bold text-center">{currentQuestion.prompt}</p>
      </div>

      {isLocalBattle ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="rounded-xl border-2 border-blue-500/40 bg-card p-3 space-y-2">
            <p className="text-sm font-semibold text-blue-600">Player 1</p>
            <div className="grid grid-cols-1 gap-2">
              {currentQuestion.options.map((option, idx) => {
                const isSelected = selectedAnswer === idx;
                const isCorrectOption = idx === currentQuestion.correctIndex;

                return (
                  <motion.button
                    key={`p1-${idx}`}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handlePlayerAnswer(idx)}
                    disabled={playerAnswered}
                    className={cn(
                      'p-3 rounded-xl border-2 text-center transition-all font-medium text-sm',
                      !playerAnswered && 'border-border hover:border-blue-400 bg-card',
                      playerAnswered && isCorrectOption && 'border-green-500 bg-green-500/10',
                      playerAnswered && isSelected && !isCorrectOption && 'border-red-500 bg-red-500/10',
                      playerAnswered && !isSelected && !isCorrectOption && 'border-border bg-card opacity-50'
                    )}
                  >
                    {option}
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border-2 border-purple-500/40 bg-card p-3 space-y-2">
            <p className="text-sm font-semibold text-purple-600">Player 2</p>
            <div className="grid grid-cols-1 gap-2">
              {currentQuestion.options.map((option, idx) => {
                const isSelected = player2SelectedAnswer === idx;
                const isCorrectOption = idx === currentQuestion.correctIndex;

                return (
                  <motion.button
                    key={`p2-${idx}`}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handlePlayerAnswer(idx, true)}
                    disabled={player2Answered}
                    className={cn(
                      'p-3 rounded-xl border-2 text-center transition-all font-medium text-sm',
                      !player2Answered && 'border-border hover:border-purple-400 bg-card',
                      player2Answered && isCorrectOption && 'border-green-500 bg-green-500/10',
                      player2Answered && isSelected && !isCorrectOption && 'border-red-500 bg-red-500/10',
                      player2Answered && !isSelected && !isCorrectOption && 'border-border bg-card opacity-50'
                    )}
                  >
                    {option}
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {currentQuestion.options.map((option, idx) => {
            const isSelected = selectedAnswer === idx;
            const isCorrectOption = idx === currentQuestion.correctIndex;

            return (
              <motion.button
                key={idx}
                whileTap={{ scale: 0.97 }}
                onClick={() => handlePlayerAnswer(idx)}
                disabled={isAnswered}
                className={cn(
                  'p-3 rounded-xl border-2 text-center transition-all font-medium text-sm',
                  !isAnswered && 'border-border hover:border-primary/50 bg-card',
                  isAnswered && isCorrectOption && 'border-green-500 bg-green-500/10',
                  isAnswered && isSelected && !isCorrectOption && 'border-red-500 bg-red-500/10',
                  isAnswered && !isSelected && !isCorrectOption && 'border-border bg-card opacity-50'
                )}
              >
                {option}
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}
