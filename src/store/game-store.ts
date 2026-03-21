import { create } from 'zustand';
import type {
  Word,
  VerbPair,
  GameFilter,
  CEFRLevel,
  FlashcardDirection,
  MultipleChoiceMode,
  UserProfile,
  BattleState,
  BattleConfig,
} from '@/types';

interface GameStore {
  filter: GameFilter;
  setFilter: (filter: Partial<GameFilter>) => void;
  resetFilter: () => void;

  flashcardDirection: FlashcardDirection;
  setFlashcardDirection: (d: FlashcardDirection) => void;

  multipleChoiceMode: MultipleChoiceMode;
  setMultipleChoiceMode: (m: MultipleChoiceMode) => void;

  currentSessionScore: number;
  currentSessionCorrect: number;
  currentSessionTotal: number;
  incrementScore: (correct: boolean, xp: number) => void;
  resetSession: () => void;

  usedWordIds: Set<string>;
  markWordUsed: (id: string) => void;
  resetUsedWords: () => void;

  user: UserProfile | null;
  setUser: (user: UserProfile | null) => void;

  battleConfig: BattleConfig | null;
  setBattleConfig: (config: BattleConfig | null) => void;

  battleState: BattleState | null;
  setBattleState: (state: BattleState | null) => void;
}

const DEFAULT_FILTER: GameFilter = {
  bookIds: [],
  chapters: [],
  cefrLevels: [],
  categories: [],
};

export const useGameStore = create<GameStore>((set) => ({
  filter: DEFAULT_FILTER,
  setFilter: (partial) =>
    set((state) => ({ filter: { ...state.filter, ...partial } })),
  resetFilter: () => set({ filter: DEFAULT_FILTER }),

  flashcardDirection: 'pl-to-en',
  setFlashcardDirection: (d) => set({ flashcardDirection: d }),

  multipleChoiceMode: 'vocabulary',
  setMultipleChoiceMode: (m) => set({ multipleChoiceMode: m }),

  currentSessionScore: 0,
  currentSessionCorrect: 0,
  currentSessionTotal: 0,
  incrementScore: (correct, xp) =>
    set((state) => ({
      currentSessionScore: state.currentSessionScore + xp,
      currentSessionCorrect: state.currentSessionCorrect + (correct ? 1 : 0),
      currentSessionTotal: state.currentSessionTotal + 1,
    })),
  resetSession: () =>
    set({
      currentSessionScore: 0,
      currentSessionCorrect: 0,
      currentSessionTotal: 0,
    }),

  usedWordIds: new Set<string>(),
  markWordUsed: (id) =>
    set((state) => {
      const next = new Set(state.usedWordIds);
      next.add(id);
      return { usedWordIds: next };
    }),
  resetUsedWords: () => set({ usedWordIds: new Set<string>() }),

  user: null,
  setUser: (user) => set({ user }),

  battleConfig: null,
  setBattleConfig: (config) => set({ battleConfig: config }),

  battleState: null,
  setBattleState: (state) => set({ battleState: state }),
}));
