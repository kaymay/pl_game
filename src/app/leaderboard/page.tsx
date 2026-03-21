'use client';

import { Trophy, Medal, Award } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

const MOCK_LEADERBOARD = [
  { rank: 1, name: 'Anna K.', xp: 12450, wins: 34, losses: 8, level: 'B1' },
  { rank: 2, name: 'Tomek W.', xp: 10200, wins: 28, losses: 12, level: 'A2' },
  { rank: 3, name: 'Marta S.', xp: 9800, wins: 25, losses: 10, level: 'B2' },
  { rank: 4, name: 'Piotr N.', xp: 8500, wins: 22, losses: 14, level: 'A2' },
  { rank: 5, name: 'Kasia D.', xp: 7200, wins: 19, losses: 11, level: 'B1' },
  { rank: 6, name: 'Marek L.', xp: 6100, wins: 16, losses: 9, level: 'A1' },
  { rank: 7, name: 'Ewa R.', xp: 5400, wins: 14, losses: 13, level: 'A1' },
  { rank: 8, name: 'Jakub M.', xp: 4800, wins: 12, losses: 8, level: 'A2' },
  { rank: 9, name: 'Zofia P.', xp: 3900, wins: 10, losses: 7, level: 'A1' },
  { rank: 10, name: 'Adam G.', xp: 3200, wins: 8, losses: 6, level: 'A1' },
];

function getRankIcon(rank: number) {
  if (rank === 1) return <Trophy className="h-5 w-5 text-yellow-500" />;
  if (rank === 2) return <Medal className="h-5 w-5 text-gray-400" />;
  if (rank === 3) return <Award className="h-5 w-5 text-amber-700" />;
  return <span className="text-sm font-bold text-muted-foreground w-5 text-center">{rank}</span>;
}

export default function LeaderboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Trophy className="h-7 w-7" /> Leaderboard
        </h1>
        <p className="text-muted-foreground mt-1">
          Top players this week. Win Battle Zone matches to climb the ranks!
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-4 px-4 py-3 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
          <span>Rank</span>
          <span>Player</span>
          <span className="text-right">XP</span>
          <span className="text-right">W/L</span>
          <span className="text-right">Level</span>
        </div>
        {MOCK_LEADERBOARD.map((entry) => (
          <div
            key={entry.rank}
            className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-4 px-4 py-3 border-t border-border items-center hover:bg-muted/30 transition-colors"
          >
            <div className="flex items-center justify-center w-8">
              {getRankIcon(entry.rank)}
            </div>
            <p className="font-medium">{entry.name}</p>
            <p className="text-right font-mono text-sm">{entry.xp.toLocaleString()}</p>
            <p className="text-right text-sm text-muted-foreground">
              {entry.wins}/{entry.losses}
            </p>
            <Badge variant="outline" className="justify-self-end">{entry.level}</Badge>
          </div>
        ))}
      </div>

      <p className="text-center text-sm text-muted-foreground">
        Connect Supabase to see live leaderboard data.
      </p>
    </div>
  );
}
