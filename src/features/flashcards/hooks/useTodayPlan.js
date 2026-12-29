import { useMemo } from 'react';

import { useFlashcardStore } from '../store/flashcardStore';
import { getNextStudyDay, selectLastHourCards, selectTodayCards } from '../utils/cardSelection';

import { useFlashcards } from './flashcardQueries';
import { useStudyDay } from './useStudyDay';

/** What the student should study today, across every module they have started. */
export function useTodayPlan() {
  const startedModuleRefs = useFlashcardStore((state) => state.startedModuleRefs);
  const memories = useFlashcardStore((state) => state.memories);
  const day = useStudyDay();
  const { cards, isLoading, hasError, retry } = useFlashcards(startedModuleRefs);

  const plan = useMemo(
    () => ({
      todayCards: selectTodayCards(cards, memories, day),
      lastHourCards: selectLastHourCards(cards, memories, day),
      nextStudyDay: getNextStudyDay(cards, memories, day),
    }),
    [cards, memories, day]
  );

  return { ...plan, day, memories, cards, startedModuleRefs, isLoading, hasError, retry };
}
