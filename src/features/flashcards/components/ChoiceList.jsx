import { CheckCircle2, XCircle } from 'lucide-react';
import PropTypes from 'prop-types';
import React, { memo } from 'react';

import { cn } from '@/utils/cn';

import { choiceShape } from './propTypes';

const LETTERS = ['A', 'B', 'C', 'D'];

const TONES = {
  neutral: {
    row: 'fc-choice-neutral',
    badge: 'fc-choice-badge-neutral',
    label: '',
    icon: null,
  },
  correct: {
    row: 'fc-choice-correct',
    badge: 'fc-choice-correct-badge',
    label: 'fc-choice-correct-text',
    icon: CheckCircle2,
  },
  wrong: {
    row: 'fc-choice-wrong',
    badge: 'fc-choice-wrong-badge',
    label: 'fc-choice-wrong-text',
    icon: XCircle,
  },
};

function getTone({ isAnswered, isCorrect, isChosen }) {
  if (!isAnswered) return 'neutral';
  if (isCorrect) return 'correct';
  return isChosen ? 'wrong' : 'neutral';
}

const getVerdict = ({ tone, isChosen }) => {
  if (tone === 'correct') return 'Correct';
  return tone === 'wrong' && isChosen ? 'Your choice' : null;
};

/** The choices on an exam trap card. Once answered, they are marked where they stand. */
export const ChoiceList = memo(function ChoiceList({ choices, chosenIndex, onChoose }) {
  const isAnswered = chosenIndex !== null;

  return (
    <div role="group" aria-label="Choose an answer" className="grid gap-2">
      {choices.map(({ text, isCorrect, note }, index) => {
        const isChosen = index === chosenIndex;
        const tone = getTone({ isAnswered, isCorrect, isChosen });
        const verdict = getVerdict({ tone, isChosen });
        const VerdictIcon = TONES[tone].icon;
        const isMuted = isAnswered && tone === 'neutral';

        return (
          <button
            key={text}
            type="button"
            // Not `disabled`: that would drop the keyboard focus and grey the answers out.
            aria-disabled={isAnswered}
            onClick={isAnswered ? undefined : () => onChoose(index)}
            className={cn(
              'group flex min-h-[48px] items-center gap-3 rounded-[12px]! border-[1.5px] px-3 py-2 text-left text-ink transition-all duration-150 sm:px-3.5',
              TONES[tone].row,
              isAnswered
                ? 'cursor-default'
                : 'fc-choice-interactive cursor-pointer active:scale-[0.995]',
              isMuted && 'opacity-55'
            )}
          >
            <span
              className={cn(
                'grid h-7 w-7 shrink-0 place-items-center rounded-[8px] font-mono text-[12.5px] font-bold transition-colors sm:h-8 sm:w-8 sm:text-[13px]',
                TONES[tone].badge
              )}
            >
              {LETTERS[index]}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15.5px] font-semibold leading-snug tabular-nums sm:text-[16px]">
                {text}
              </span>
              {tone === 'wrong' && note && (
                <span className="fc-choice-wrong-text mt-0.5 block text-[13px] font-medium leading-snug opacity-90 sm:text-[13.5px]">
                  {note}
                </span>
              )}
            </span>
            {verdict && (
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[12.5px] font-semibold sm:text-[13.5px]',
                  TONES[tone].label
                )}
              >
                {VerdictIcon && <VerdictIcon aria-hidden="true" className="h-4 w-4 shrink-0" />}
                <span>{verdict}</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
});

ChoiceList.propTypes = {
  choices: PropTypes.arrayOf(choiceShape).isRequired,
  chosenIndex: PropTypes.number,
  onChoose: PropTypes.func.isRequired,
};

ChoiceList.displayName = 'ChoiceList';
