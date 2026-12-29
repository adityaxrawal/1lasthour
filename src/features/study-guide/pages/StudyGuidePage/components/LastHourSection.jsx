import React, { memo } from 'react';

import { LAST_HOUR_STEPS } from '../../../constants/studyGuideContent';

export const LastHourSection = memo(function LastHourSection() {
  return (
    <section className="bg-brand py-16 md:py-20 dark:bg-brand-mid">
      <div className="mx-auto max-w-[1200px] px-6">
        <h2 className="text-4xl font-bold tracking-tight text-white md:text-5xl">
          Your last hour before the exam
        </h2>
        <p className="mb-8 mt-3 max-w-xl text-lg text-white">
          You already know enough by now. Use this hour to bring it to the front of your mind and
          walk in calm.
        </p>
        <ol className="grid gap-3 lg:flex">
          {LAST_HOUR_STEPS.map(({ title, minutes, advice }) => (
            <li key={title} className="rounded-xl bg-bg p-5" style={{ flex: minutes }}>
              <p className="text-2xl font-bold text-highlight">{minutes} min</p>
              <h3 className="mb-1.5 mt-1 text-lg font-bold text-ink">{title}</h3>
              <p className="text-base text-ink-secondary">{advice}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
});

LastHourSection.displayName = 'LastHourSection';
