import { useEffect, useEffectEvent } from 'react';

/**
 * Runs `onKey` for single key presses anywhere on the page.
 *
 * Held keys and browser shortcuts are ignored. Space and Enter on a button or link are left to
 * the browser, which already presses it.
 *
 * @param {(key: string) => boolean} onKey - Returns true when it used the key
 */
export function useKeyboardShortcuts(onKey) {
  const handleKeyDown = useEffectEvent((event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const isPress = event.key === ' ' || event.key === 'Enter';
    if (isPress && event.target.closest?.('a, button')) return;
    if (onKey(event.key.toLowerCase())) event.preventDefault();
  });

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
