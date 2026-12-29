import { RotateCcw } from 'lucide-react';
import PropTypes from 'prop-types';
import React, { memo } from 'react';

import { cn } from '@/utils/cn';

import { GRADE } from '../constants/flashcardConstants';

import { KeyHint } from './KeyHint';
import { gradeOptionShape } from './propTypes';

const TONES = {
  [GRADE.AGAIN]: 'fc-grade-again',
  [GRADE.HARD]: 'fc-grade-hard',
  [GRADE.GOOD]: 'fc-grade-good',
};

const DOTS = {
  [GRADE.AGAIN]: 'bg-highlight',
  [GRADE.HARD]: 'bg-amber',
  [GRADE.GOOD]: 'bg-emerald-300',
};

/** The student's own verdict on a card, with when each answer would bring it back. */
export const GradeBar = memo(function GradeBar({ options, onGrade }) {
  const isSingle = options.length === 1;

  return (
    <div
      role="group"
      aria-label="How well did you know it?"
      className={cn(
        'fc-animate-reveal',
        isSingle ? 'flex justify-center' : 'grid gap-2.5 sm:gap-3',
        !isSingle && (options.length === 2 ? 'grid-cols-2' : 'grid-cols-3')
      )}
    >
      {options.map(({ grade, label, when }, index) => (
        <button
          key={grade}
          type="button"
          onClick={() => onGrade(grade)}
          className={cn(
            'group relative flex min-h-[54px] cursor-pointer items-center justify-center gap-2.5 rounded-[13px]! border-[1.5px] px-3 py-2 text-center transition-all duration-150 active:scale-[0.985] sm:gap-3 sm:px-4',
            isSingle && 'w-full sm:max-w-[340px]',
            TONES[grade]
          )}
        >
          {isSingle && (
            <RotateCcw
              aria-hidden="true"
              className="h-4 w-4 shrink-0 opacity-85 transition-transform duration-300 group-hover:-rotate-45"
            />
          )}
          <span className="min-w-0">
            <span className="flex items-center justify-center gap-1.5 text-[14.5px] font-bold leading-tight sm:text-[15.5px]">
              {!isSingle && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'hidden h-1.5 w-1.5 shrink-0 rounded-full sm:inline-block',
                    DOTS[grade]
                  )}
                />
              )}
              <span className="truncate">{label}</span>
            </span>
            <span className="mt-0.5 block font-mono text-[11.5px] font-medium opacity-75 sm:text-[12px]">
              {when}
            </span>
          </span>
          <KeyHint className="ml-0.5">{String(index + 1)}</KeyHint>
        </button>
      ))}
    </div>
  );
});

GradeBar.propTypes = {
  options: PropTypes.arrayOf(gradeOptionShape).isRequired,
  onGrade: PropTypes.func.isRequired,
};

GradeBar.displayName = 'GradeBar';
