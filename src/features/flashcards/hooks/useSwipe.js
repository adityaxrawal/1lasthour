import { useRef, useState } from 'react';

const START_DISTANCE = 10;
const SWIPE_DISTANCE = 90;
const MAX_DISTANCE = 160;

const clamp = (value) => Math.max(-MAX_DISTANCE, Math.min(MAX_DISTANCE, value));

/**
 * Sideways swipes by touch or pen. Vertical moves are left to the page, so it still scrolls.
 *
 * @param {Object} options
 * @param {boolean} options.isEnabled
 * @param {() => void} [options.onSwipeLeft]
 * @param {() => void} [options.onSwipeRight]
 * @returns {{ offset: number, handlers: Object }} `offset` is how far the finger has moved
 */
export function useSwipe({ isEnabled, onSwipeLeft, onSwipeRight }) {
  const start = useRef(null);
  const [offset, setOffset] = useState(0);

  const reset = () => {
    start.current = null;
    setOffset(0);
  };

  const handlers = {
    onPointerDown(event) {
      if (!isEnabled || event.pointerType === 'mouse' || !event.isPrimary) return;
      start.current = { x: event.clientX, y: event.clientY, isSwiping: false };
    },

    onPointerMove(event) {
      if (!start.current || !event.isPrimary) return;
      const moveX = event.clientX - start.current.x;
      const moveY = event.clientY - start.current.y;
      if (!start.current.isSwiping) {
        if (Math.abs(moveX) <= START_DISTANCE || Math.abs(moveX) <= Math.abs(moveY)) return;
        start.current.isSwiping = true;
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }
      setOffset(clamp(moveX));
    },

    onPointerUp(event) {
      if (!start.current || !event.isPrimary) return;
      const distance = start.current.isSwiping ? event.clientX - start.current.x : 0;
      reset();
      if (distance <= -SWIPE_DISTANCE) onSwipeLeft?.();
      if (distance >= SWIPE_DISTANCE) onSwipeRight?.();
    },

    onPointerCancel: reset,
  };

  return { offset, handlers };
}
