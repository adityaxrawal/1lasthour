import { BookOpen, CalendarClock, CheckCircle2, ChevronRight, Undo2 } from 'lucide-react';
import PropTypes from 'prop-types';
import React, { memo, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import { cfaNotesPath } from '@/config/routes';

import { countCards } from '../utils/dayText';

import { ActionButton } from './ActionButton';
import { CardTile } from './CardTile';
import { cardShape } from './propTypes';

function getSummary({ total, missedCount }) {
  if (missedCount === 0) return 'You recalled every one the first time.';
  const recalled =
    missedCount === total
      ? 'Every card needed a second look, which is how they start to stick.'
      : `You recalled ${countCards(total - missedCount)} the first time.`;
  return `${recalled} The ones you missed will come back sooner.`;
}

/** The end of a set: what was recalled, when cards return, and what to reread. */
export const SetComplete = memo(function SetComplete({
  total,
  freshness,
  returnDays,
  missedCards,
  moreCount,
  finishPath,
  onStartMore,
  onUndo,
}) {
  const headingRef = useRef(null);
  useEffect(() => headingRef.current.focus({ preventScroll: true }), []);

  const firstTryCount = total - missedCards.length;
  const accuracy = total > 0 ? Math.round((firstTryCount / total) * 100) : 0;
  const maxReturnCount = Math.max(1, ...returnDays.map((item) => item.count));

  return (
    <main className="mx-auto max-w-[740px] px-4 pb-20 pt-10 text-ink sm:px-6 md:pt-14">
      <div className="fc-animate-deal fc-card rounded-[24px] p-6 sm:p-9">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-success-mid/25 bg-success-tint px-3 py-1 text-[13px] font-semibold text-success dark:text-[#6ee7a8]">
          <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
          Set complete
        </div>

        <h1
          ref={headingRef}
          tabIndex={-1}
          className="fc-display mb-2.5 text-balance text-[clamp(30px,4.6vw,44px)] font-bold leading-[1.08] tracking-[-0.025em] outline-none"
        >
          {countCards(total)} <span className="text-brand">refreshed</span>
        </h1>
        <p className="mb-7 max-w-[54ch] text-[16.5px] leading-relaxed text-ink-secondary">
          {getSummary({ total, missedCount: missedCards.length })}
        </p>

        <div className="mb-7 grid grid-cols-3 gap-2.5 sm:gap-3.5">
          <div
            className="rounded-2xl border px-3.5 py-3.5 sm:px-4"
            style={{
              backgroundColor: 'var(--fc-subtle-panel)',
              borderColor: 'var(--fc-subtle-border)',
            }}
          >
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-tertiary">
              Refreshed
            </p>
            <p className="fc-display mt-1 text-2xl font-bold tabular-nums text-ink sm:text-[28px]">
              {total}
            </p>
          </div>
          <div
            className="rounded-2xl border px-3.5 py-3.5 sm:px-4"
            style={{
              backgroundColor: 'var(--fc-subtle-panel)',
              borderColor: 'var(--fc-subtle-border)',
            }}
          >
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-tertiary">
              First try
            </p>
            <p className="fc-display mt-1 text-2xl font-bold tabular-nums text-success dark:text-[#6ee7a8] sm:text-[28px]">
              {accuracy}%
            </p>
          </div>
          <div
            className="rounded-2xl border px-3.5 py-3.5 sm:px-4"
            style={{
              backgroundColor: 'var(--fc-subtle-panel)',
              borderColor: 'var(--fc-subtle-border)',
            }}
          >
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-tertiary">
              Revisit
            </p>
            <p className="fc-display mt-1 text-2xl font-bold tabular-nums text-ink sm:text-[28px]">
              {missedCards.length}
            </p>
          </div>
        </div>

        <div
          className="mb-8 rounded-2xl border p-4 sm:p-5"
          style={{
            backgroundColor: 'var(--fc-subtle-panel)',
            borderColor: 'var(--fc-subtle-border)',
          }}
        >
          <p className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-tertiary">
            Deck freshness
          </p>
          <div className="flex flex-wrap gap-2">
            {freshness.map(({ cardId, value }) => (
              <CardTile key={cardId} freshness={value} size="md" />
            ))}
          </div>
        </div>

        <div className="mb-8">
          <h2 className="fc-display mb-3 flex items-center gap-2 text-[18px] font-bold tracking-tight text-ink">
            <CalendarClock aria-hidden="true" className="h-4 w-4 text-brand" />
            When you&apos;ll see them again
          </h2>
          <dl
            className="divide-y rounded-2xl border px-4 sm:px-5"
            style={{
              borderColor: 'var(--fc-subtle-border)',
            }}
          >
            {returnDays.map(({ label, count }) => (
              <div
                key={label}
                className="grid grid-cols-[minmax(0,1fr)_88px_auto] items-center gap-3 py-3 text-[15px]"
                style={{ borderColor: 'var(--fc-hairline)' }}
              >
                <dt className="font-medium text-ink">{label}</dt>
                <div
                  aria-hidden="true"
                  className="h-1.5 overflow-hidden rounded-full bg-ink/8 dark:bg-white/10"
                >
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${(count / maxReturnCount) * 100}%` }}
                  />
                </div>
                <dd className="min-w-[68px] text-right font-mono text-[13px] font-semibold tabular-nums text-ink-secondary">
                  {countCards(count)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {missedCards.length > 0 && (
          <div className="mb-8">
            <h2 className="fc-display mb-3 flex items-center gap-2 text-[18px] font-bold tracking-tight text-ink">
              <BookOpen aria-hidden="true" className="h-4 w-4 text-highlight" />
              Worth rereading
            </h2>
            <ul
              className="divide-y rounded-2xl border px-4 sm:px-5"
              style={{
                borderColor: 'var(--fc-subtle-border)',
              }}
            >
              {missedCards.map((card) => (
                <li
                  key={card.id}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-3.5 text-[15px]"
                  style={{ borderColor: 'var(--fc-hairline)' }}
                >
                  <span className="flex-[1_1_240px] font-medium leading-snug text-ink">
                    {card.question}
                  </span>
                  <Link
                    to={cfaNotesPath(card.topicId, card.moduleId, card.losId)}
                    className="group inline-flex min-h-9 items-center gap-1 rounded-lg px-2 py-1 text-[14px] font-semibold text-brand transition-colors hover:bg-brand-subtle"
                  >
                    <span>Open the notes</span>
                    <ChevronRight
                      aria-hidden="true"
                      className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div
          className="flex flex-wrap items-center gap-3 border-t pt-6"
          style={{ borderColor: 'var(--fc-hairline)' }}
        >
          <ActionButton variant="brand" to={finishPath}>
            Finish for today
          </ActionButton>
          {moreCount > 0 && (
            <ActionButton variant="quiet" onClick={onStartMore}>
              {moreCount === 1 ? 'Do the last one' : `Do the other ${moreCount}`}
            </ActionButton>
          )}
          <ActionButton variant="quiet" onClick={onUndo} className="sm:ml-auto">
            <Undo2 aria-hidden="true" className="h-4 w-4" />
            Undo last answer
          </ActionButton>
        </div>
      </div>
    </main>
  );
});

SetComplete.propTypes = {
  total: PropTypes.number.isRequired,
  freshness: PropTypes.arrayOf(
    PropTypes.shape({ cardId: PropTypes.string.isRequired, value: PropTypes.number })
  ).isRequired,
  returnDays: PropTypes.arrayOf(
    PropTypes.shape({ label: PropTypes.string.isRequired, count: PropTypes.number.isRequired })
  ).isRequired,
  missedCards: PropTypes.arrayOf(cardShape).isRequired,
  /** Cards that are still ready today. */
  moreCount: PropTypes.number.isRequired,
  finishPath: PropTypes.string.isRequired,
  onStartMore: PropTypes.func.isRequired,
  onUndo: PropTypes.func.isRequired,
};

SetComplete.displayName = 'SetComplete';
