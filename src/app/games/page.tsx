import Link from 'next/link';
import { BookOpen, Target, Keyboard, Swords, Sparkles, MessageSquare, GraduationCap } from 'lucide-react';

const MODES = [
  {
    href: '/flashcards',
    title: 'Flashcards',
    description: 'Swipe through cards with spaced repetition. Learn at your own pace.',
    icon: BookOpen,
    color: 'bg-blue-500/10 text-blue-600',
  },
  {
    href: '/multiple-choice',
    title: 'Multiple Choice',
    description: 'Test vocabulary and verb aspects (niedokonany ↔ dokonany).',
    icon: Target,
    color: 'bg-green-500/10 text-green-600',
  },
  {
    href: '/typing-challenge',
    title: 'Typing Challenge',
    description: 'Type Polish words with proper diacritics. Speed and accuracy matter.',
    icon: Keyboard,
    color: 'bg-purple-500/10 text-purple-600',
  },
  {
    href: '/diacritics',
    title: 'Diacritics',
    description: 'Master Polish diacritical marks under time pressure and boost spelling precision.',
    icon: Sparkles,
    color: 'bg-orange-500/10 text-orange-600',
  },
  {
    href: '/sentence-builder',
    title: 'Sentence Builder',
    description: 'Build Polish sentences from shuffled word tiles to train natural word order.',
    icon: MessageSquare,
    color: 'bg-teal-500/10 text-teal-600',
  },
  {
    href: '/battle-zone',
    title: 'Battle Zone',
    description: 'Compete against players or AI in timed word battles.',
    icon: Swords,
    color: 'bg-red-500/10 text-red-600',
  },
] as const;

export default function GamesPage() {
  return (
    <div className="space-y-8">
      <div className="flex justify-end">
        <a
          href="/b1/web/index.html"
          className="inline-flex items-center gap-2 rounded-lg border border-primary/40 px-4 py-2 text-sm font-medium text-primary hover:bg-primary/10 transition-colors"
        >
          <GraduationCap className="h-4 w-4" />
          Back to B1 lessons
        </a>
      </div>
      <div className="text-center space-y-3 py-8">
        <h1 className="text-4xl font-bold tracking-tight">
          Polish<span className="text-primary">Arena</span>
        </h1>
        <p className="text-muted-foreground text-lg max-w-xl mx-auto">
          Master Polish through interactive games. From A1 basics to C2 mastery — flashcards,
          quizzes, typing drills, and live battles.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {MODES.map((mode) => (
          <Link
            key={mode.href}
            href={mode.href}
            className="group rounded-xl border border-border bg-card p-6 hover:border-primary/50 hover:shadow-md transition-all"
          >
            <div className="flex items-start gap-4">
              <div className={`rounded-lg p-3 ${mode.color}`}>
                <mode.icon className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <h2 className="font-semibold text-lg group-hover:text-primary transition-colors">
                  {mode.title}
                </h2>
                <p className="text-sm text-muted-foreground mt-1">{mode.description}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card p-6">
        <h3 className="font-semibold mb-3">Content Sources</h3>
        <div className="grid sm:grid-cols-3 gap-3">
          {[
            { title: 'Hurra!!! Po polsku 1', level: 'A1-A2', chapters: '20 lekcji' },
            { title: 'Hurra!!! Po polsku 2', level: 'B1', chapters: '18 lekcji' },
            { title: 'Speak Polish Guide', level: 'A1-A2', chapters: '25 chapters' },
          ].map((book) => (
            <div key={book.title} className="rounded-lg bg-muted/50 p-3">
              <p className="font-medium text-sm">{book.title}</p>
              <p className="text-xs text-muted-foreground">
                {book.level} · {book.chapters}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
