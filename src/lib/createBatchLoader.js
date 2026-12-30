/**
 * Joins loads that are asked for at the same moment into as few requests as possible.
 *
 * Callers stay independent: each one asks for a single key and gets its own promise. Only the
 * network sees the batches. If a batch fails, only the keys in it fail.
 *
 * @template T
 * @param {(keys: string[]) => Promise<Map<string, T>>} fetchBatch
 * @param {number} maxBatchSize
 * @returns {(key: string) => Promise<T>}
 */
export function createBatchLoader(fetchBatch, maxBatchSize) {
  let waiting = new Map();

  const sendBatch = async (batch) => {
    try {
      const results = await fetchBatch(batch.map(([key]) => key));
      for (const [key, { resolve, reject }] of batch) {
        if (results.has(key)) resolve(results.get(key));
        else reject(new Error(`No result for ${key}`));
      }
    } catch (error) {
      for (const [, { reject }] of batch) reject(error);
    }
  };

  const sendAll = () => {
    const entries = [...waiting];
    waiting = new Map();
    for (let i = 0; i < entries.length; i += maxBatchSize) {
      sendBatch(entries.slice(i, i + maxBatchSize));
    }
  };

  return (key) => {
    const existing = waiting.get(key);
    if (existing) return existing.promise;

    if (waiting.size === 0) setTimeout(sendAll, 0);

    const entry = {};
    entry.promise = new Promise((resolve, reject) => {
      entry.resolve = resolve;
      entry.reject = reject;
    });
    waiting.set(key, entry);
    return entry.promise;
  };
}
