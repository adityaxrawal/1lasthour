import PropTypes from 'prop-types';
import React from 'react';

import { cardShape } from '@features/flashcards/components/propTypes';

/** A glimpse of the first card, on top of a small stack. */
function CardTeaser({ label, card, moduleTitles }) {
  return (
    <div className="relative px-4 pb-6 pt-3">
      <div
        aria-hidden="true"
        className="fc-stack-2 absolute inset-x-4 bottom-6 top-3 rotate-[5.5deg] rounded-[22px] opacity-80"
      />
      <div
        aria-hidden="true"
        className="fc-stack-1 absolute inset-x-4 bottom-6 top-3 rotate-[2.4deg] rounded-[22px]"
      />
      <div className="fc-card relative flex min-h-[260px] flex-col justify-between gap-6 rounded-[22px] p-7 md:min-h-[300px]">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand-subtle px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-brand">
            {label}
          </span>
          <span className="h-2 w-2 rounded-full bg-brand/50" aria-hidden="true" />
        </div>
        <p className="fc-display text-pretty text-[22px] font-semibold leading-[1.35] tracking-[-0.015em] text-ink md:text-[24px]">
          {card.question}
        </p>
        <p
          className="border-t pt-3.5 text-[14px] font-medium text-ink-secondary"
          style={{ borderColor: 'var(--fc-hairline)' }}
        >
          {moduleTitles.get(card.moduleRef)}
        </p>
      </div>
    </div>
  );
}

CardTeaser.propTypes = {
  label: PropTypes.string.isRequired,
  card: cardShape.isRequired,
  moduleTitles: PropTypes.instanceOf(Map).isRequired,
};

export function HeroLayout({ title, text, teaser = null, children }) {
  return (
    <section className="fc-studio border-b border-border/60">
      <div className="mx-auto grid max-w-[1168px] items-center gap-10 px-5 pb-14 pt-10 md:px-6 md:pb-20 md:pt-18 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)] lg:gap-16">
        <div>
          <h1 className="fc-display mb-4 text-balance text-[clamp(36px,4.8vw,54px)] font-extrabold leading-[1.06] tracking-[-0.03em] text-ink">
            {title}
          </h1>
          <p className="mb-8 max-w-[34em] text-[17.5px] leading-relaxed text-ink-secondary">
            {text}
          </p>
          {children}
        </div>
        {teaser && <CardTeaser {...teaser} />}
      </div>
    </section>
  );
}

HeroLayout.propTypes = {
  title: PropTypes.node.isRequired,
  text: PropTypes.string.isRequired,
  teaser: PropTypes.shape(CardTeaser.propTypes),
  children: PropTypes.node.isRequired,
};
