'use client';

import { useEffect, useMemo, useState } from 'react';
import { WORDS, VERB_PAIRS, BOOKS } from '@/data/words';
import type { CEFRLevel } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { getAchievements, getAllWordProgress, getGameSessions, getStreak, getTotalXP } from '@/lib/storage';
import {
  BookOpen,
  Target,
  Keyboard,
  Swords,
  Trophy,
  Flame,
  Star,
  TrendingUp,
  GraduationCap,
  CheckCircle2,
} from 'lucide-react';
import Link from 'next/link';

const CEFR_LEVELS: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const ACHIEVEMENTS = [
  { id: 'first_steps', title: 'First Steps', description: 'Complete your first flashcard session', icon: Star, requirement: 1 },
  { id: 'word_warrior', title: 'Word Warrior', description: 'Learn 100 words', icon: GraduationCap, requirement: 100 },
  { id: 'streak_3', title: 'On Fire', description: '3-day learning streak', icon: Flame, requirement: 3 },
  { id: 'battle_first', title: 'First Blood', description: 'Win your first battle', icon: Swords, requirement: 1 },
  { id: 'perfect_round', title: 'Perfectionist', description: 'Get 100% in a quiz', icon: Trophy, requirement: 1 },
  { id: 'speed_demon', title: 'Speed Demon', description: 'Complete typing challenge under 60s', icon: Keyboard, requirement: 1 },
] as const;

const QUICK_ACTIONS = [
  { href: '/flashcards', title: 'Flashcards', icon: BookOpen, color: 'bg-blue-500/10 text-blue-600' },
  { href: '/multiple-choice', title: 'Quiz', icon: Target, color: 'bg-green-500/10 text-green-600' },
  { href: '/typing-challenge', title: 'Type', icon: Keyboard, color: 'bg-purple-500/10 text-purple-600' },
  { href: '/battle-zone', title: 'Battle', icon: Swords, color: 'bg-red-500/10 text-red-600' },
] as const;

