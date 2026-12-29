import { describe, expect, it } from 'vitest';

import { formatCalendarDay, getToday, toCalendarDay } from '../calendarDay';

describe('calendarDay', () => {
  it('counts whole days across a daylight-saving change', () => {
    expect(toCalendarDay(2027, 4, 1) - toCalendarDay(2027, 3, 1)).toBe(31);
  });

  it('uses the local date, even just before midnight', () => {
    expect(getToday(new Date(2026, 11, 31, 23, 59, 59))).toBe(toCalendarDay(2026, 12, 31));
    expect(getToday(new Date(2027, 0, 1, 0, 0, 0))).toBe(toCalendarDay(2027, 1, 1));
  });

  it('formats a day without letting it wrap', () => {
    expect(formatCalendarDay(toCalendarDay(2027, 1, 9))).toBe('9\u00a0Jan');
  });
});
