import PropTypes from 'prop-types';
import React, { memo, useId } from 'react';

import { WEEKLY_HOURS } from '../../../constants/studyPlanConstants';

export const WeeklyHoursSlider = memo(function WeeklyHoursSlider({ value, onChange }) {
  const id = useId();

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-base font-semibold text-ink">
          How many hours can you study a week?
        </label>
        <output htmlFor={id} className="shrink-0 text-xl font-bold text-brand">
          {value} h
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={WEEKLY_HOURS.min}
        max={WEEKLY_HOURS.max}
        step={WEEKLY_HOURS.step}
        value={value}
        aria-valuetext={`${value} hours`}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className="h-11 w-full cursor-pointer accent-highlight dark:scheme-dark"
      />
    </div>
  );
});

WeeklyHoursSlider.propTypes = {
  value: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
};

WeeklyHoursSlider.displayName = 'WeeklyHoursSlider';
