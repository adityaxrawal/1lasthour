import React, { memo } from 'react';

import { Accordion } from '@/components/ui';

import { STUDY_PROBLEMS } from '../../../constants/studyGuideContent';

import { SectionHeading } from './SectionHeading';

const ACCORDION_ITEMS = STUDY_PROBLEMS.map(({ id, question, steps }) => ({
  id,
  title: question,
  content: (
    <ol className="list-decimal space-y-2 pl-6 text-base">
      {steps.map((step) => (
        <li key={step} className="pl-1 text-ink-secondary">
          {step}
        </li>
      ))}
    </ol>
  ),
}));

export const StuckSection = memo(function StuckSection() {
  return (
    <section className="mx-auto grid max-w-[1200px] items-start gap-8 px-6 py-16 md:py-20 lg:grid-cols-[4fr_7fr] lg:gap-14">
      <SectionHeading title="Feeling stuck?">
        Most candidates hit at least one of these. Open the one that sounds like you and do the
        first step today.
      </SectionHeading>
      <Accordion items={ACCORDION_ITEMS} defaultOpenId={ACCORDION_ITEMS[0].id} />
    </section>
  );
});

StuckSection.displayName = 'StuckSection';
