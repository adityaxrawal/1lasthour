import { beforeEach, describe, expect, it } from 'vitest';

import { createSafeStorage } from '../safeStorage';

describe('createSafeStorage', () => {
  beforeEach(() => localStorage.clear());

  it('reads, writes and removes through the real storage', () => {
    const storage = createSafeStorage();
    storage.setItem('key', 'value');
    expect(localStorage.getItem('key')).toBe('value');
    expect(storage.getItem('key')).toBe('value');

    storage.removeItem('key');
    expect(storage.getItem('key')).toBeNull();
  });

  it('keeps working in memory when storage is blocked', () => {
    const storage = createSafeStorage(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    expect(storage.getItem('key')).toBeNull();
    expect(storage.isPersistent()).toBe(true);

    storage.setItem('key', 'value');
    expect(storage.getItem('key')).toBe('value');
    expect(storage.isPersistent()).toBe(false);

    storage.removeItem('key');
    expect(storage.getItem('key')).toBeNull();
  });

  it('prefers a newer unsaved value over a stale stored one, until saving works again', () => {
    let isFull = true;
    const stored = { key: 'old' };
    const storage = createSafeStorage(() => ({
      getItem: (name) => stored[name] ?? null,
      setItem: (name, value) => {
        if (isFull) throw new DOMException('Full', 'QuotaExceededError');
        stored[name] = value;
      },
    }));

    storage.setItem('key', 'new');
    expect(storage.getItem('key')).toBe('new');

    isFull = false;
    storage.setItem('key', 'newer');
    expect(stored.key).toBe('newer');
    expect(storage.isPersistent()).toBe(true);
  });
});
