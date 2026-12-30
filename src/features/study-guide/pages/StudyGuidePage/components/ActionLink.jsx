import PropTypes from 'prop-types';
import React, { memo } from 'react';
import { Link } from 'react-router-dom';

export const ActionLink = memo(function ActionLink({ to, children }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-12 items-center justify-center rounded-lg bg-highlight px-6 text-base font-bold text-white transition-colors hover:bg-highlight-hover hover:text-white"
    >
      {children}
    </Link>
  );
});

ActionLink.propTypes = {
  to: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

ActionLink.displayName = 'ActionLink';
