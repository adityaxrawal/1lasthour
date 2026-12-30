import { useStorageSync } from '@/hooks/useStorageSync';

import { STORAGE_KEY, useStudyGuideStore } from '../store/studyGuideStore';

const isStudyGuideKey = (name) => name === STORAGE_KEY;
const reload = () => useStudyGuideStore.persist.rehydrate();

/**
 * Keeps this tab in step with progress saved in other tabs.
 */
export function useStudyGuideSync() {
  useStorageSync(isStudyGuideKey, reload);
}
