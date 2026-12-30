import PropTypes from 'prop-types';
import React, { memo } from 'react';
import { BlockMath } from 'react-katex';
import 'katex/dist/katex.min.css';

/** A formula, or its plain-text version when it cannot be drawn. */
export const FormulaBlock = memo(function FormulaBlock({ latex, fallback }) {
  return (
    <div className="fc-formula-surface overflow-x-auto rounded-xl px-5 py-3 shadow-sm">
      <p className="mb-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] opacity-75">
        Formula
      </p>
      <div className="text-xl sm:text-[22px]">
        <BlockMath
          math={latex}
          renderError={() => <p className="py-1.5 font-medium text-inherit">{fallback}</p>}
        />
      </div>
    </div>
  );
});

FormulaBlock.propTypes = {
  latex: PropTypes.string.isRequired,
  fallback: PropTypes.string.isRequired,
};

FormulaBlock.displayName = 'FormulaBlock';
