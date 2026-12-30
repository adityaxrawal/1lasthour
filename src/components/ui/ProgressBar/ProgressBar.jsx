import PropTypes from 'prop-types';
import React, { memo } from 'react';

const TONES = {
  success: 'bg-success-mid',
  brand: 'bg-brand',
};

const ProgressBar = memo(function ProgressBar({ value, max, label, tone = 'success' }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className="h-2.5 overflow-hidden rounded-full bg-border"
    >
      <div
        className={`h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none ${TONES[tone]}`}
        style={{ width: `${(value / max) * 100}%` }}
      />
    </div>
  );
});

ProgressBar.propTypes = {
  value: PropTypes.number.isRequired,
  max: PropTypes.number.isRequired,
  label: PropTypes.string.isRequired,
  tone: PropTypes.oneOf(Object.keys(TONES)),
};

ProgressBar.displayName = 'ProgressBar';

export { ProgressBar };
