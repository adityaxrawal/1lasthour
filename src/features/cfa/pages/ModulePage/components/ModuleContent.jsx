import PropTypes from 'prop-types';
import React, { lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { LoadingState } from '@/components/ui';
import {
  cfaModuleFlashcardsPath,
  cfaModulePath,
  MODULE_PARAMS,
  MODULE_VIEW_FLASHCARDS,
} from '@/config/routes';
import { toModuleRef, useFlashcardModules } from '@/features/flashcards';

import { MainContent } from './MainContent';

const ModuleFlashcards = lazy(() => import('@/features/flashcards/components/ModuleFlashcards'));

function ViewLink({ to, isCurrent, children }) {
  return (
    <Link
      to={to}
      replace
      preventScrollReset
      aria-current={isCurrent ? 'page' : undefined}
      className={`inline-flex min-h-12 items-center border-b-[3px] px-3.5 ${
        isCurrent
          ? 'border-brand font-bold text-brand'
          : 'border-transparent font-semibold text-ink-secondary hover:text-ink'
      }`}
    >
      {children}
    </Link>
  );
}

ViewLink.propTypes = {
  to: PropTypes.string.isRequired,
  isCurrent: PropTypes.bool.isRequired,
  children: PropTypes.node.isRequired,
};

/**
 * A module's notes, and its flashcards when it has any. The view is in the address, so it can be
 * linked to and survives a reload. If the list of flashcards fails to load, the notes still open.
 */
export function ModuleContent({ topicId, moduleId, moduleData, hasLOSData }) {
  const [searchParams] = useSearchParams();
  const { data: flashcardModules = [] } = useFlashcardModules();
  const moduleRef = toModuleRef(topicId, moduleId);
  const hasFlashcards = flashcardModules.some((module) => module.moduleRef === moduleRef);
  const isFlashcardView =
    hasFlashcards && searchParams.get(MODULE_PARAMS.VIEW) === MODULE_VIEW_FLASHCARDS;

  return (
    <>
      {hasFlashcards && (
        <nav aria-label="Module view" className="mb-7 flex gap-2 border-b border-border">
          <ViewLink to={cfaModulePath(topicId, moduleId)} isCurrent={!isFlashcardView}>
            Notes
          </ViewLink>
          <ViewLink to={cfaModuleFlashcardsPath(topicId, moduleId)} isCurrent={isFlashcardView}>
            Flashcards
          </ViewLink>
        </nav>
      )}
      {isFlashcardView ? (
        <Suspense fallback={<LoadingState />}>
          <ModuleFlashcards
            key={moduleRef}
            topicId={topicId}
            moduleId={moduleId}
            learningOutcomes={moduleData.learningOutcomes ?? []}
          />
        </Suspense>
      ) : (
        <MainContent hasLOSData={hasLOSData} moduleId={moduleId} moduleData={moduleData} />
      )}
    </>
  );
}

ModuleContent.propTypes = {
  topicId: PropTypes.string.isRequired,
  moduleId: PropTypes.string.isRequired,
  moduleData: PropTypes.object.isRequired,
  hasLOSData: PropTypes.bool.isRequired,
};
