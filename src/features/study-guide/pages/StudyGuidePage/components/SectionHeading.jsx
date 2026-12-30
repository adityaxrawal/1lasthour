import PropTypes from 'prop-types';
import React, { memo } from 'react';

export const SectionHeading = memo(function SectionHeading({ title, children = null }) {
  return (
    <div className="max-w-2xl">
      <h2 className="text-3xl font-bold tracking-tight text-brand">{title}</h2>
      {children && <p className="mt-2 text-base text-ink">{children}</p>}
    </div>
  );
});

SectionHeading.propTypes = {
  title: PropTypes.string.isRequired,
  children: PropTypes.node,
};

SectionHeading.displayName = 'SectionHeading';
