import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import { ROUTES } from '@/config/routes';

import { useFlashcardStore } from '../store/flashcardStore';

/** Starts a set with the given cards and opens it. */
export function useStartSet() {
  const navigate = useNavigate();
  const startSet = useFlashcardStore((state) => state.startSet);

  return useCallback(
    (cards) => {
      startSet(cards);
      navigate(ROUTES.FLASHCARDS_STUDY);
    },
    [navigate, startSet]
  );
}
