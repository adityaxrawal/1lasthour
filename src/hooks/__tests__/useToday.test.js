import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { toCalendarDay } from '@/utils/calendarDay';

import { useToday } from '../useToday';

describe('useToday', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 31, 23, 0, 0));
  });

  afterEach(() => vi.useRealTimers());

  it('moves on at each midnight while the page stays open', () => {
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe(toCalendarDay(2026, 12, 31));

    act(() => vi.advanceTimersByTime(61 * 60 * 1000));
    expect(result.current).toBe(toCalendarDay(2027, 1, 1));

    act(() => vi.advanceTimersByTime(24 * 60 * 60 * 1000));
    expect(result.current).toBe(toCalendarDay(2027, 1, 2));
  });

  it('catches up when the tab comes back after the computer slept', () => {
    const { result } = renderHook(() => useToday());
    vi.setSystemTime(new Date(2027, 0, 5, 9, 0, 0));

    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(result.current).toBe(toCalendarDay(2027, 1, 5));
  });

  it('stops its timer when it is no longer used', () => {
    const { unmount } = renderHook(() => useToday());
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
