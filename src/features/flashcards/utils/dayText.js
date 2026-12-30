import { formatCalendarDay } from '@/utils/calendarDay';

/** "tomorrow", or "in 5 days". */
export function formatGap(days) {
  return days <= 1 ? 'tomorrow' : `in ${days} days`;
}

/** "Today", "Tomorrow", or "9 Jan". */
export function formatDueDay(day, today) {
  if (day <= today) return 'Today';
  return day === today + 1 ? 'Tomorrow' : formatCalendarDay(day);
}

export const countCards = (count) => `${count} ${count === 1 ? 'card' : 'cards'}`;
