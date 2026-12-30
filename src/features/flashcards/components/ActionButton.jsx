import PropTypes from 'prop-types';
import React, { memo } from 'react';
import { Link } from 'react-router-dom';

import { cn } from '@/utils/cn';

const VARIANTS = {
  main: 'min-h-13 bg-highlight px-7 text-[16px] font-bold text-white shadow-[0_8px_20px_-8px_rgba(219,90,51,0.55)] hover:bg-highlight-hover hover:text-white active:scale-[0.99]',
  brand:
    'min-h-13 bg-brand px-7 text-[16px] font-bold text-ink-inverted shadow-[0_8px_20px_-8px_rgba(47,109,180,0.5)] hover:bg-brand-mid hover:text-white active:scale-[0.99]',
  quiet:
    'min-h-13 border border-border-strong bg-bg px-6 text-[15px] font-semibold text-ink hover:border-brand/50 hover:bg-brand-subtle/60 hover:text-ink active:scale-[0.99]',
  outline:
    'min-h-11 border border-brand/70 bg-bg px-5 text-[15px] font-semibold text-brand hover:border-brand hover:bg-brand-subtle hover:text-brand active:scale-[0.99]',
};

/**
 * A large button, or a link that looks the same when `to` is given. A `to` that starts with `#`
 * moves down the same page.
 */
export const ActionButton = memo(function ActionButton({
  variant = 'main',
  to = null,
  onClick = undefined,
  className = '',
  children,
}) {
  // The site's base style for buttons sits outside Tailwind's layers, hence the `!`.
  const classes = cn(
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl! text-center transition-all duration-150',
    VARIANTS[variant],
    className
  );

  if (to?.startsWith('#')) {
    return (
      <a href={to} className={classes}>
        {children}
      </a>
    );
  }

  return to ? (
    <Link to={to} onClick={onClick} className={classes}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={classes}>
      {children}
    </button>
  );
});

ActionButton.propTypes = {
  variant: PropTypes.oneOf(Object.keys(VARIANTS)),
  to: PropTypes.string,
  onClick: PropTypes.func,
  className: PropTypes.string,
  children: PropTypes.node.isRequired,
};

ActionButton.displayName = 'ActionButton';
