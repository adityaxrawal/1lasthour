import { describe, expect, it, vi } from 'vitest';

import { createBatchLoader } from '../createBatchLoader';

const echo = () => vi.fn(async (keys) => new Map(keys.map((key) => [key, key.toUpperCase()])));

describe('createBatchLoader', () => {
  it('joins loads made together and gives each caller its own result', async () => {
    const fetchBatch = echo();
    const load = createBatchLoader(fetchBatch, 10);
    await expect(Promise.all([load('a'), load('b'), load('a')])).resolves.toEqual(['A', 'B', 'A']);
    expect(fetchBatch).toHaveBeenCalledExactlyOnceWith(['a', 'b']);
  });

  it('splits a large load', async () => {
    const fetchBatch = echo();
    const load = createBatchLoader(fetchBatch, 2);
    await Promise.all(['a', 'b', 'c'].map(load));
    expect(fetchBatch.mock.calls).toEqual([[['a', 'b']], [['c']]]);
  });

  it('fails only the batch that failed, and can load again', async () => {
    const fetchBatch = echo().mockRejectedValueOnce(new Error('offline'));
    const load = createBatchLoader(fetchBatch, 1);
    const [first, second] = await Promise.allSettled([load('a'), load('b')]);
    expect(first.status).toBe('rejected');
    expect(second.value).toBe('B');
    await expect(load('a')).resolves.toBe('A');
  });

  it('rejects a key that the response left out', async () => {
    const load = createBatchLoader(async () => new Map(), 5);
    await expect(load('a')).rejects.toThrow('No result for a');
  });
});
