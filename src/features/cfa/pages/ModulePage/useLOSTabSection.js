import { useState, useCallback } from 'react';

const findIndex = (learningOutcomes, losId) =>
  Math.max(0, learningOutcomes?.findIndex((los) => los.id === losId) ?? 0);

/** @param {string | null} [initialLosId] - Outcome to open first, such as one named in a link */
export function useLOSTabSection(learningOutcomes, initialLosId = null) {
  const [selectedIndex, setSelectedIndex] = useState(() =>
    findIndex(learningOutcomes, initialLosId)
  );
  const selectedLOS = learningOutcomes?.[selectedIndex] || null;

  const goToPrev = useCallback(() => setSelectedIndex((i) => Math.max(0, i - 1)), []);
  const goToNext = useCallback(
    () => setSelectedIndex((i) => Math.min((learningOutcomes?.length || 1) - 1, i + 1)),
    [learningOutcomes?.length]
  );

  return {
    selectedIndex,
    setSelectedIndex,
    selectedLOS,
    goToPrev,
    goToNext,
  };
}
