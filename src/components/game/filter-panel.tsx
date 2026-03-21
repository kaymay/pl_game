'use client';

import { useGameStore } from '@/store/game-store';
import { BOOKS, CHAPTERS } from '@/data/words';
import type { CEFRLevel } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Filter, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const ALL_CEFR: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export function GameFilterPanel() {
  const { filter, setFilter, resetFilter } = useGameStore();
  const [isOpen, setIsOpen] = useState(false);

  const hasFilters =
    filter.bookIds.length > 0 ||
    filter.chapters.length > 0 ||
    filter.cefrLevels.length > 0;

  const toggleBook = (bookId: number) => {
    const next = filter.bookIds.includes(bookId)
      ? filter.bookIds.filter((id) => id !== bookId)
      : [...filter.bookIds, bookId];
    setFilter({ bookIds: next, chapters: [] });
  };

  const toggleChapter = (chapter: number) => {
    const next = filter.chapters.includes(chapter)
      ? filter.chapters.filter((c) => c !== chapter)
      : [...filter.chapters, chapter];
    setFilter({ chapters: next });
  };

  const toggleCEFR = (level: CEFRLevel) => {
    const next = filter.cefrLevels.includes(level)
      ? filter.cefrLevels.filter((l) => l !== level)
      : [...filter.cefrLevels, level];
    setFilter({ cefrLevels: next });
  };

  const selectedBooks = filter.bookIds.length > 0 ? filter.bookIds : [];
  const availableChapters = selectedBooks.length > 0
    ? selectedBooks.flatMap((bookId) => [...(CHAPTERS[bookId as 1 | 2 | 3] || [])] as { chapter: number; title: string; topic: string }[])
    : [];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsOpen(!isOpen)}
          className="gap-2"
        >
          <Filter className="h-4 w-4" />
          Filters
          {hasFilters && (
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
              {filter.bookIds.length + filter.cefrLevels.length + filter.chapters.length}
            </Badge>
          )}
        </Button>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={resetFilter} className="gap-1 text-xs">
            <X className="h-3 w-3" />
            Clear
          </Button>
        )}
      </div>

      {isOpen && (
        <div className="rounded-lg border border-border bg-card p-4 space-y-4">
          <div>
            <p className="text-sm font-medium mb-2">CEFR Level</p>
            <div className="flex flex-wrap gap-2">
              {ALL_CEFR.map((level) => (
                <Button
                  key={level}
                  variant={filter.cefrLevels.includes(level) ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => toggleCEFR(level)}
                  className="h-8"
                >
                  {level}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium mb-2">Book</p>
            <div className="flex flex-col gap-2">
              {BOOKS.map((book) => (
                <Button
                  key={book.id}
                  variant={filter.bookIds.includes(book.id) ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => toggleBook(book.id)}
                  className="h-auto py-2 justify-start text-left"
                >
                  <span className="truncate">{book.title} ({book.cefrLevel})</span>
                </Button>
              ))}
            </div>
          </div>

          {availableChapters.length > 0 && (
            <div>
              <p className="text-sm font-medium mb-2">Chapter</p>
              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                {availableChapters.map((ch) => (
                  <Button
                    key={`${ch.chapter}`}
                    variant={filter.chapters.includes(ch.chapter) ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => toggleChapter(ch.chapter)}
                    className="h-7 text-xs"
                  >
                    {ch.chapter}. {ch.title}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
