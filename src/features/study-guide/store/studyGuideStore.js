import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { createSafeStorage } from '@/lib/safeStorage';

import { normalizeTopicIds, normalizeWeeklyHours, sanitizeProgress } from './sanitizeProgress';

export const STORAGE_KEY = '1lasthour-study-guide';

const storage = createSafeStorage();

const pickProgress = ({ examId, weeklyHours, completedTopicIds }) => ({
  examId,
  weeklyHours,
  completedTopicIds,
});

/**
 * The student's study guide choices, saved in this browser.
 *
 * Every change re-reads storage first and then applies itself on top. Two tabs open at once
 * would otherwise overwrite each other's ticks with their own older copy.
 */
export const useStudyGuideStore = create(
  persist(
    (set, get, api) => {
      const update = (recipe) => {
        api.persist.rehydrate();
        set(recipe);

        const isSaved = storage.isPersistent();
        if (get().isSaved !== isSaved) set({ isSaved });
      };

      return {
        ...sanitizeProgress(null),

        /** False when the browser refused to store the latest change. Never persisted. */
        isSaved: true,

        selectExam: (examId) => update({ examId }),

        setWeeklyHours: (hours) => update({ weeklyHours: normalizeWeeklyHours(hours) }),

        /** Sets a state rather than flipping one, so repeating the call is harmless. */
        setTopicDone: (topicId, isDone) =>
          update(({ completedTopicIds }) => ({
            completedTopicIds: normalizeTopicIds(
              isDone
                ? [...completedTopicIds, topicId]
                : completedTopicIds.filter((id) => id !== topicId)
            ),
          })),
      };
    },
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => storage),
      partialize: pickProgress,
      // Each field is checked in `merge`, so data from any version can go through it.
      migrate: (persisted) => persisted,
      // Storage is the source of truth. If another tab cleared it, this resets to defaults too.
      merge: (persisted, current) => ({ ...current, ...sanitizeProgress(persisted) }),
    }
  )
);
