import PropTypes from 'prop-types';
import React, { memo, useMemo } from 'react';

import { cfaModuleFlashcardsPath } from '@/config/routes';
import { ActionButton } from '@features/flashcards/components/ActionButton';
import { CardTile } from '@features/flashcards/components/CardTile';
import { cardShape, moduleShape } from '@features/flashcards/components/propTypes';
import { countCards } from '@features/flashcards/utils/dayText';
import { describeCards, getTileFreshness } from '@features/flashcards/utils/moduleSummary';

function ModuleRow({ module, summary, action, children = null }) {
  return (
    <li className="grid items-center gap-x-7 gap-y-3.5 px-4 py-5 transition-colors hover:bg-brand-subtle/25 sm:px-5 md:grid-cols-[minmax(0,1fr)_auto_136px]">
      <div>
        <h3 className="fc-display text-[17.5px] font-semibold leading-snug text-ink">
          {module.moduleTitle}
        </h3>
        <p className="mt-1 text-[14px] text-ink-secondary">{summary}</p>
      </div>
      <div className="flex max-w-[276px] flex-wrap gap-[5px]">{children}</div>
      <ActionButton variant="outline" to={cfaModuleFlashcardsPath(module.topicId, module.moduleId)}>
        {action} <span className="sr-only">{module.moduleTitle}</span>
      </ActionButton>
    </li>
  );
}

ModuleRow.propTypes = {
  module: moduleShape.isRequired,
  summary: PropTypes.string.isRequired,
  action: PropTypes.string.isRequired,
  children: PropTypes.node,
};

function groupByTopic(modules) {
  const topics = new Map();
  for (const module of modules) {
    const topic = topics.get(module.topicId) ?? { title: module.topicTitle, modules: [] };
    topic.modules.push(module);
    topics.set(module.topicId, topic);
  }
  return [...topics.entries()];
}

function StartedModules({ modules, plan: { cards, memories, day } }) {
  return (
    <>
      <h2 className="fc-display mb-2 text-[28px] font-bold tracking-tight text-ink">
        Your modules
      </h2>
      <p className="mb-6 max-w-[54ch] text-[15.5px] text-ink-secondary">
        Each small card is one flashcard. It starts full and drains until it is time to see it
        again.
      </p>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-bg shadow-sm">
        {modules.map((module) => {
          const moduleCards = cards.filter((card) => card.moduleRef === module.moduleRef);
          return (
            <ModuleRow
              key={module.moduleRef}
              module={module}
              summary={describeCards(moduleCards, memories, day) || countCards(module.cardCount)}
              action="Open"
            >
              {moduleCards.map((card) => (
                <CardTile key={card.id} freshness={getTileFreshness(card, memories, day)} />
              ))}
            </ModuleRow>
          );
        })}
      </ul>
    </>
  );
}

const planShape = PropTypes.shape({
  cards: PropTypes.arrayOf(cardShape).isRequired,
  memories: PropTypes.objectOf(PropTypes.object).isRequired,
  day: PropTypes.object.isRequired,
  startedModuleRefs: PropTypes.arrayOf(PropTypes.string).isRequired,
});

StartedModules.propTypes = {
  modules: PropTypes.arrayOf(moduleShape).isRequired,
  plan: planShape.isRequired,
};

function NewModules({ modules }) {
  return (
    <>
      <h2 className="fc-display mb-2 text-[28px] font-bold tracking-tight text-ink">
        Add a module
      </h2>
      <p className="mb-6 max-w-[54ch] text-[15.5px] text-ink-secondary">
        Read a module&apos;s notes first. Once you answer one of its cards, it joins your daily set.
      </p>
      <div className="space-y-3">
        {groupByTopic(modules).map(([topicId, topic], index) => (
          <details
            key={topicId}
            open={index === 0}
            className="overflow-hidden rounded-2xl border border-border bg-bg shadow-sm"
          >
            <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 px-5 text-[16.5px] font-semibold text-brand transition-colors hover:bg-brand-subtle/30">
              <span>{topic.title}</span>
              <span className="rounded-full bg-surface-2 px-2.5 py-0.5 font-mono text-[12px] font-medium text-ink-secondary">
                {topic.modules.length} {topic.modules.length === 1 ? 'module' : 'modules'}
              </span>
            </summary>
            <ul className="divide-y divide-border border-t border-border">
              {topic.modules.map((module) => (
                <ModuleRow
                  key={module.moduleRef}
                  module={module}
                  summary={`${countCards(module.cardCount)}, not started`}
                  action="Open"
                />
              ))}
            </ul>
          </details>
        ))}
      </div>
    </>
  );
}

NewModules.propTypes = { modules: PropTypes.arrayOf(moduleShape).isRequired };

/** Started modules with their cards, then the rest by topic. */
export const ModulesSection = memo(function ModulesSection({ modules, plan, hasError, onRetry }) {
  const { started, notStarted } = useMemo(() => {
    const startedRefs = new Set(plan.startedModuleRefs);
    return {
      started: modules.filter((module) => startedRefs.has(module.moduleRef)),
      notStarted: modules.filter((module) => !startedRefs.has(module.moduleRef)),
    };
  }, [modules, plan.startedModuleRefs]);

  return (
    <section id="modules" className="scroll-mt-16 border-t border-border bg-surface py-14">
      <div className="mx-auto max-w-[1168px] space-y-14 px-5 md:px-6">
        {hasError && (
          <p role="alert" className="rounded-xl bg-amber-tint px-5 py-3">
            Some cards didn&apos;t load, so they are missing below.{' '}
            <button type="button" onClick={onRetry} className="cursor-pointer text-brand underline">
              Try again
            </button>
          </p>
        )}
        {started.length > 0 && (
          <div>
            <StartedModules modules={started} plan={plan} />
          </div>
        )}
        {notStarted.length > 0 && (
          <div>
            <NewModules modules={notStarted} />
          </div>
        )}
      </div>
    </section>
  );
});

ModulesSection.propTypes = {
  modules: PropTypes.arrayOf(moduleShape).isRequired,
  plan: planShape.isRequired,
  hasError: PropTypes.bool.isRequired,
  onRetry: PropTypes.func.isRequired,
};

ModulesSection.displayName = 'ModulesSection';
