import PropTypes from 'prop-types';
import React, { memo } from 'react';

import { ProgressBar } from '@/components/ui';

import { topicShape } from '../propTypes';

import { SectionHeading } from './SectionHeading';
import { TopicRow } from './TopicRow';

export const TopicOrderSection = memo(function TopicOrderSection({
  topics,
  nextTopicId,
  doneCount,
  isSaved,
  onTopicDoneChange,
}) {
  return (
    <section className="mx-auto max-w-[1200px] px-6 py-16 md:py-20">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <SectionHeading title="What to study, in this order">
          Each topic prepares you for the next, and heavier topics get more hours. Tick one off and
          your dates update.
        </SectionHeading>
        <div className="w-full sm:w-64">
          <p className="mb-2 text-base font-semibold">
            {doneCount} of {topics.length} topics done
          </p>
          <ProgressBar value={doneCount} max={topics.length} label="Topics done" />
        </div>
      </div>

      {!isSaved && (
        <p role="alert" className="mb-4 rounded-lg bg-warning-tint px-4 py-3 text-base text-ink">
          Your browser isn&apos;t letting this site save, so your ticks will be lost when you leave
          this page.
        </p>
      )}

      <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border">
        {topics.map((topic) => (
          <TopicRow
            key={topic.id}
            topic={topic}
            isNext={topic.id === nextTopicId}
            onDoneChange={onTopicDoneChange}
          />
        ))}
      </ol>

      <p className="mt-3.5 text-sm text-ink-secondary">
        Weights are CFA Institute&apos;s for exams from February 2027. Hours share out a 300-hour
        plan: 210 for learning, 90 for practice and mocks.
      </p>
    </section>
  );
});

TopicOrderSection.propTypes = {
  topics: PropTypes.arrayOf(topicShape).isRequired,
  nextTopicId: PropTypes.string,
  doneCount: PropTypes.number.isRequired,
  isSaved: PropTypes.bool.isRequired,
  onTopicDoneChange: PropTypes.func.isRequired,
};

TopicOrderSection.displayName = 'TopicOrderSection';
