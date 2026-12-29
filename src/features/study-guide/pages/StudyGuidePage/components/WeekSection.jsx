import PropTypes from 'prop-types';
import React, { memo } from 'react';

import { cn } from '@/utils/cn';

import { formatDuration } from '../../../utils/planMessages';
import { getWeekSchedule } from '../../../utils/studyPlan';

import { SectionHeading } from './SectionHeading';

const KIND_CLASSES = {
  learn: 'bg-brand',
  practise: 'bg-secondary',
  review: 'bg-highlight',
  rest: 'bg-ink-tertiary',
};

/** Keeps the free day visible as a thin line. */
const MIN_BAR_PERCENT = 4;

export const WeekSection = memo(function WeekSection({ weeklyHours }) {
  const schedule = getWeekSchedule(weeklyHours);
  const longestDay = Math.max(...schedule.map(({ minutes }) => minutes));

  return (
    <section className="bg-surface-2 py-16">
      <div className="mx-auto max-w-[1200px] px-6">
        <SectionHeading title="A week that works around your job">
          Your {weeklyHours} hours, with one evening kept free. If you miss a day, use Friday
          instead of doubling up.
        </SectionHeading>

        <ol className="mt-8 grid gap-3 md:grid-cols-7">
          {schedule.map(({ day, minutes, activity, kind }) => {
            const percent = Math.max(MIN_BAR_PERCENT, (minutes / longestDay) * 100);
            return (
              <li
                key={day}
                className="grid grid-cols-[2.75rem_minmax(0,1fr)_4rem] items-center gap-x-2.5 md:flex md:flex-col md:items-stretch md:gap-2.5"
              >
                <span className="text-base font-bold">{day}</span>
                <span
                  aria-hidden="true"
                  style={{ '--bar': `${percent}%` }}
                  className="flex h-3.5 md:h-32 md:items-end"
                >
                  <span
                    className={cn(
                      'h-full w-(--bar) rounded-md md:h-(--bar) md:w-full',
                      KIND_CLASSES[kind]
                    )}
                  />
                </span>
                <span className="text-base font-semibold">{formatDuration(minutes)}</span>
                <span className="col-span-2 col-start-2 text-sm">{activity}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
});

WeekSection.propTypes = {
  weeklyHours: PropTypes.number.isRequired,
};

WeekSection.displayName = 'WeekSection';
