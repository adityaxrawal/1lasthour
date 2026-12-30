/**
 * Web Storage that never throws.
 *
 * localStorage throws when the browser blocks it (strict privacy settings) or when it is full.
 * If a write fails, the value is kept in memory so the page still works for this visit, and
 * reads return that newer value instead of the stale stored one.
 *
 * @param {() => Storage} [getStorage] - Called on every use, because reading
 *   `window.localStorage` can itself throw.
 */
export function createSafeStorage(getStorage = () => window.localStorage) {
  const unsaved = new Map();

  return {
    getItem(name) {
      if (unsaved.has(name)) return unsaved.get(name);
      try {
        return getStorage().getItem(name);
      } catch {
        return null;
      }
    },

    setItem(name, value) {
      try {
        getStorage().setItem(name, value);
        unsaved.delete(name);
      } catch {
        unsaved.set(name, value);
      }
    },

    removeItem(name) {
      unsaved.delete(name);
      try {
        getStorage().removeItem(name);
      } catch {
        // Nothing was stored, so there is nothing to remove.
      }
    },

    /** Names of every stored item that starts with `prefix`. */
    getNames(prefix) {
      const names = new Set(unsaved.keys());
      try {
        Object.keys(getStorage()).forEach((name) => names.add(name));
      } catch {
        // Storage is blocked, so only unsaved items exist.
      }
      return [...names].filter((name) => name.startsWith(prefix));
    },

    /** False while the latest value of any key exists only in memory. */
    isPersistent: () => unsaved.size === 0,
  };
}
