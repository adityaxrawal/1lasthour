import React, { memo } from 'react';

import { CardTile } from './CardTile';

const ITEMS = [
  { label: 'Not seen', freshness: null },
  { label: 'Ready to refresh', freshness: 0 },
  { label: 'Draining', freshness: 0.5 },
  { label: 'Fresh', freshness: 1 },
];

/** Explains what the small card pictures mean. */
export const TileLegend = memo(function TileLegend() {
  return (
    <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
      {ITEMS.map(({ label, freshness }) => (
        <li key={label} className="inline-flex items-center gap-2 text-ink-secondary">
          <CardTile freshness={freshness} />
          {label}
        </li>
      ))}
    </ul>
  );
});

TileLegend.displayName = 'TileLegend';
