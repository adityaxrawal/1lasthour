import { WifiOff } from 'lucide-react';
import PropTypes from 'prop-types';
import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';

import { LoadingState } from '@/components/ui';
import { ROUTES } from '@/config/routes';
import { ActionButton } from '@features/flashcards/components/ActionButton';
import { NotSavedNotice } from '@features/flashcards/components/NotSavedNotice';
import '@features/flashcards/flashcards.css';
import { useFlashcardSync } from '@features/flashcards/hooks/useFlashcardSync';
import { useStudySession } from '@features/flashcards/hooks/useStudySession';

import { ActiveSet } from './ActiveSet';
import { CompletedSet } from './CompletedSet';

CardsUnavailable.propTypes = { onRetry: PropTypes.func.isRequired };

function CardsUnavailable({ onRetry }) {
  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 items-center px-5 py-16">
      <div className="fc-card w-full rounded-[22px] p-7 text-center sm:p-9">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-highlight-tint text-highlight">
          <WifiOff aria-hidden="true" className="h-5 w-5" />
        </div>
        <h1 className="fc-display mb-2.5 text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
          We couldn&apos;t open these cards
        </h1>
        <p className="mb-7 text-[15.5px] leading-relaxed text-ink-secondary">
          Your progress is safe in this browser. Check your connection and try again, or start a new
          set.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <ActionButton onClick={onRetry}>Try again</ActionButton>
          <ActionButton variant="quiet" to={ROUTES.FLASHCARDS}>
            All flashcards
          </ActionButton>
        </div>
      </div>
    </main>
  );
}

/** Runs the saved study set, whichever tab or visit it was started in. */
export function StudySetPage() {
  useFlashcardSync();
  const session = useStudySession();
  const { studySet, progress, isLoading, hasError, retry } = session;
  const turn = studySet?.turn;

  // Every card starts at the top, even if the last one was scrolled.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [turn]);

  if (!studySet) return <Navigate to={ROUTES.FLASHCARDS} replace />;

  // A set is not finished while some of its cards could not be loaded.
  const isMissingCards = progress.total === 0 || (progress.isComplete && hasError);

  let content;
  if (isLoading) content = <LoadingState />;
  else if (isMissingCards) content = <CardsUnavailable onRetry={retry} />;
  else if (progress.isComplete) content = <CompletedSet session={session} />;
  else content = <ActiveSet session={session} />;

  return (
    <div className="fc-studio flex min-h-dvh flex-col font-sans text-ink">
      <NotSavedNotice />
      {content}
    </div>
  );
}
