import { useEffect } from 'react';

/**
 * Keeps this tab in step with what other tabs save.
 *
 * @param {(name: string) => boolean} isRelevant - Must be a stable function
 * @param {() => void} onSync - Reads storage again. Must be a stable function
 */
export function useStorageSync(isRelevant, onSync) {
  useEffect(() => {
    const handleStorage = (event) => {
      // A null key means that the whole storage was cleared.
      if (event.key === null || isRelevant(event.key)) onSync();
    };

    // Another tab may have saved while this page was not mounted to hear about it.
    onSync();
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [isRelevant, onSync]);
}
