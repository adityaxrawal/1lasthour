import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useStorageSync } from '../useStorageSync';

const isRelevant = (name) => name.startsWith('mine');
const change = (key) => window.dispatchEvent(new StorageEvent('storage', { key }));

describe('useStorageSync', () => {
  it('reads again on mount, on relevant changes and when storage is cleared', () => {
    const onSync = vi.fn();
    const { unmount } = renderHook(() => useStorageSync(isRelevant, onSync));
    expect(onSync).toHaveBeenCalledTimes(1);
    change('mine:1');
    change(null);
    expect(onSync).toHaveBeenCalledTimes(3);
    change('other');
    expect(onSync).toHaveBeenCalledTimes(3);
    unmount();
    change('mine:1');
    expect(onSync).toHaveBeenCalledTimes(3);
  });
});
