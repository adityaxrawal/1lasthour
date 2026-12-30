import React from 'react';

import { ROUTES } from '@/config/routes';
import { SetComplete } from '@features/flashcards/components/SetComplete';
import { useTodayPlan } from '@features/flashcards/hooks/useTodayPlan';
import { useFlashcardStore } from '@features/flashcards/store/flashcardStore';
import { formatDueDay } from '@features/flashcards/utils/dayText';
import { getTileFreshness } from '@features/flashcards/utils/moduleSummary';

import { sessionShape } from './propTypes';

function countReturnDays(cards, memories, today) {
  const countsByDay = new Map();
  for (const card of cards) {
    const memory = memories[card.id];
    if (!memory) continue;
    const dueDay = Math.max(today, memory.dueDay);
    countsByDay.set(dueDay, (countsByDay.get(dueDay) ?? 0) + 1);
  }
  return [...countsByDay]
    .sort(([dayA], [dayB]) => dayA - dayB)
    .map(([dueDay, count]) => ({ label: formatDueDay(dueDay, today), count }));
}

export function CompletedSet({ session: { studySet, cardsById, progress } }) {
  const { todayCards, memories, day } = useTodayPlan();
  const startSet = useFlashcardStore((state) => state.startSet);
  const undoAnswer = useFlashcardStore((state) => state.undoAnswer);
  const cards = progress.cardIds.map((cardId) => cardsById.get(cardId));

  return (
    <div className="flex-1">
      <SetComplete
        total={progress.total}
        freshness={cards.map((card) => ({
          cardId: card.id,
          value: getTileFreshness(card, memories, day),
        }))}
        returnDays={countReturnDays(cards, memories, day.today)}
        missedCards={cards.filter((card) => progress.missesById[card.id])}
        moreCount={todayCards.length}
        finishPath={ROUTES.FLASHCARDS}
        onStartMore={() => startSet(todayCards)}
        onUndo={() => undoAnswer({ setId: studySet.id, turn: studySet.turn })}
      />
    </div>
  );
}

CompletedSet.propTypes = { session: sessionShape.isRequired };
