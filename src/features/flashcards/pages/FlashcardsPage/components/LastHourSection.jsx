import { Clock } from 'lucide-react';
import PropTypes from 'prop-types';
import React, { memo } from 'react';

function getExamLine(examDay, today) {
  if (examDay === null) return '';
  const days = examDay - today;
  return ` Your exam window opens ${days === 1 ? 'tomorrow' : `in ${days} days`}.`;
}

export const LastHourSection = memo(function LastHourSection({ examDay = null, today, onStart }) {
  return (
    <section className="mx-auto max-w-[1168px] px-5 pb-20 pt-14 md:px-6">
      <div
        className="grid items-center gap-x-10 gap-y-6 rounded-[24px] border border-white/10 px-6 py-8 shadow-[0_20px_50px_-20px_rgba(15,35,68,0.45)] md:grid-cols-[minmax(0,1fr)_auto] md:px-10 md:py-10"
        style={{
          background:
            'radial-gradient(ellipse 65% 110% at 88% 10%, rgba(91, 158, 240, 0.25), transparent 60%), linear-gradient(135deg, #132c52 0%, #1a4273 100%)',
        }}
      >
        <div>
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#dbeafe]">
            <Clock aria-hidden="true" className="h-3.5 w-3.5" />
            Exam day mode
          </span>
          <h2 className="fc-display mb-2 text-[28px] font-bold tracking-tight text-white md:text-[32px]">
            Your last hour
          </h2>
          <p className="max-w-[38em] text-[16.5px] leading-relaxed text-[#dbe6f3]">
            On exam day, one short set of the formulas and traps you miss most, from every module
            you have studied.
            {getExamLine(examDay, today)}
          </p>
        </div>
        <button
          type="button"
          onClick={onStart}
          className="min-h-13 cursor-pointer rounded-xl! bg-white px-7 text-[16px] font-bold text-[#15355e] shadow-md transition-all hover:bg-[#ebf1f8] active:scale-[0.985]"
        >
          Try it now
        </button>
      </div>
    </section>
  );
});

LastHourSection.propTypes = {
  examDay: PropTypes.number,
  today: PropTypes.number.isRequired,
  onStart: PropTypes.func.isRequired,
};

LastHourSection.displayName = 'LastHourSection';
