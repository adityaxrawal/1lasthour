import React from 'react';

import { useFlashcardStore } from '../store/flashcardStore';

/** Warns the student when the browser refuses to keep their progress. */
export function NotSavedNotice() {
  const isSaved = useFlashcardStore((state) => state.isSaved);
  return isSaved ? null : (
    <div role="status" className="bg-amber-tint">
      <p className="mx-auto max-w-[1120px] px-5 py-3 text-[15px] font-medium text-[#8a4d00] md:px-6 dark:text-[#f5b866]">
        Your browser is blocking saved data. You can still study, but your cards will reset when you
        close this tab.
      </p>
    </div>
  );
}
