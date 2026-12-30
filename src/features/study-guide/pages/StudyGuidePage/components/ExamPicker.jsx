import PropTypes from 'prop-types';
import React, { memo } from 'react';

import { examShape } from '../propTypes';

export const ExamPicker = memo(function ExamPicker({ exams, selectedId, passedExam, onChange }) {
  if (exams.length === 0) {
    return (
      <p className="text-base text-ink-secondary">
        Dates for the next exams aren&apos;t here yet. You can still work through the topics in
        order.
      </p>
    );
  }

  return (
    <fieldset>
      <legend className="mb-2.5 text-base font-semibold text-ink">When is your exam?</legend>
      <div className="grid grid-cols-4 gap-2">
        {exams.map((exam) => (
          <label
            key={exam.id}
            className="flex min-h-13 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg px-2 text-center text-base font-semibold leading-tight text-ink hover:border-brand has-checked:border-brand has-checked:bg-brand-subtle has-checked:text-brand has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-bright dark:has-checked:text-white"
          >
            <input
              type="radio"
              name="study-guide-exam"
              value={exam.id}
              checked={exam.id === selectedId}
              onChange={() => onChange(exam.id)}
              className="sr-only"
            />
            {exam.label}
          </label>
        ))}
      </div>
      {passedExam && (
        <p className="mt-2.5 text-sm text-ink-secondary">
          The {passedExam.label} exam has started, so this plan uses the next one.
        </p>
      )}
    </fieldset>
  );
});

ExamPicker.propTypes = {
  exams: PropTypes.arrayOf(examShape).isRequired,
  selectedId: PropTypes.string,
  passedExam: examShape,
  onChange: PropTypes.func.isRequired,
};

ExamPicker.displayName = 'ExamPicker';
