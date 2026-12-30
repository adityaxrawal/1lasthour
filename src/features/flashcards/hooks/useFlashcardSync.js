import { useStorageSync } from '@/hooks/useStorageSync';

import { useFlashcardStore } from '../store/flashcardStore';
import { isProgressKey } from '../store/progressStorage';

/** Keeps this tab in step with cards answered in other tabs. */
export function useFlashcardSync() {
  useStorageSync(
    isProgressKey,
    useFlashcardStore((state) => state.reload)
  );
}
