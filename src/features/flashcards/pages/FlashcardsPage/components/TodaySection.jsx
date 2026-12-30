import PropTypes from 'prop-types';
import React, { useState } from 'react';

import { LoadingState } from '@/components/ui';
import { ROUTES } from '@/config/routes';
import { ActionButton } from '@features/flashcards/components/ActionButton';
import { TimePicker } from '@features/flashcards/components/TimePicker';
import { cardShape } from '@features/flashcards/components/propTypes';
import { countCards, formatDueDay } from '@features/flashcards/utils/dayText';

import { HeroLayout } from './HeroLayout';

const QUICK_SET_SIZE = 4;
const MEDIUM_SET_SIZE = 9;
const PRACTICE_SET_SIZE = 10;
const AWAY_DAYS = 7;

function getTimeOptions(count) {
  return [
    { label: '2 min', count: QUICK_SET_SIZE },
    { label: '4 min', count: MEDIUM_SET_SIZE },
  ]
    .filter((option) => option.count < count)
    .concat({ label: 'All of it', count });
}

function getDaysAway(memories, today) {
  const lastDay = Math.max(...Object.values(memories).map((memory) => memory.lastDay));
  return Number.isFinite(lastDay) ? today - lastDay : 0;
}

function getDueLine(daysAway) {
  return daysAway >= AWAY_DAYS
    ? `You have been away for ${daysAway} days. That’s fine. Start with the ones you are closest to losing.`
    : 'Seeing a card again just as it starts to slip is what makes it stay. A few minutes is enough.';
}

function DueToday({ plan: { todayCards, memories, day }, moduleTitles, onStart }) {
  const [chosenCount, setChosenCount] = useState(MEDIUM_SET_SIZE);
  const total = todayCards.length;
  const count = Math.min(chosenCount, total);
  const isAllNew = todayCards.every((card) => !memories[card.id]);

  return (
    <HeroLayout
      title={
        isAllNew ? (
          <>
            <span className="text-brand">{total} new</span> {total === 1 ? 'card' : 'cards'} for
            today
          </>
        ) : (
          <>
            <span className="text-brand">{countCards(total)}</span> to refresh today
          </>
        )
      }
      text={getDueLine(getDaysAway(memories, day.today))}
      teaser={{ label: 'First card', card: todayCards[0], moduleTitles }}
    >
      {total > QUICK_SET_SIZE && (
        <TimePicker options={getTimeOptions(total)} value={count} onChange={setChosenCount} />
      )}
      <ActionButton onClick={() => onStart(todayCards.slice(0, count))}>
        Start {countCards(count)}
      </ActionButton>
    </HeroLayout>
  );
}

const planShape = PropTypes.shape({
  todayCards: PropTypes.arrayOf(cardShape).isRequired,
  cards: PropTypes.arrayOf(cardShape).isRequired,
  memories: PropTypes.objectOf(PropTypes.object).isRequired,
  day: PropTypes.shape({ today: PropTypes.number.isRequired }).isRequired,
  nextStudyDay: PropTypes.number,
});

DueToday.propTypes = {
  plan: planShape.isRequired,
  moduleTitles: PropTypes.instanceOf(Map).isRequired,
  onStart: PropTypes.func.isRequired,
};

/** The top of the page. It always offers one clear next step. */
export function TodaySection({
  plan,
  session,
  moduleTitles,
  isLoading,
  hasError,
  onRetry,
  onStart,
  onDropSet,
}) {
  if (isLoading) return <LoadingState />;

  if (hasError) {
    return (
      <HeroLayout
        title="We couldn't load your cards"
        text="Your progress is safe in this browser. Check your connection and try again."
      >
        <ActionButton onClick={onRetry}>Try again</ActionButton>
      </HeroLayout>
    );
  }

  const { progress, cardsById } = session;
  if (progress && !progress.isComplete) {
    return (
      <HeroLayout
        title={
          <>
            Pick up where <span className="text-brand">you stopped</span>
          </>
        }
        text={`You finished ${progress.doneCount} of ${countCards(progress.total)}. Every answer so far is saved.`}
        teaser={{ label: 'Next card', card: cardsById.get(progress.currentId), moduleTitles }}
      >
        <div className="flex flex-wrap gap-3">
          <ActionButton to={ROUTES.FLASHCARDS_STUDY}>Continue</ActionButton>
          <ActionButton variant="quiet" onClick={onDropSet}>
            Start a new set
          </ActionButton>
        </div>
      </HeroLayout>
    );
  }

  if (plan.todayCards.length > 0) {
    return <DueToday plan={plan} moduleTitles={moduleTitles} onStart={onStart} />;
  }

  if (moduleTitles.size === 0) {
    return (
      <HeroLayout
        title="Flashcards are on their way"
        text="We are writing the first cards now. Until then, the notes for every module are ready."
      >
        <ActionButton variant="brand" to={ROUTES.CFA_LEVEL_1}>
          Read the notes
        </ActionButton>
      </HeroLayout>
    );
  }

  if (plan.nextStudyDay === null) {
    return (
      <HeroLayout
        title={
          <>
            Remember what <span className="text-brand">you read</span>
          </>
        }
        text="Pick a module you have read and answer its cards. We’ll bring each one back just before you would forget it, so a few minutes a day is enough."
      >
        <ActionButton to="#modules">Choose a module</ActionButton>
      </HeroLayout>
    );
  }

  return (
    <HeroLayout
      title={
        <>
          Nothing to refresh <span className="text-brand">today</span>
        </>
      }
      text={`Your cards are still fresh. The next ones are ready ${formatNextDay(plan)}. This is a good time to read a new module.`}
    >
      <div className="flex flex-wrap gap-3">
        <ActionButton variant="brand" to="#modules">
          Choose a module
        </ActionButton>
        <ActionButton
          variant="quiet"
          onClick={() => onStart(plan.cards.slice(0, PRACTICE_SET_SIZE))}
        >
          Practise anyway
        </ActionButton>
      </div>
    </HeroLayout>
  );
}

function formatNextDay({ nextStudyDay, day: { today } }) {
  return nextStudyDay === today + 1 ? 'tomorrow' : `on ${formatDueDay(nextStudyDay, today)}`;
}

TodaySection.propTypes = {
  plan: planShape.isRequired,
  session: PropTypes.shape({
    progress: PropTypes.object,
    cardsById: PropTypes.instanceOf(Map).isRequired,
  }).isRequired,
  moduleTitles: PropTypes.instanceOf(Map).isRequired,
  isLoading: PropTypes.bool.isRequired,
  hasError: PropTypes.bool.isRequired,
  onRetry: PropTypes.func.isRequired,
  onStart: PropTypes.func.isRequired,
  onDropSet: PropTypes.func.isRequired,
};
