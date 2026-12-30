import {
  AlertTriangle,
  BookOpen,
  Brain,
  ChevronRight,
  Lightbulb,
  PenLine,
  RotateCcw,
  Sigma,
} from 'lucide-react';
import PropTypes from 'prop-types';
import React, { memo } from 'react';
import { Link } from 'react-router-dom';

import { cfaNotesPath } from '@/config/routes';
import { cn } from '@/utils/cn';

import { CARD_KIND, KIND_LABELS } from '../constants/flashcardConstants';

import { ChoiceList } from './ChoiceList';
import { FormulaBlock } from './FormulaBlock';
import { cardShape } from './propTypes';

const NUDGES = {
  [CARD_KIND.RECALL]: 'Say your answer out loud, or in your head, before you look.',
  [CARD_KIND.GAP]: 'Say the missing word before you look.',
  [CARD_KIND.FORMULA]: 'Write it down, or picture it, before you look.',
};

const KIND_ICONS = {
  [CARD_KIND.TRAP]: AlertTriangle,
  [CARD_KIND.FORMULA]: Sigma,
  [CARD_KIND.RECALL]: Brain,
  [CARD_KIND.GAP]: PenLine,
};

function KindBadge({ kind }) {
  const Icon = KIND_ICONS[kind];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-semibold tracking-tight',
        kind === CARD_KIND.TRAP
          ? 'fc-badge-trap'
          : 'border border-brand/20 bg-brand-subtle text-brand'
      )}
    >
      {Icon && <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
      {KIND_LABELS[kind]}
    </span>
  );
}
KindBadge.propTypes = { kind: PropTypes.string.isRequired };

function CardFront({ card, isHintShown }) {
  if (isHintShown) {
    return (
      <div className="fc-animate-reveal flex items-start gap-3 rounded-xl border border-brand/20 bg-brand-subtle/75 px-4 py-3.5">
        <Lightbulb aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
        <p className="text-[15.5px] leading-relaxed text-ink">{card.hint}</p>
      </div>
    );
  }
  return NUDGES[card.kind] ? (
    <p
      className="mt-auto border-t pt-4 text-[14px] text-ink-tertiary"
      style={{ borderColor: 'var(--fc-hairline)' }}
    >
      {NUDGES[card.kind]}
    </p>
  ) : null;
}
CardFront.propTypes = { card: cardShape.isRequired, isHintShown: PropTypes.bool.isRequired };

function CardBack({ card, isTrapCorrect = null }) {
  let accentClass = 'border-brand/55';
  if (isTrapCorrect === true) accentClass = 'border-success-mid';
  else if (isTrapCorrect === false) accentClass = 'border-error-mid';

  return (
    <div className="fc-animate-reveal flex flex-1 flex-col gap-3.5 sm:gap-4">
      {card.kind === CARD_KIND.FORMULA && (
        <FormulaBlock latex={card.latex ?? card.answer} fallback={card.answer} />
      )}
      {(card.kind === CARD_KIND.RECALL || card.kind === CARD_KIND.GAP) && (
        <div
          className="rounded-xl border px-4 py-3.5 sm:px-5"
          style={{
            backgroundColor: 'var(--fc-subtle-panel)',
            borderColor: 'var(--fc-subtle-border)',
          }}
        >
          <p className="mb-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-brand">
            Answer
          </p>
          <p className="fc-display text-pretty text-[clamp(19px,2.4vw,23px)] font-bold leading-snug tracking-[-0.015em] text-ink">
            {card.answer}
          </p>
        </div>
      )}

      <div
        className={cn('rounded-r-xl border-l-[3px] py-2 pl-4 pr-3', accentClass)}
        style={{ backgroundColor: 'var(--fc-subtle-panel)' }}
      >
        <p className="mb-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-tertiary">
          Explanation
        </p>
        <p className="max-w-[62ch] text-[14.5px] leading-[1.55] text-ink-secondary tabular-nums sm:text-[15px]">
          {card.reason}
        </p>
      </div>

      <div className="mt-auto border-t pt-2.5" style={{ borderColor: 'var(--fc-hairline)' }}>
        <Link
          to={cfaNotesPath(card.topicId, card.moduleId, card.losId)}
          className="group -ml-2 inline-flex min-h-8 items-center gap-2 rounded-lg px-2 py-1 text-[13.5px] font-semibold text-brand transition-colors hover:bg-brand-subtle"
        >
          <BookOpen aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>Read this in the notes</span>
          <ChevronRight
            aria-hidden="true"
            className="h-3.5 w-3.5 opacity-65 transition-transform group-hover:translate-x-0.5"
          />
        </Link>
      </div>
    </div>
  );
}
CardBack.propTypes = {
  card: cardShape.isRequired,
  isTrapCorrect: PropTypes.bool,
};

/** What is printed on a card: the question, then the answer once it is turned over. */
export const CardFace = memo(function CardFace({
  card,
  moduleTitle,
  isRevealed,
  isHintShown,
  chosenIndex,
  onChoose,
  missCount = 0,
}) {
  const isTrap = card.kind === CARD_KIND.TRAP;
  const isQuestionSmall = isRevealed && !isTrap;
  const isTrapCorrect =
    isTrap && chosenIndex !== null ? Boolean(card.choices?.[chosenIndex]?.isCorrect) : null;

  return (
    <article
      className={cn(
        'fc-card flex min-h-[220px] flex-col gap-3.5 rounded-[22px] p-5 text-ink sm:gap-4 sm:px-8 sm:py-6 md:min-h-[clamp(220px,36dvh,320px)]',
        isQuestionSmall ? 'fc-animate-turn' : 'fc-animate-deal'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]">
          <KindBadge kind={card.kind} />
          <span aria-hidden="true" className="text-ink-tertiary/60">
            ·
          </span>
          <span className="font-medium text-ink-secondary">{moduleTitle}</span>
        </p>
        {missCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-highlight/30 bg-highlight-tint px-2.5 py-0.5 font-mono text-[11px] font-semibold text-highlight dark:text-[#ffb199]">
            <RotateCcw aria-hidden="true" className="h-3 w-3" />
            Seen again
          </span>
        )}
      </div>

      <h1
        className={cn(
          'text-pretty tabular-nums',
          isQuestionSmall
            ? 'border-b pb-3 text-[15px] font-normal leading-relaxed text-ink-secondary'
            : 'fc-display text-[clamp(18.5px,2.2vw,22px)] font-semibold leading-[1.36] tracking-[-0.015em] text-ink'
        )}
        style={isQuestionSmall ? { borderColor: 'var(--fc-hairline)' } : undefined}
      >
        {card.question}
      </h1>

      {isTrap && (
        <ChoiceList choices={card.choices} chosenIndex={chosenIndex} onChoose={onChoose} />
      )}

      {isRevealed ? (
        <CardBack card={card} isTrapCorrect={isTrapCorrect} />
      ) : (
        <CardFront card={card} isHintShown={isHintShown} />
      )}
    </article>
  );
});

CardFace.propTypes = {
  card: cardShape.isRequired,
  moduleTitle: PropTypes.string.isRequired,
  isRevealed: PropTypes.bool.isRequired,
  isHintShown: PropTypes.bool.isRequired,
  chosenIndex: PropTypes.number,
  onChoose: PropTypes.func.isRequired,
  missCount: PropTypes.number,
};

CardFace.displayName = 'CardFace';
