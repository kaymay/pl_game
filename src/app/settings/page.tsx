'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Moon, Monitor, Sun, Trash2, Info, User } from 'lucide-react';
import { toast } from 'sonner';
import { useGameStore } from '@/store/game-store';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const APP_VERSION = '0.1.0';

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const;

export default function SettingsPage() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const user = useGameStore((state) => state.user);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleClearProgress = () => {
    const confirmed = window.confirm(
      'This will clear all local progress data for PolishArena on this device. Continue?'
    );

    if (!confirmed) return;

    try {
      const keysToRemove: string[] = [];

      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key?.startsWith('polish-arena-')) {
          keysToRemove.push(key);
        }
      }

      keysToRemove.forEach((key) => window.localStorage.removeItem(key));

      toast.success(
        keysToRemove.length > 0
          ? `Cleared ${keysToRemove.length} PolishArena data key${keysToRemove.length === 1 ? '' : 's'}.`
          : 'No PolishArena local progress data found to clear.'
      );
    } catch {
      toast.error('Could not clear local progress data. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="mt-1 text-muted-foreground">
          Personalize your experience and manage your local data.
        </p>
      </div>

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sun className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold">Dark Mode</h2>
          {mounted && (
            <Badge variant="outline" className="ml-auto">
              {theme === 'system' ? `System (${resolvedTheme ?? 'light'})` : theme}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {THEME_OPTIONS.map((option) => {
            const isActive = theme === option.value;
            return (
              <Button
                key={option.value}
                variant={isActive ? 'default' : 'outline'}
                onClick={() => setTheme(option.value)}
              >
                <option.icon className="h-4 w-4" />
                {option.label}
              </Button>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold">Profile</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">Display Name</p>
            <p className="font-medium mt-1">{user?.displayName ?? 'Guest Learner'}</p>
          </div>
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">XP</p>
            <p className="font-medium mt-1">{user?.totalXp ?? 0}</p>
          </div>
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">CEFR Level</p>
            <div className="mt-1">
              <Badge variant="outline">{user?.cefrLevel ?? 'A1'}</Badge>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Trash2 className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold">Data Management</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Remove all local progress entries stored with the <code>polish-arena-*</code> prefix.
        </p>
        <Button variant="destructive" onClick={handleClearProgress}>
          <Trash2 className="h-4 w-4" />
          Clear All Progress
        </Button>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold">About</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">App</p>
            <p className="font-medium mt-1">PolishArena</p>
          </div>
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">Version</p>
            <p className="font-medium mt-1">{APP_VERSION}</p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Learn Polish through game-based practice with content from 3 books, 2142 words, and
          301 verb pairs.
        </p>
      </section>
    </div>
  );
}
