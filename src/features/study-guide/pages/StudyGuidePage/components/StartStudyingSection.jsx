import React, { memo } from 'react';

import { ROUTES } from '@/config/routes';

import { ActionLink } from './ActionLink';

export const StartStudyingSection = memo(function StartStudyingSection() {
  return (
    <section className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-6 px-6 py-16">
      <div>
        <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
          Start with one module today.
        </h2>
        <p className="mt-1.5 text-base text-ink-secondary">
          Free, with no account. Your plan and ticks stay in this browser.
        </p>
      </div>
      <ActionLink to={ROUTES.CFA_LEVEL_1}>Start studying</ActionLink>
    </section>
  );
});

StartStudyingSection.displayName = 'StartStudyingSection';
