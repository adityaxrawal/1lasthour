import { Lightbulb } from 'lucide-react';
import PropTypes from 'prop-types';
import React, { useEffect, useRef, useState } from 'react';

import { cn } from '@/utils/cn';

import { CARD_KIND, GRADE } from '../constants/flashcardConstants';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useSettledAction } from '../hooks/useSettledAction';
import { useSwipe } from '../hooks/useSwipe';

import { CardFace } from './CardFace';
import { GradeBar } from './GradeBar';
import { KeyHint } from './KeyHint';
import { cardShape } from './propTypes';

const CHOICE_KEYS = ['a', 'b', 'c', 'd'];

/** Position of the choice or grade that a key stands for: letters for choices, numbers for both. */
const getIndex = (key, letters = []) =>
  letters.includes(key) ? letters.indexOf(key) : Number.parseInt(key, 10) - 1;

function StackedCards({ count }) {
  return (
    <>
      {count > 2 && (
        <div
          aria-hidden="true"
          className="fc-stack-2 absolute inset-x-8 bottom-0 h-[56px] rounded-[20px]"
        />
      )}
      {count > 1 && (
        <div
          aria-hidden="true"
          className="fc-stack-1 absolute inset-x-4 bottom-2 h-[56px] rounded-[20px]"
        />
      )}
    </>
  );
}
StackedCards.propTypes = { count: PropTypes.number.isRequired };

function ShortcutStrip({ isTrap, isRevealed, canShowHint, choiceCount, optionCount }) {
  let items;
  if (isRevealed) {
    items = [optionCount > 1 ? `1–${optionCount} Rate` : '1 Rate', 'U Undo'];
  } else if (isTrap) {
    const lastLetter = CHOICE_KEYS[Math.max(0, choiceCount - 1)]?.toUpperCase() ?? 'C';
    items = [`A–${lastLetter} Choose`, 'U Undo'];
  } else {
    items = ['Space Flip', canShowHint && 'H Hint', 'U Undo'].filter(Boolean);
  }

  return (
    <p
      aria-hidden="true"
      className="mt-2.5 hidden items-center justify-center gap-4 font-mono text-[11px] text-ink-tertiary/80 md:flex"
    >
      {items.map((item) => (
        <span key={item} className="inline-flex items-center gap-1.5">
          {item}
        </span>
      ))}
    </p>
  );
}
ShortcutStrip.propTypes = {
  isTrap: PropTypes.bool.isRequired,
  isRevealed: PropTypes.bool.isRequired,
  canShowHint: PropTypes.bool.isRequired,
  choiceCount: PropTypes.number.isRequired,
  optionCount: PropTypes.number.isRequired,
};

/**
 * One turn of a set: the question, the answer and the student's verdict.
 *
 * Give it a new `key` for every turn. Nothing about the last card can then leak into the next.
 */
