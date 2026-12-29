import PropTypes from 'prop-types';
import React, { memo } from 'react';

import { formatDueDay } from '../utils/dayText';
import { describeCards, getTileFreshness } from '../utils/moduleSummary';

import { ActionButton } from './ActionButton';
import { CardTile } from './CardTile';
import { cardShape } from './propTypes';

function describeCard({ freshness, memory, today }) {
  if (freshness === null) return 'Not seen yet';
  if (freshness === 0) return 'Ready to refresh now';
  return `Next: ${formatDueDay(memory.dueDay, today)}`;
}

/** One learning outcome's cards. Picking a card shows its question and when it returns. */
export const OutcomeCards = memo(function OutcomeCards({
  title,
  cards,
  memories,
  day,
  openCardId,
  onOpenCard,
  onPractise,
}) {
  const tiles = cards.map((card) => {
    const freshness = getTileFreshness(card, memories, day);
    const status = describeCard({ freshness, memory: memories[card.id], today: day.today });
    return { card, freshness, status };
  });
  const open = tiles.find(({ card }) => card.id === openCardId);

  return (
    <li className="grid items-center gap-x-7 gap-y-3.5 py-4.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div>
        <h3 className="text-lg font-semibold leading-snug text-ink">{title}</h3>
        <p className="mt-1 text-[15px] text-ink-secondary">{describeCards(cards, memories, day)}</p>
      </div>
      <div className="flex flex-wrap gap-2 md:justify-end">
        {tiles.map(({ card, freshness, status }) => {
          const isOpen = card.id === openCardId;
          return (
            <button
              key={card.id}
              type="button"
              aria-expanded={isOpen}
              aria-label={`${card.question} ${status}`}
              onClick={() => onOpenCard(isOpen ? null : card.id)}
              className={`cursor-pointer rounded-lg! ${isOpen ? 'ring-2 ring-brand ring-offset-3 ring-offset-bg' : ''}`}
            >
              <CardTile freshness={freshness} size="lg" />
            </button>
          );
        })}
      </div>
      {open && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl bg-brand-subtle px-5 py-4 md:col-span-2">
          <div className="flex-[1_1_260px]">
            <p className="font-semibold">{open.card.question}</p>
            <p className="text-ink-secondary">{open.status}</p>
          </div>
          <ActionButton variant="outline" onClick={() => onPractise(open.card)}>
            Practise this card
          </ActionButton>
        </div>
      )}
    </li>
  );
});

OutcomeCards.propTypes = {
  title: PropTypes.string.isRequired,
  cards: PropTypes.arrayOf(cardShape).isRequired,
  memories: PropTypes.objectOf(PropTypes.object).isRequired,
  day: PropTypes.shape({ today: PropTypes.number.isRequired, examDay: PropTypes.number })
    .isRequired,
  openCardId: PropTypes.string,
  onOpenCard: PropTypes.func.isRequired,
  onPractise: PropTypes.func.isRequired,
};

OutcomeCards.displayName = 'OutcomeCards';
