import React, { memo } from 'react';

import { cn } from '@/utils/cn';

import { PHASE_CONTENT } from '../../../constants/studyGuideContent';
import { formatDayRange } from '../../../utils/planMessages';
import { phasesShape } from '../propTypes';

import { SectionHeading } from './SectionHeading';

export const PhasesSection = memo(function PhasesSection({ phases }) {
  return (
    <section className="bg-surface-2 py-16">
      <div className="mx-auto max-w-[1200px] px-6">
        <SectionHeading title="Your weeks, in three phases" />

        <div aria-hidden="true" className="my-7 flex h-3.5 gap-1.5">
          {PHASE_CONTENT.map(({ id, colorClass }) => {
            const range = phases[id];
            if (!range) return null;
            return (
              <div
                key={id}
                className={cn('rounded-full', colorClass)}
                style={{ flex: range.end - range.start + 1 }}
              />
            );
          })}
        </div>

        <ol className="grid gap-8 md:grid-cols-3 md:gap-10">
          {PHASE_CONTENT.map(({ id, title, colorClass, advice, cueLabel, cue }) => (
            <li key={id}>
              <h3 className="flex items-center gap-2.5 text-xl font-bold text-ink">
                <span aria-hidden="true" className={cn('h-3 w-3 rounded-sm', colorClass)} />
                {title}
              </h3>
              <p className="mb-3 mt-0.5 text-base font-semibold text-brand">
                {formatDayRange(phases[id])}
              </p>
              <p className="mb-3 text-base">{advice}</p>
              <p className="text-base">
                <strong>{cueLabel}</strong> {cue}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
});

PhasesSection.propTypes = {
  phases: phasesShape.isRequired,
};

PhasesSection.displayName = 'PhasesSection';
