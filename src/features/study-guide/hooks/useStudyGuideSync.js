import { useEffect } from 'react';

import { STORAGE_KEY, useStudyGuideStore } from '../store/studyGuideStore';

/**
 * Keeps this tab in step with progress saved in other tabs.
 */
export function useStudyGuideSync() {
  useEffect(() => {
    const handleStorage = (event) => {
      // A null key means that the whole storage was cleared.
      if (event.key === null || event.key === STORAGE_KEY) {
        useStudyGuideStore.persist.rehydrate();
      }
    };

    // Another tab may have saved while this page was not mounted to hear about it.
    useStudyGuideStore.persist.rehydrate();
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);
}
