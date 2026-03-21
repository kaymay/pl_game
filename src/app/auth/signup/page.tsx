'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AtSign, Lock, UserRound, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/auth-context';

export default function SignupPage() {
  const router = useRouter();
  const { signUp, isGuest, isLoading } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setIsSubmitting(true);

    const result = await signUp(email.trim(), password, displayName.trim());
    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    if (isGuest) {
      router.push('/dashboard');
      return;
    }

    setSuccess('Account created. Check your email to confirm your account if required.');
  };

  return (
    <div className="min-h-[calc(100vh-7rem)] flex items-center justify-center py-6">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 space-y-6">
        <div className="space-y-2 text-center">
          <Badge variant="outline" className="mx-auto">
            PolishArena Auth
          </Badge>
          <h1 className="text-2xl font-bold">Create account</h1>
          <p className="text-sm text-muted-foreground">
            Save progress and keep practicing every day.
          </p>
          {isGuest && (
            <p className="text-xs text-muted-foreground">
              Supabase is not configured, signup updates the local guest profile.
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="displayName" className="text-sm font-medium">
              Display name
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 h-10">
              <UserRound className="h-4 w-4 text-muted-foreground" />
              <input
                id="displayName"
                type="text"
                required
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                className="w-full bg-transparent text-sm outline-none"
                placeholder="Guest Player"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 h-10">
              <AtSign className="h-4 w-4 text-muted-foreground" />
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full bg-transparent text-sm outline-none"
                placeholder="you@example.com"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="text-sm font-medium">
              Password
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 h-10">
              <Lock className="h-4 w-4 text-muted-foreground" />
              <input
                id="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full bg-transparent text-sm outline-none"
                placeholder="At least 6 characters"
              />
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          {success && <p className="text-sm text-primary">{success}</p>}

          <Button type="submit" className="w-full" disabled={isSubmitting || isLoading}>
            <UserPlus className="h-4 w-4" />
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="text-sm text-center text-muted-foreground">
          Already have an account?{' '}
          <Link href="/auth/login" className="text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
