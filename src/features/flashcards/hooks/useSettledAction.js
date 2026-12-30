import { useCallback, useLayoutEffect, useRef } from 'react';

const SETTLE_MS = 250;

/**
 * Holds back actions for a moment after the screen changes. Without this, the second tap of a
 * double tap lands on whatever button has just appeared under the finger.
 *
 * @param {unknown} screen - Changes whenever the buttons on screen change
 * @returns {(action: () => void) => void}
 */
export function useSettledAction(screen) {
  const changedAt = useRef(-Infinity);

  useLayoutEffect(() => {
    changedAt.current = performance.now();
  }, [screen]);

  return useCallback((action) => {
    if (performance.now() - changedAt.current >= SETTLE_MS) action();
  }, []);
}
