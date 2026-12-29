import PropTypes from 'prop-types';
import React, { memo } from 'react';

import { cn } from '@/utils/cn';

import { countCards } from '../utils/dayText';

/** Lets the student fit today's cards into the time they have. */
export const TimePicker = memo(function TimePicker({ options, value, onChange }) {
  return (
    <fieldset className="mb-6">
      <legend className="mb-2.5 text-[14px] font-semibold text-ink-secondary">
        How long do you have?
      </legend>
      <div className="grid max-w-[440px] auto-cols-fr grid-flow-col gap-2.5">
        {options.map(({ label, count }) => (
          <label
            key={label}
            className={cn(
              'flex min-h-16 cursor-pointer flex-col items-center justify-center rounded-xl border-[1.5px] px-2 text-center transition-all duration-150 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand',
              count === value
                ? 'border-brand bg-brand-subtle text-brand shadow-sm'
                : 'border-border-strong bg-bg/90 text-ink hover:border-brand/50 hover:bg-surface'
            )}
          >
            <input
              type="radio"
              name="flashcard-time"
              className="sr-only"
              checked={count === value}
              onChange={() => onChange(count)}
            />
            <span className="fc-display text-[16px] font-bold">{label}</span>
            <span className="font-mono text-[12px] font-medium opacity-80">
              {countCards(count)}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
});

TimePicker.propTypes = {
  options: PropTypes.arrayOf(
    PropTypes.shape({ label: PropTypes.string.isRequired, count: PropTypes.number.isRequired })
  ).isRequired,
  value: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
};

TimePicker.displayName = 'TimePicker';
