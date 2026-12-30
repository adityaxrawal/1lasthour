import { groupCards } from './cardSelection';
import { getFreshness } from './schedule';

/** "2 to refresh, 3 new, 4 fresh", leaving out anything that is zero. */
export function describeCards(cards, memories, day) {
  const { due, unseen, fresh } = groupCards(cards, memories, day);
  return [
    due.length > 0 && `${due.length} to refresh`,
    unseen.length > 0 && `${unseen.length} new`,
    fresh.length > 0 && `${fresh.length} fresh`,
  ]
    .filter(Boolean)
    .join(', ');
}

/** How full to draw a card's tile. Null when it has never been studied. */
export function getTileFreshness(card, memories, day) {
  const memory = memories[card.id];
  return memory ? getFreshness(memory, { version: card.version, ...day }) : null;
}
