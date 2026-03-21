'use client';

import { useEffect, useState } from 'react';
import { Trophy, Medal, Award, Swords } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getGameSessions, getTotalXP, type StoredGameSession } from '@/lib/storage';

interface LeaderboardRow {
  rank: number;
  mode: string;
  xp: number;
  wins: number;
  losses: number;
  accuracy: string;
  gamesPlayed: number;
}

const MODE_LABELS: Record<string, string> = {
  flashcards: 'Flashcards',
  'multiple-choice': 'Multiple Choice',
  'typing-challenge': 'Typing Challenge',
  'battle-zone': 'Battle Zone',
};

function getRankIcon(rank: number) {
  if (rank === 1) return <Trophy className="h-5 w-5 text-yellow-500" />;
  if (rank === 2) return <Medal className="h-5 w-5 text-gray-400" />;
  if (rank === 3) return <Award className="h-5 w-5 text-amber-700" />;
  return <span className="text-sm font-bold text-muted-foreground w-5 text-center">{rank}</span>;
}

function buildLeaderboard(sessions: StoredGameSession[]): LeaderboardRow[] {
  const byMode = new Map<string, StoredGameSession[]>();
  for (const s of sessions) {
    const existing = byMode.get(s.mode) ?? [];
    existing.push(s);
    byMode.set(s.mode, existing);
  }

  const rows: LeaderboardRow[] = [];
  for (const [mode, modeSessions] of byMode) {
    const totalXP = modeSessions.reduce((sum, s) => sum + s.xpEarned, 0);
    const totalCorrect = modeSessions.reduce((sum, s) => sum + s.correctAnswers, 0);
    const totalQuestions = modeSessions.reduce((sum, s) => sum + s.totalQuestions, 0);
    const accuracy = totalQuestions > 0 ? ((totalCorrect / totalQuestions) * 100).toFixed(0) : '0';

    let wins = 0;
    let losses = 0;
    if (mode === 'battle-zone') {
      for (const s of modeSessions) {
        if (typeof s.battleBotScore === 'number') {
          if (s.score > s.battleBotScore) wins++;
          else if (s.score < s.battleBotScore) losses++;
        }
      }
    }

    rows.push({
      rank: 0,
      mode: MODE_LABELS[mode] ?? mode,
      xp: totalXP,
      wins,
      losses,
      accuracy: `${accuracy}%`,
      gamesPlayed: modeSessions.length,
    });
  }

  rows.sort((a, b) => b.xp - a.xp);
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

export default function LeaderboardPage() {
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [totalXP, setTotalXP] = useState(0);
  const [totalGames, setTotalGames] = useState(0);

  useEffect(() => {
    const sessions = getGameSessions();
    setRows(buildLeaderboard(sessions));
    setTotalXP(getTotalXP());
    setTotalGames(sessions.length);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Trophy className="h-7 w-7" /> Leaderboard
        </h1>
        <p className="text-muted-foreground mt-1">
          Your performance breakdown by game mode. Play more to climb!
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 text-center">
          <p className="text-3xl font-bold text-primary">{totalXP.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Total XP</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 text-center">
          <p className="text-3xl font-bold">{totalGames}</p>
          <p className="text-sm text-muted-foreground">Games Played</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center space-y-3">
          <Swords className="h-12 w-12 mx-auto text-muted-foreground" />
          <p className="text-lg font-medium">No games played yet</p>
          <p className="text-sm text-muted-foreground">
            Play Flashcards, Multiple Choice, Typing Challenge, or Battle Zone to see your stats here.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="grid grid-cols-[auto_1fr_auto_auto_auto_auto] gap-4 px-4 py-3 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
            <span>Rank</span>
            <span>Game Mode</span>
            <span className="text-right">XP</span>
            <span className="text-right">Games</span>
            <span className="text-right">Accuracy</span>
            <span className="text-right">W/L</span>
          </div>
          {rows.map((entry) => (
            <div
              key={entry.mode}
              className="grid grid-cols-[auto_1fr_auto_auto_auto_auto] gap-4 px-4 py-3 border-t border-border items-center hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-center justify-center w-8">
                {getRankIcon(entry.rank)}
              </div>
              <p className="font-medium">{entry.mode}</p>
              <p className="text-right font-mono text-sm">{entry.xp.toLocaleString()}</p>
              <p className="text-right text-sm text-muted-foreground">{entry.gamesPlayed}</p>
              <Badge variant="outline" className="justify-self-end">{entry.accuracy}</Badge>
              <p className="text-right text-sm text-muted-foreground">
                {entry.wins > 0 || entry.losses > 0 ? `${entry.wins}/${entry.losses}` : '—'}
              </p>
            </div>
          ))}
        </div>
      )}

      <p className="text-center text-sm text-muted-foreground">
        Connect Supabase for a global leaderboard with other players.
      </p>
    </div>
  );
}