export function StudyCard({
  card,
  moduleTitle,
  remainingCount,
  missCount = 0,
  getOptions,
  onGrade,
}) {
  const isTrap = card.kind === CARD_KIND.TRAP;
  const [isRevealed, setIsRevealed] = useState(false);
  const [isHintShown, setIsHintShown] = useState(false);
  const [chosenIndex, setChosenIndex] = useState(null);
  const whenSettled = useSettledAction(isRevealed);
  const faceRef = useRef(null);
  const revealRef = useRef(null);

  const options = isRevealed
    ? getOptions({ isHintUsed: isHintShown, isCorrect: card.choices?.[chosenIndex]?.isCorrect })
    : [];
  const canShowHint = !isTrap && !isHintShown && card.hint !== null;

  const reveal = () => whenSettled(() => setIsRevealed(true));
  const choose = (index) =>
    whenSettled(() => {
      setChosenIndex(index);
      setIsRevealed(true);
    });
  const grade = (option) => option && whenSettled(() => onGrade(option.grade));

  // Keep the keyboard and screen reader with the card as it changes.
  useEffect(() => {
    const target = isRevealed || !revealRef.current ? faceRef.current : revealRef.current;
    target.focus({ preventScroll: true });
  }, [isRevealed]);

  useKeyboardShortcuts((key) => {
    if (isRevealed) {
      const option = options[getIndex(key)];
      grade(option);
      return Boolean(option);
    }
    if (isTrap) {
      const index = getIndex(key, CHOICE_KEYS);
      if (!card.choices[index]) return false;
      choose(index);
      return true;
    }
    if (key === 'h' && canShowHint) setIsHintShown(true);
    else if (key === ' ' || key === 'enter') reveal();
    else return false;
    return true;
  });

  const missOption = options.find((option) => option.grade === GRADE.AGAIN);
  const bestOption = options.filter((option) => option.grade !== GRADE.AGAIN).at(-1);
  const { offset, handlers } = useSwipe({
    isEnabled: isRevealed,
    onSwipeLeft: () => grade(missOption),
    onSwipeRight: () => grade(bestOption),
  });

  const swipeRatio = Math.min(1, Math.abs(offset) / 110);

  return (
    <div className="flex flex-1 flex-col md:justify-center">
      <div className="mx-auto w-full max-w-[760px] flex-1 px-4 pb-3 pt-4 md:flex-none md:px-5 md:pb-3 md:pt-4">
        <div className="relative pb-3">
          <StackedCards count={remainingCount} />
          <div
            ref={faceRef}
            tabIndex={-1}
            {...handlers}
            className={cn(
              'relative touch-pan-y outline-none',
              offset ? '' : 'transition-transform duration-200 motion-reduce:transition-none'
            )}
            style={{
              transform: offset ? `translateX(${offset}px) rotate(${offset / 32}deg)` : 'none',
            }}
          >
            {offset !== 0 && (
              <div
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute inset-0 z-10 flex items-start rounded-[22px] p-5 transition-opacity',
                  offset < 0 ? 'justify-end bg-error/10' : 'justify-start bg-success/10'
                )}
                style={{ opacity: swipeRatio }}
              >
                <span
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm',
                    offset < 0 ? 'bg-error' : 'bg-success'
                  )}
                >
                  {offset < 0 ? 'Again' : 'Got it'}
                </span>
              </div>
            )}

            <CardFace
              card={card}
              moduleTitle={moduleTitle}
              isRevealed={isRevealed}
              isHintShown={isHintShown}
              chosenIndex={chosenIndex}
              onChoose={choose}
              missCount={missCount}
            />
          </div>
        </div>
      </div>

      {(isRevealed || !isTrap) && (
        <div className="sticky bottom-0 z-20 mx-auto w-full border-t border-border/50 bg-[var(--fc-topbar-bg)] px-4 pb-4 pt-3 backdrop-blur-md md:static md:max-w-[760px] md:border-0 md:bg-transparent md:px-5 md:pb-4 md:pt-1 md:backdrop-blur-none">
          {isRevealed ? (
            <GradeBar options={options} onGrade={(value) => grade({ grade: value })} />
          ) : (
            <div className="flex gap-2.5 sm:gap-3">
              {canShowHint && (
                <button
                  type="button"
                  onClick={() => setIsHintShown(true)}
                  className="fc-grade-hard inline-flex min-h-[52px] basis-[132px] cursor-pointer items-center justify-center gap-2.5 rounded-[14px]! border-[1.5px] px-4 text-[15px] font-semibold transition-all duration-150 active:scale-[0.99] sm:basis-[148px] sm:text-[15.5px]"
                >
                  <Lightbulb aria-hidden="true" className="h-4 w-4 opacity-75" />
                  <span>Hint</span>
                  <KeyHint>H</KeyHint>
                </button>
              )}
              <button
                ref={revealRef}
                type="button"
                onClick={reveal}
                className="fc-reveal-btn inline-flex min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-3 rounded-[14px]! px-5 text-[15.5px] font-semibold transition-all duration-150 active:scale-[0.99]"
              >
                <span>Show answer</span>
                <KeyHint>Space</KeyHint>
              </button>
            </div>
          )}

          <ShortcutStrip
            isTrap={isTrap}
            isRevealed={isRevealed}
            canShowHint={canShowHint}
            choiceCount={card.choices?.length ?? 0}
            optionCount={options.length}
          />
        </div>
      )}
    </div>
  );
}

StudyCard.propTypes = {
  card: cardShape.isRequired,
  moduleTitle: PropTypes.string.isRequired,
  remainingCount: PropTypes.number.isRequired,
  missCount: PropTypes.number,
  /** Given how the card was answered, returns the grades the student can pick. */
  getOptions: PropTypes.func.isRequired,
  onGrade: PropTypes.func.isRequired,
};
