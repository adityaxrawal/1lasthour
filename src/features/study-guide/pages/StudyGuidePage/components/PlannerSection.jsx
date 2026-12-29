import PropTypes from 'prop-types';
import React, { memo } from 'react';

import { examShape, planShape } from '../propTypes';

import { ExamPicker } from './ExamPicker';
import { NextTopic } from './NextTopic';
import { PlanStatus } from './PlanStatus';
import { WeeklyHoursSlider } from './WeeklyHoursSlider';

export const PlannerSection = memo(function PlannerSection({
  upcomingExams,
  exam,
  passedExam,
  weeklyHours,
  plan,
  onExamChange,
  onWeeklyHoursChange,
  onTopicDoneChange,
}) {
  return (
    <section className="mx-auto grid max-w-[1200px] items-center gap-8 px-6 py-10 lg:grid-cols-2 lg:gap-14 lg:py-16">
      <div>
        <p className="mb-4 text-sm font-bold text-brand">CFA Level I study guide</p>
        <h1 className="mb-4 text-4xl font-bold leading-tight tracking-tight text-brand sm:text-5xl lg:text-6xl">
          Know what to <span className="text-highlight">study next.</span>
        </h1>
        <p className="mb-8 max-w-lg text-lg text-ink-secondary">
          Choose your exam and the hours you really have. You get an order for all ten topics and a
          date to finish each one.
        </p>
        <div className="space-y-6">
          <ExamPicker
            exams={upcomingExams}
            selectedId={exam?.id}
            passedExam={passedExam}
            onChange={onExamChange}
          />
          <WeeklyHoursSlider value={weeklyHours} onChange={onWeeklyHoursChange} />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-bg shadow-card">
        {plan.status && <PlanStatus daysLeft={plan.daysLeft} status={plan.status} />}
        <NextTopic topic={plan.nextTopic} onTopicDoneChange={onTopicDoneChange} />
      </div>
    </section>
  );
});

PlannerSection.propTypes = {
  upcomingExams: PropTypes.arrayOf(examShape).isRequired,
  exam: examShape,
  passedExam: examShape,
  weeklyHours: PropTypes.number.isRequired,
  plan: planShape.isRequired,
  onExamChange: PropTypes.func.isRequired,
  onWeeklyHoursChange: PropTypes.func.isRequired,
  onTopicDoneChange: PropTypes.func.isRequired,
};

PlannerSection.displayName = 'PlannerSection';
