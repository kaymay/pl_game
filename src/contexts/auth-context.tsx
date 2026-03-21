'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { createBrowserClient } from '@supabase/ssr';
import type { UserProfile } from '@/types';
import { useGameStore } from '@/store/game-store';

const GUEST_STORAGE_KEY = 'polish-arena-guest-user';
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

type AuthResult = {
  error: string | null;
};

type AuthContextValue = {
  user: UserProfile | null;
  isLoading: boolean;
  isGuest: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string, displayName: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function makeDefaultGuestUser(): UserProfile {
  return {
    id: 'guest',
    email: 'guest@local',
    displayName: 'Guest Player',
    totalXp: 0,
    cefrLevel: 'A1',
    streakDays: 0,
    createdAt: new Date().toISOString(),
  };
}

function sanitizeGuestUser(raw: unknown): UserProfile {
  const fallback = makeDefaultGuestUser();

  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const candidate = raw as Partial<UserProfile>;

  return {
    id: 'guest',
    email: typeof candidate.email === 'string' && candidate.email.length > 0 ? candidate.email : fallback.email,
    displayName:
      typeof candidate.displayName === 'string' && candidate.displayName.length > 0
        ? candidate.displayName
        : fallback.displayName,
    avatarUrl: typeof candidate.avatarUrl === 'string' ? candidate.avatarUrl : undefined,
    totalXp: typeof candidate.totalXp === 'number' ? candidate.totalXp : fallback.totalXp,
    cefrLevel: candidate.cefrLevel ?? fallback.cefrLevel,
    streakDays: typeof candidate.streakDays === 'number' ? candidate.streakDays : fallback.streakDays,
    createdAt:
      typeof candidate.createdAt === 'string' && candidate.createdAt.length > 0
        ? candidate.createdAt
        : fallback.createdAt,
  };
}

function supabaseUserToProfile(user: SupabaseUser): UserProfile {
  const displayName =
    typeof user.user_metadata?.display_name === 'string' && user.user_metadata.display_name.length > 0
      ? user.user_metadata.display_name
      : typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.length > 0
        ? user.user_metadata.full_name
        : user.email?.split('@')[0] ?? 'Player';

  return {
    id: user.id,
    email: user.email ?? '',
    displayName,
    avatarUrl: typeof user.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : undefined,
    totalXp: 0,
    cefrLevel: 'A1',
    streakDays: 0,
    createdAt: user.created_at ?? new Date().toISOString(),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const hasSupabaseUrl = SUPABASE_URL.length > 0;
  const isGuest = !hasSupabaseUrl;
  const setGameUser = useGameStore((state) => state.setUser);

  const supabase = useMemo(() => {
    if (!hasSupabaseUrl) {
      return null;
    }

    return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }, [hasSupabaseUrl]);

  useEffect(() => {
    if (!supabase) {
      const guestUser = (() => {
        try {
          const stored = window.localStorage.getItem(GUEST_STORAGE_KEY);
          if (!stored) {
            const fresh = makeDefaultGuestUser();
            window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(fresh));
            return fresh;
          }
          const parsed: unknown = JSON.parse(stored);
          const sanitized = sanitizeGuestUser(parsed);
          window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(sanitized));
          return sanitized;
        } catch {
          const fallback = makeDefaultGuestUser();
          window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(fallback));
          return fallback;
        }
      })();

      setUser(guestUser);
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    const boot = async () => {
      const { data } = await supabase.auth.getSession();
      if (!isMounted) {
        return;
      }

      setUser(data.session?.user ? supabaseUserToProfile(data.session.user) : null);
      setIsLoading(false);
    };

    void boot();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ? supabaseUserToProfile(session.user) : null);
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    setGameUser(user);
  }, [user, setGameUser]);

  const signIn = useCallback<AuthContextValue['signIn']>(
    async (email, password) => {
      if (!supabase) {
        const currentGuest = (() => {
          try {
            const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
            if (!raw) {
              return makeDefaultGuestUser();
            }
            return sanitizeGuestUser(JSON.parse(raw) as unknown);
          } catch {
            return makeDefaultGuestUser();
          }
        })();

        const nextGuest: UserProfile = {
          ...currentGuest,
          email: email.trim().length > 0 ? email.trim() : currentGuest.email,
        };

        window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(nextGuest));
        setUser(nextGuest);
        return { error: null };
      }

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      return { error: error?.message ?? null };
    },
    [supabase]
  );

  const signUp = useCallback<AuthContextValue['signUp']>(
    async (email, password, displayName) => {
      if (!supabase) {
        const currentGuest = (() => {
          try {
            const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
            if (!raw) {
              return makeDefaultGuestUser();
            }
            return sanitizeGuestUser(JSON.parse(raw) as unknown);
          } catch {
            return makeDefaultGuestUser();
          }
        })();

        const nextGuest: UserProfile = {
          ...currentGuest,
          email: email.trim().length > 0 ? email.trim() : currentGuest.email,
          displayName: displayName.trim().length > 0 ? displayName.trim() : currentGuest.displayName,
        };

        window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(nextGuest));
        setUser(nextGuest);
        return { error: null };
      }

      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayName,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      return { error: error?.message ?? null };
    },
    [supabase]
  );

  const signOut = useCallback(async () => {
    if (!supabase) {
      const guestUser = makeDefaultGuestUser();
      window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(guestUser));
      setUser(guestUser);
      return;
    }

    await supabase.auth.signOut();
  }, [supabase]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isGuest,
      signIn,
      signUp,
      signOut,
    }),
    [user, isLoading, isGuest, signIn, signUp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
