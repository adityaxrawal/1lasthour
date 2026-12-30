import PropTypes from 'prop-types';
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { ErrorState, LoadingState } from '@/components/ui';
import { ROUTES } from '@/config/routes';

import { SECONDS_PER_CARD } from '../constants/flashcardConstants';
import { useFlashcards } from '../hooks/flashcardQueries';
import { useFlashcardSync } from '../hooks/useFlashcardSync';
import { useStartSet } from '../hooks/useStartSet';
import { useStudyDay } from '../hooks/useStudyDay';
import { useFlashcardStore } from '../store/flashcardStore';
import { selectModuleCards } from '../utils/cardSelection';
import { countCards } from '../utils/dayText';
import { toModuleRef } from '../utils/moduleRef';
import { getSetProgress } from '../utils/studySet';

import { ActionButton } from './ActionButton';
import { NotSavedNotice } from './NotSavedNotice';
import { OutcomeCards } from './OutcomeCards';
import { TileLegend } from './TileLegend';

/** Groups cards under their learning outcome. Cards of an outcome that is gone come last. */
function groupByOutcome(cards, learningOutcomes) {
  const knownIds = new Set(learningOutcomes.map((outcome) => outcome.id));
  return [
    ...learningOutcomes.map(({ id, title }) => ({
      id,
      title,
      cards: cards.filter((card) => card.losId === id),
    })),
    { id: 'other', title: 'More cards', cards: cards.filter((card) => !knownIds.has(card.losId)) },
  ].filter((group) => group.cards.length > 0);
}

function getStart({ studySet, moduleRef, cards, memories, day }) {
  const isInSet = studySet?.cards.some((card) => card.moduleRef === moduleRef);
  if (isInSet) {
    const { isComplete, doneCount, total } = getSetProgress(studySet);
    if (!isComplete) {
      return { label: 'Continue your set', detail: `${doneCount} of ${total} cards finished` };
    }
  }
  const selection = selectModuleCards(cards, memories, day);
  if (selection.isPractice) {
    return {
      cards: selection.cards,
      label: 'Practise all cards',
      detail: 'All fresh. Practising early won’t change your dates.',
    };
  }
  const { length } = selection.cards;
  const minutes = Math.max(1, Math.round((length * SECONDS_PER_CARD) / 60));
  return {
    cards: selection.cards,
    label: `Start ${countCards(length)}`,
    detail: `About ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`,
  };
}

/** The Flashcards view of a module page. */
export function ModuleFlashcards({ topicId, moduleId, learningOutcomes }) {
  useFlashcardSync();
  const moduleRef = toModuleRef(topicId, moduleId);
  const moduleRefs = useMemo(() => [moduleRef], [moduleRef]);
  const { cards, isLoading, hasError, retry } = useFlashcards(moduleRefs);
  const memories = useFlashcardStore((state) => state.memories);
  const studySet = useFlashcardStore((state) => state.studySet);
  const day = useStudyDay();
  const startSet = useStartSet();
  const [openCardId, setOpenCardId] = useState(null);

  if (isLoading) return <LoadingState />;
  if (hasError || cards.length === 0) {
    return (
      <div className="text-center">
        <ErrorState
          title="We couldn't load these cards"
          message="Your progress is safe in this browser. Check your connection and try again."
        />
        <ActionButton variant="outline" onClick={retry}>
          Try again
        </ActionButton>
      </div>
    );
  }

  const start = getStart({ studySet, moduleRef, cards, memories, day });

  return (
    <section aria-label="Flashcards">
      <NotSavedNotice />
      <div className="mb-9 mt-2 flex flex-wrap items-center gap-x-6 gap-y-4">
        {start.cards ? (
          <ActionButton onClick={() => startSet(start.cards)}>{start.label}</ActionButton>
        ) : (
          <ActionButton to={ROUTES.FLASHCARDS_STUDY}>{start.label}</ActionButton>
        )}
        <p className="text-ink-secondary">{start.detail}</p>
        <Link to={ROUTES.FLASHCARDS} className="font-semibold text-brand md:ml-auto">
          All flashcards ›
        </Link>
      </div>

      <h2 className="mb-3.5 text-2xl font-bold tracking-tight">
        What you remember, by learning outcome
      </h2>
      <TileLegend />
      <ul className="divide-y divide-border border-y border-border">
        {groupByOutcome(cards, learningOutcomes).map((group) => (
          <OutcomeCards
            key={group.id}
            title={group.title}
            cards={group.cards}
            memories={memories}
            day={day}
            openCardId={openCardId}
            onOpenCard={setOpenCardId}
            onPractise={(card) => startSet([card])}
          />
        ))}
      </ul>
    </section>
  );
}

ModuleFlashcards.propTypes = {
  topicId: PropTypes.string.isRequired,
  moduleId: PropTypes.string.isRequired,
  learningOutcomes: PropTypes.arrayOf(
    PropTypes.shape({ id: PropTypes.string.isRequired, title: PropTypes.string })
  ).isRequired,
};

export default ModuleFlashcards;
