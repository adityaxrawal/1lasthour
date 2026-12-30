import { useSyncExternalStore } from 'react';

import { getToday } from '@/utils/calendarDay';

/** Milliseconds until just after the next local midnight. */
function getDelayToNextDay() {
  const now = new Date();
  const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return nextDay.getTime() - now.getTime();
}

function subscribe(onChange) {
  let timer;

  const scheduleNextDay = () => {
    clearTimeout(timer);
    timer = setTimeout(handleChange, getDelayToNextDay());
  };

  // Timers pause while a laptop sleeps, so check again whenever the tab comes back.
  function handleChange() {
    onChange();
    scheduleNextDay();
  }

  scheduleNextDay();
  document.addEventListener('visibilitychange', handleChange);

  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', handleChange);
  };
}

const getSnapshot = () => getToday();

/**
 * Today as a calendar day. Updates by itself at midnight, so a tab left open never shows
 * yesterday's plan.
 * @returns {number}
 */
export function useToday() {
  return useSyncExternalStore(subscribe, getSnapshot);
}
