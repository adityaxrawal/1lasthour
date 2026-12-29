import { formatCalendarDay } from '@/utils/calendarDay';

import { PLAN_STATUS } from './studyPlan';

const STATUS_MESSAGES = {
  [PLAN_STATUS.ON_TRACK]: {
    label: 'On track',
    tone: 'success',
    describe: ({ availableHours, requiredHours, neededHours }) =>
      `You have about ${availableHours} hours and need ${requiredHours}. Around ${neededHours} a week is enough.`,
  },
  [PLAN_STATUS.ALMOST]: {
    label: 'Almost there',
    tone: 'warning',
    describe: ({ availableHours, requiredHours, neededHours }) =>
      `You have about ${availableHours} hours and need ${requiredHours}. ${neededHours} hours a week would close the gap.`,
  },
  [PLAN_STATUS.TIGHT]: {
    label: 'Tight',
    tone: 'error',
    describe: ({ availableHours, requiredHours, neededHours }) =>
      `You have about ${availableHours} hours and need ${requiredHours}. That takes ${neededHours} hours a week, so add time or cover the heaviest topics first.`,
  },
  [PLAN_STATUS.VERY_TIGHT]: {
    label: 'Very tight',
    tone: 'error',
    describe: ({ availableHours, requiredHours }) =>
      `You have about ${availableHours} hours and need ${requiredHours}. If you can, choose a later exam. If not, put the heaviest topics and Ethics first.`,
  },
  [PLAN_STATUS.FINAL_WEEK]: {
    label: 'Final week',
    tone: 'warning',
    describe: () =>
      'Leave new topics alone now. Reread Ethics, write formulas from memory and go back through your mistakes.',
  },
};

/** @returns {{ label: string, tone: 'success'|'warning'|'error', description: string }} */
export function getStatusMessage(status) {
  const { label, tone, describe } = STATUS_MESSAGES[status.level];
  return { label, tone, description: describe(status) };
}

/** Counts in weeks until the last fortnight, then in days. */
export function getCountdown(daysLeft) {
  if (daysLeft >= 14) return { value: Math.floor(daysLeft / 7), unit: 'weeks to go' };
  return { value: daysLeft, unit: daysLeft === 1 ? 'day to go' : 'days to go' };
}

/** @param {{ start: number, end: number } | undefined} range */
export function formatDayRange(range) {
  if (!range) return 'No days left for this';
  if (range.start === range.end) return formatCalendarDay(range.start);
  return `${formatCalendarDay(range.start)} to ${formatCalendarDay(range.end)}`;
}

export function formatDuration(minutes) {
  if (minutes === 0) return 'Off';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours}h`, rest && `${rest}m`].filter(Boolean).join(' ');
}
