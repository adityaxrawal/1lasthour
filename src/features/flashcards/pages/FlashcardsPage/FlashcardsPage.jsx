import React, { useCallback, useMemo } from 'react';

import { GlobalHeader } from '@/components/layout/GlobalHeader';
import { Footer } from '@/features/landing/components';
import { LANDING_NAV_LINKS } from '@/features/landing/constants/landingConstants';
import { NotSavedNotice } from '@features/flashcards/components/NotSavedNotice';
import '@features/flashcards/flashcards.css';
import { useFlashcardModules } from '@features/flashcards/hooks/flashcardQueries';
import { useFlashcardSync } from '@features/flashcards/hooks/useFlashcardSync';
import { useStartSet } from '@features/flashcards/hooks/useStartSet';
import { useStudySession } from '@features/flashcards/hooks/useStudySession';
import { useTodayPlan } from '@features/flashcards/hooks/useTodayPlan';
import { useFlashcardStore } from '@features/flashcards/store/flashcardStore';

import { LastHourSection } from './components/LastHourSection';
import { ModulesSection } from './components/ModulesSection';
import { TodaySection } from './components/TodaySection';

const NO_MODULES = [];

/** Flashcards home: what to refresh today, every module, and the last-hour set. */
export function FlashcardsPage() {
  useFlashcardSync();
  const { data: modules = NO_MODULES, ...modulesQuery } = useFlashcardModules();
  const plan = useTodayPlan();
  const session = useStudySession();
  const startSet = useStartSet();
  const leaveSet = useFlashcardStore((state) => state.leaveSet);

  const moduleTitles = useMemo(
    () => new Map(modules.map((module) => [module.moduleRef, module.moduleTitle])),
    [modules]
  );
  const hasLoadedNothing =
    (modulesQuery.isError && modules.length === 0) || (plan.hasError && plan.cards.length === 0);

  const retry = () => {
    if (modulesQuery.isError) modulesQuery.refetch();
    plan.retry();
    session.retry();
  };
  const scrollTo = useCallback((id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen bg-bg font-sans text-ink">
      <GlobalHeader navLinks={LANDING_NAV_LINKS} onScrollTo={scrollTo} />
      <main className="pt-16">
        <NotSavedNotice />
        <TodaySection
          plan={plan}
          session={session}
          moduleTitles={moduleTitles}
          isLoading={modulesQuery.isLoading || plan.isLoading || session.isLoading}
          hasError={hasLoadedNothing}
          onRetry={retry}
          onStart={startSet}
          onDropSet={leaveSet}
        />
        {modules.length > 0 && (
          <ModulesSection modules={modules} plan={plan} hasError={plan.hasError} onRetry={retry} />
        )}
        {plan.lastHourCards.length > 0 && (
          <LastHourSection
            examDay={plan.day.examDay}
            today={plan.day.today}
            onStart={() => startSet(plan.lastHourCards)}
          />
        )}
      </main>
      <Footer />
    </div>
  );
}
