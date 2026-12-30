import { useQueries, useQuery } from '@tanstack/react-query';

import { flashcardsApi } from '../api/flashcardsApi';

const STALE_TIME_MS = 10 * 60 * 1000;

const queryKeys = {
  modules: ['flashcards', 'modules'],
  cards: (moduleRef) => ['flashcards', 'cards', moduleRef],
};

/** Modules that have flashcards. */
export function useFlashcardModules() {
  return useQuery({
    queryKey: queryKeys.modules,
    queryFn: flashcardsApi.getModules,
    staleTime: STALE_TIME_MS,
  });
}

function combineCards(queries) {
  const cards = queries.flatMap((query) => query.data ?? []);
  return {
    cards,
    cardsById: new Map(cards.map((card) => [card.id, card])),
    isLoading: queries.some((query) => query.isLoading),
    /** Some modules failed. The others can still be studied. */
    hasError: queries.some((query) => query.isError && !query.data),
    retry: () => queries.filter((query) => query.isError).forEach((query) => query.refetch()),
  };
}

/**
 * Cards for several modules. Each module is cached on its own, so opening one more module
 * never loads the others again.
 */
export function useFlashcards(moduleRefs) {
  return useQueries({
    queries: moduleRefs.map((moduleRef) => ({
      queryKey: queryKeys.cards(moduleRef),
      queryFn: () => flashcardsApi.getModuleCards(moduleRef),
      staleTime: STALE_TIME_MS,
      // A set in progress must not lose its cards while the student thinks.
      gcTime: Infinity,
    })),
    combine: combineCards,
  });
}