export default function DashboardPage() {
  const [totalXP, setTotalXP] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [totalGamesPlayed, setTotalGamesPlayed] = useState(0);
  const [totalWordsLearned, setTotalWordsLearned] = useState(0);
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>([]);
  const [recentSessions, setRecentSessions] = useState<ReturnType<typeof getGameSessions>>([]);

  useEffect(() => {
    const sessions = getGameSessions();
    const streak = getStreak();
    const progress = getAllWordProgress();

    setTotalXP(getTotalXP());
    setCurrentStreak(streak.currentStreak);
    setTotalGamesPlayed(sessions.length);
    setTotalWordsLearned(Object.values(progress).filter((entry) => entry.timesCorrect > 0).length);
    setUnlockedAchievements(getAchievements());
    setRecentSessions(sessions.slice(-5).reverse());
  }, []);

  const wordsByLevel = useMemo(() => {
    const counts: Record<string, number> = {};
    CEFR_LEVELS.forEach((l) => (counts[l] = 0));
    WORDS.forEach((w) => {
      if (counts[w.cefrLevel] !== undefined) counts[w.cefrLevel]++;
    });
    return counts;
  }, []);

  const verbsByLevel = useMemo(() => {
    const counts: Record<string, number> = {};
    CEFR_LEVELS.forEach((l) => (counts[l] = 0));
    VERB_PAIRS.forEach((v) => {
      if (counts[v.cefrLevel] !== undefined) counts[v.cefrLevel]++;
    });
    return counts;
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Welcome to PolishArena. Start learning!</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card p-4 text-center">
          <p className="text-3xl font-bold text-primary">{WORDS.length}</p>
          <p className="text-sm text-muted-foreground">Total Words</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 text-center">
          <p className="text-3xl font-bold text-primary">{VERB_PAIRS.length}</p>
          <p className="text-sm text-muted-foreground">Verb Pairs</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 text-center">
          <p className="text-3xl font-bold text-primary">{BOOKS.length}</p>
          <p className="text-sm text-muted-foreground">Books</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 text-center">
          <p className="text-3xl font-bold text-primary">6</p>
          <p className="text-sm text-muted-foreground">CEFR Levels</p>
        </div>
      </div>

      <div>
        <h2 className="font-semibold mb-3">Your Progress</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-border bg-card p-4 text-center">
            <p className="text-3xl font-bold text-primary">{totalXP}</p>
            <p className="text-sm text-muted-foreground">Total XP</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 text-center">
            <p className="text-3xl font-bold text-primary">{currentStreak}</p>
            <p className="text-sm text-muted-foreground">Current Streak</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 text-center">
            <p className="text-3xl font-bold text-primary">{totalGamesPlayed}</p>
            <p className="text-sm text-muted-foreground">Games Played</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 text-center">
            <p className="text-3xl font-bold text-primary">{totalWordsLearned}</p>
            <p className="text-sm text-muted-foreground">Words Learned</p>
          </div>
        </div>
      </div>

      <div>
        <h2 className="font-semibold mb-3">Quick Start</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {QUICK_ACTIONS.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="rounded-xl border border-border bg-card p-4 text-center hover:border-primary/50 hover:shadow-sm transition-all group"
            >
              <div className={`inline-flex p-3 rounded-lg ${action.color} mb-2`}>
                <action.icon className="h-5 w-5" />
              </div>
              <p className="font-medium text-sm group-hover:text-primary transition-colors">
                {action.title}
              </p>
            </Link>
          ))}
        </div>
      </div>

      <div>
        <h2 className="font-semibold mb-3">Words by CEFR Level</h2>
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          {CEFR_LEVELS.map((level) => {
            const wordCount = wordsByLevel[level];
            const verbCount = verbsByLevel[level];
            const maxWords = Math.max(...Object.values(wordsByLevel));
            return (
              <div key={level} className="flex items-center gap-3">
                <Badge variant="outline" className="w-10 justify-center shrink-0">
                  {level}
                </Badge>
                <div className="flex-1 space-y-1">
                  <Progress value={maxWords > 0 ? (wordCount / maxWords) * 100 : 0} className="h-2" />
                  <p className="text-xs text-muted-foreground">
                    {wordCount} words · {verbCount} verb pairs
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h2 className="font-semibold mb-3">Achievements</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ACHIEVEMENTS.map((achievement) => (
            <div
              key={achievement.id}
              className={`rounded-xl border border-border bg-card p-4 flex items-center gap-3 ${unlockedAchievements.includes(achievement.id) ? 'opacity-100' : 'opacity-60'}`}
            >
              <div className="p-2 rounded-lg bg-muted">
                <achievement.icon className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="font-medium text-sm">{achievement.title}</p>
                <p className="text-xs text-muted-foreground">{achievement.description}</p>
              </div>
              {unlockedAchievements.includes(achievement.id) && (
                <CheckCircle2 className="h-5 w-5 text-green-600 ml-auto" />
              )}
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="font-semibold mb-3">Recent Games</h2>
        <div className="rounded-xl border border-border bg-card p-4 space-y-2">
          {recentSessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sessions yet. Play a game to start tracking progress.</p>
          ) : (
            recentSessions.map((session) => (
              <div key={session.id} className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
                <div>
                  <p className="font-medium text-sm capitalize">{session.mode.replace('-', ' ')}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(session.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <p className="text-sm font-semibold">Score: {session.score}</p>
              </div>
            ))
          )}
        </div>
      </div>

      <div>
        <h2 className="font-semibold mb-3">Source Books</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          {BOOKS.map((book) => (
            <div key={book.id} className="rounded-xl border border-border bg-card p-4">
              <p className="font-medium">{book.title}</p>
              <p className="text-sm text-muted-foreground mt-1">
                Level: {book.cefrLevel} · {book.chapters} chapters
              </p>
              <p className="text-sm text-muted-foreground">
                {WORDS.filter((w) => w.bookId === book.id).length} words
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
