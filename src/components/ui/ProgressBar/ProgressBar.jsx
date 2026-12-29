import PropTypes from 'prop-types';
import React, { memo } from 'react';

const ProgressBar = memo(function ProgressBar({ value, max, label }) {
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
        className="h-full rounded-full bg-success-mid"
        style={{ width: `${(value / max) * 100}%` }}
      />
    </div>
  );
});

ProgressBar.propTypes = {
  value: PropTypes.number.isRequired,
  max: PropTypes.number.isRequired,
  label: PropTypes.string.isRequired,
};

ProgressBar.displayName = 'ProgressBar';

export { ProgressBar };
