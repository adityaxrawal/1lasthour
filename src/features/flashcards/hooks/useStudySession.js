import { useMemo } from 'react';

import { useFlashcardStore } from '../store/flashcardStore';
import { getSetProgress } from '../utils/studySet';

import { useFlashcards } from './flashcardQueries';

const NO_CARDS = [];

/** The saved study set together with its cards, or `studySet: null` when there is none. */
export function useStudySession() {
  const studySet = useFlashcardStore((state) => state.studySet);
  const setCards = studySet?.cards ?? NO_CARDS;
  const moduleRefs = useMemo(
    () => [...new Set(setCards.map((card) => card.moduleRef))].sort(),
    [setCards]
  );
  const { cardsById, isLoading, hasError, retry } = useFlashcards(moduleRefs);
  const progress = useMemo(
    () => (studySet ? getSetProgress(studySet, (cardId) => cardsById.has(cardId)) : null),
    [studySet, cardsById]
  );

  return { studySet, cardsById, progress, isLoading, hasError, retry };
}
