'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import {
  BookOpen,
  Target,
  Keyboard,
  Swords,
  LayoutDashboard,
  Trophy,
  Settings,
  Sparkles,
  MessageSquare,
  LogOut,
  GraduationCap,
} from 'lucide-react';

const B1_ITEM = { href: '/b1/web/index.html', label: 'B1 Lessons', icon: GraduationCap } as const;

const NAV_ITEMS = [
  { href: '/games', label: 'Games', icon: Target },
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/flashcards', label: 'Flashcards', icon: BookOpen },
  { href: '/multiple-choice', label: 'Multiple Choice', icon: Target },
  { href: '/typing-challenge', label: 'Typing Challenge', icon: Keyboard },
  { href: '/diacritics', label: 'Diacritics', icon: Sparkles },
  { href: '/sentence-builder', label: 'Sentences', icon: MessageSquare },
  { href: '/battle-zone', label: 'Battle Zone', icon: Swords },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
] as const;

const MOBILE_HREFS = ['/games', '/flashcards', '/battle-zone', '/dashboard', '/leaderboard'];
const MOBILE_ITEMS = MOBILE_HREFS.map((h) => NAV_ITEMS.find((i) => i.href === h)!);

export function Sidebar() {
  const pathname = usePathname();
  const { user, isLoading, isGuest, signOut } = useAuth();

  const initials = user?.displayName
    ? user.displayName
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('')
    : 'GP';

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-card border-r border-border">
      <div className="flex items-center gap-3 px-6 py-5 border-b border-border">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold text-lg">
          PL
        </div>
        <div>
          <h1 className="font-bold text-lg leading-tight">PolishArena</h1>
          <p className="text-xs text-muted-foreground">Ucz się polskiego!</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        <a
          href={B1_ITEM.href}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
        >
          <B1_ITEM.icon className="h-5 w-5 shrink-0" />
          {B1_ITEM.label}
        </a>
        {NAV_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent'
              )}
            >
              <item.icon className="h-5 w-5 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="px-3 py-4 border-t border-border space-y-3">
        <div className="rounded-xl border border-border bg-background p-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">
                {isLoading ? 'Loading...' : user?.displayName ?? 'Guest Player'}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {isLoading ? 'Syncing profile' : user?.email ?? 'guest@local'}
              </p>
            </div>
          </div>
          <div className="mt-2 text-xs text-muted-foreground">
            {isGuest ? 'Guest mode enabled' : 'Authenticated session'}
          </div>
        </div>

        <Link
          href="/settings"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
        >
          <Settings className="h-5 w-5" />
          Settings
        </Link>

        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={() => {
            void signOut();
          }}
          disabled={isLoading}
        >
          <LogOut className="h-4 w-4" />
          Log out
        </Button>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 bg-card border-t border-border z-50">
      <div className="flex justify-around py-2">
        <a
          href={B1_ITEM.href}
          className="flex flex-col items-center gap-0.5 px-2 py-1 text-xs font-medium text-muted-foreground transition-colors"
        >
          <B1_ITEM.icon className="h-5 w-5" />
          <span className="truncate max-w-[60px]">B1</span>
        </a>
        {MOBILE_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center gap-0.5 px-2 py-1 text-xs font-medium transition-colors',
                isActive ? 'text-primary' : 'text-muted-foreground'
              )}
            >
              <item.icon className="h-5 w-5" />
              <span className="truncate max-w-[60px]">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
