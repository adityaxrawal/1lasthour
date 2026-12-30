import { Undo2, X } from 'lucide-react';
import PropTypes from 'prop-types';
import React, { memo } from 'react';
import { Link } from 'react-router-dom';

import { ProgressBar } from '@/components/ui';
import { ThemeToggleCompact } from '@/components/ui/ThemeToggle';

import { KeyHint } from './KeyHint';

const ACTION_CLASS =
  'inline-flex h-9 min-w-9 cursor-pointer items-center justify-center gap-2 rounded-lg! px-2.5 text-[14px] font-medium text-ink-secondary transition-colors hover:bg-ink/5 hover:text-ink dark:hover:bg-white/8';

/** Exit, progress and undo, in one slim frosted bar. */
export const StudyTopBar = memo(function StudyTopBar({
  exitPath,
  doneCount,
  total,
  onUndo = null,
}) {
  const current = Math.min(doneCount + 1, total);

  return (
    <header className="fc-topbar sticky top-0 z-30 w-full">
      <div className="mx-auto grid h-13 w-full max-w-[1080px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 sm:h-14 sm:gap-6 sm:px-6">
        <Link
          to={exitPath}
          aria-label="Save and exit"
          className={`${ACTION_CLASS} justify-self-start`}
        >
          <X aria-hidden="true" className="h-4 w-4" />
          <span className="hidden sm:inline">Save and exit</span>
        </Link>

        <div className="mx-auto flex w-full max-w-[440px] items-center gap-3">
          <div className="flex-1">
            <ProgressBar value={doneCount} max={total} label="Cards finished" tone="brand" />
          </div>
          <p
            aria-live="polite"
            className="whitespace-nowrap font-mono text-[13px] font-semibold tabular-nums text-ink-secondary"
          >
            {current} of {total}
          </p>
        </div>

        <div className="flex items-center justify-end gap-1">
          {onUndo ? (
            <button
              type="button"
              onClick={onUndo}
              aria-label="Undo last answer"
              className={ACTION_CLASS}
            >
              <Undo2 aria-hidden="true" className="h-4 w-4" />
              <span className="hidden sm:inline">Undo</span>
              <KeyHint className="hidden h-5 min-w-5 text-[10px] lg:inline-flex">U</KeyHint>
            </button>
          ) : (
            <span aria-hidden="true" className="hidden h-9 w-[92px] sm:block" />
          )}
          <div className="hidden h-4 w-px bg-border/60 sm:block" aria-hidden="true" />
          <ThemeToggleCompact />
        </div>
      </div>
    </header>
  );
});

StudyTopBar.propTypes = {
  exitPath: PropTypes.string.isRequired,
  doneCount: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  /** Null when there is nothing to undo. */
  onUndo: PropTypes.func,
};

StudyTopBar.displayName = 'StudyTopBar';
