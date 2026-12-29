import PropTypes from 'prop-types';
import React, { memo } from 'react';

import { cn } from '@/utils/cn';

import { getCountdown, getStatusMessage } from '../../../utils/planMessages';

const TONE_CLASSES = {
  success: 'bg-success-tint',
  warning: 'bg-warning-tint',
  error: 'bg-error-tint',
};

export const PlanStatus = memo(function PlanStatus({ daysLeft, status }) {
  const { value, unit } = getCountdown(daysLeft);
  const { label, tone, description } = getStatusMessage(status);

  return (
    <div className="border-b border-border p-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="text-lg text-ink-secondary">
          <span className="text-5xl font-bold leading-none tracking-tight text-ink">{value}</span>{' '}
          {unit}
        </p>
        <span
          className={cn(
            'rounded-full px-3.5 py-1.5 text-sm font-bold text-ink',
            TONE_CLASSES[tone]
          )}
        >
          {label}
        </span>
      </div>
      <p role="status" className="mt-4 text-base text-ink-secondary">
        {description}
      </p>
    </div>
  );
});

PlanStatus.propTypes = {
  daysLeft: PropTypes.number.isRequired,
  status: PropTypes.shape({ level: PropTypes.string.isRequired }).isRequired,
};

PlanStatus.displayName = 'PlanStatus';
