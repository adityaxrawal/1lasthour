import PropTypes from 'prop-types';
import React, { memo } from 'react';

import { cn } from '@/utils/cn';

const SIZES = {
  sm: 'h-[26px] w-[18px] rounded-[5px] border-[1.5px]',
  md: 'h-[52px] w-[36px] rounded-[8px] border-[1.5px]',
  lg: 'h-[60px] w-[42px] rounded-[9px] border-2',
};

/** Even a card that is due shows a little colour, so it never looks like an unseen one. */
const MIN_FILL = 0.14;

function getBorder(freshness) {
  if (freshness === null) return 'border-dashed border-ink-tertiary/70 bg-transparent';
  return freshness === 0
    ? 'border-highlight/80 bg-highlight-tint/60'
    : 'border-brand/70 bg-brand-subtle/40';
}

function getFillColor(freshness) {
  if (freshness === 0) return 'bg-highlight';
  return 'bg-gradient-to-t from-brand to-brand-bright';
}

/**
 * A small picture of one card. It starts full and drains until the card is due again.
 * Decorative: say the same thing in text beside it.
 */
export const CardTile = memo(function CardTile({ freshness, size = 'sm' }) {
  const fill = freshness === null ? 0 : Math.max(freshness, MIN_FILL);
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-end overflow-hidden transition-transform',
        SIZES[size],
        getBorder(freshness)
      )}
    >
      {freshness !== null && (
        <span
          className={cn('block w-full transition-[height] duration-300', getFillColor(freshness))}
          style={{ height: `${fill * 100}%` }}
        />
      )}
    </span>
  );
});

CardTile.propTypes = {
  /** From 1 (just studied) to 0 (due). Null when never studied. */
  freshness: PropTypes.number,
  size: PropTypes.oneOf(Object.keys(SIZES)),
};

CardTile.displayName = 'CardTile';
