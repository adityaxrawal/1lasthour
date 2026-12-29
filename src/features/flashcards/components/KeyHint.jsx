import PropTypes from 'prop-types';
import React from 'react';

import { cn } from '@/utils/cn';

/** The keyboard shortcut for a button. Hidden on screens too small to have a keyboard. */
export function KeyHint({ children, className = '' }) {
  return (
    <kbd
      aria-hidden="true"
      className={cn(
        'fc-keycap hidden h-6 min-w-6 items-center justify-center rounded-md px-1.5 font-mono text-[11px] font-semibold leading-none tracking-tight md:inline-flex',
        className
      )}
    >
      {children}
    </kbd>
  );
}

KeyHint.propTypes = {
  children: PropTypes.string.isRequired,
  className: PropTypes.string,
};
