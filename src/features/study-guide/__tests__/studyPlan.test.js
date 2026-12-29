import { describe, expect, it } from 'vitest';

import { toCalendarDay } from '@/utils/calendarDay';

import {
  LEVEL_1_EXAMS,
  PRACTICE_HOURS,
  STUDY_TOPICS,
  WEEKLY_HOURS,
  WEEKLY_RHYTHM,
} from '../constants/studyPlanConstants';
import {
  formatDayRange,
  formatDuration,
  getCountdown,
  getStatusMessage,
} from '../utils/planMessages';
import {
  createStudyPlan,
  getUpcomingExams,
  getWeekSchedule,
  PLAN_STATUS,
  selectExam,
} from '../utils/studyPlan';

const TODAY = toCalendarDay(2026, 12, 29);
const ALL_IDS = STUDY_TOPICS.map((topic) => topic.id);

const planFor = ({ daysLeft = 133, weeklyHours = 15, completedTopicIds = [] } = {}) =>
  createStudyPlan({
    today: TODAY,
    exam: { startDay: TODAY + daysLeft },
    weeklyHours,
    completedTopicIds,
  });

const levelFor = (input) => planFor(input).status.level;

describe('plan data', () => {
  it('adds up to the 300 hours the page promises', () => {
    const topicHours = STUDY_TOPICS.reduce((total, topic) => total + topic.hours, 0);
    expect(topicHours + PRACTICE_HOURS).toBe(300);
  });

  it('shares out exactly 100% of the week', () => {
    expect(WEEKLY_RHYTHM.reduce((total, day) => total + day.share, 0)).toBe(100);
  });
});

describe('choosing an exam', () => {
  it('hides an exam from the day it starts', () => {
    const feb = LEVEL_1_EXAMS[0];
    expect(getUpcomingExams(LEVEL_1_EXAMS, feb.startDay - 1)).toContain(feb);
    expect(getUpcomingExams(LEVEL_1_EXAMS, feb.startDay)).not.toContain(feb);
  });

  it('keeps a saved exam that is still ahead', () => {
    expect(selectExam(LEVEL_1_EXAMS, '2027-02', TODAY).id).toBe('2027-02');
  });

  it('starts new students on the first exam with enough time to prepare', () => {
    expect(selectExam(LEVEL_1_EXAMS, null, TODAY).id).toBe('2027-05');
  });

  it('falls back to the last exam when all are close, and to null when none are left', () => {
    const nearNov = toCalendarDay(2027, 11, 1);
    expect(selectExam(getUpcomingExams(LEVEL_1_EXAMS, nearNov), '2027-02', nearNov).id).toBe(
      '2027-11'
    );
    expect(selectExam([], '2027-11', nearNov)).toBeNull();
  });
});

describe('createStudyPlan', () => {
  it('never gives overlapping, reversed or missing days, for any amount of time left', () => {
    const doneCounts = [0, 1, 9, 10];
    const hours = [WEEKLY_HOURS.min, WEEKLY_HOURS.default, WEEKLY_HOURS.max];

    for (let daysLeft = 1; daysLeft <= 330; daysLeft += 1) {
      for (const weeklyHours of hours) {
        for (const doneCount of doneCounts) {
          const completedTopicIds = ALL_IDS.slice(0, doneCount);
          const { phases, topics } = planFor({ daysLeft, weeklyHours, completedTopicIds });
          const ranges = [phases.learn, phases.practise, phases.final].filter(Boolean);

          let expectedStart = TODAY;
          for (const range of ranges) {
            expect(range.start).toBe(expectedStart);
            expect(range.end).toBeGreaterThanOrEqual(range.start);
            expectedStart = range.end + 1;
          }
          expect(ranges.at(-1).end).toBe(TODAY + daysLeft);

          const dates = topics.map((topic) => topic.finishBy).filter((day) => day !== null);
          expect(dates).toEqual([...dates].sort((a, b) => a - b));
          if (dates.length > 0) {
            expect(dates[0]).toBeGreaterThanOrEqual(TODAY);
            expect(dates.at(-1)).toBe(phases.learn.end);
          }
        }
      }
    }
  });

  it('moves on to the first unfinished topic and gives finished ones no date', () => {
    const plan = planFor({ completedTopicIds: [ALL_IDS[0], ALL_IDS[2]] });
    expect(plan.nextTopic.id).toBe(ALL_IDS[1]);
    expect(plan.doneCount).toBe(2);
    expect(plan.topics[0]).toMatchObject({ isDone: true, finishBy: null });
  });

  it('skips the learning phase when every topic is done', () => {
    const plan = planFor({ completedTopicIds: ALL_IDS });
    expect(plan.nextTopic).toBeNull();
    expect(plan.phases.learn).toBeUndefined();
    expect(plan.phases.practise.start).toBe(TODAY);
    expect(plan.status.requiredHours).toBe(PRACTICE_HOURS);
  });

  it('still orders the topics when no exam date is known', () => {
    const plan = createStudyPlan({
      today: TODAY,
      exam: null,
      weeklyHours: 15,
      completedTopicIds: [],
    });
    expect(plan).toMatchObject({ daysLeft: null, status: null, phases: {} });
    expect(plan.nextTopic.finishBy).toBeNull();
  });

  it('judges the time left', () => {
    expect(levelFor({ weeklyHours: 20 })).toBe(PLAN_STATUS.ON_TRACK);
    expect(levelFor({ weeklyHours: 15 })).toBe(PLAN_STATUS.ALMOST);
    expect(levelFor({ weeklyHours: 10 })).toBe(PLAN_STATUS.TIGHT);
    expect(levelFor({ daysLeft: 30 })).toBe(PLAN_STATUS.VERY_TIGHT);
    expect(levelFor({ daysLeft: 7 })).toBe(PLAN_STATUS.FINAL_WEEK);
  });
});

describe('plan messages', () => {
  it('has words for every status', () => {
    for (const level of Object.values(PLAN_STATUS)) {
      const status = { level, availableHours: 285, requiredHours: 300, neededHours: 16 };
      const message = getStatusMessage(status);
      expect(message.label).not.toBe('');
      expect(message.description).not.toMatch(/undefined|NaN/);
    }
  });

  it('counts in weeks, then days, then one day', () => {
    expect(getCountdown(133)).toEqual({ value: 19, unit: 'weeks to go' });
    expect(getCountdown(13)).toEqual({ value: 13, unit: 'days to go' });
    expect(getCountdown(1)).toEqual({ value: 1, unit: 'day to go' });
  });

  it('formats day ranges', () => {
    expect(formatDayRange({ start: TODAY, end: TODAY })).toBe('29\u00a0Dec');
    expect(formatDayRange({ start: TODAY, end: TODAY + 7 })).toBe('29\u00a0Dec to 5\u00a0Jan');
    expect(formatDayRange(undefined)).toBe('No days left for this');
  });

  it('formats durations', () => {
    expect([0, 45, 120, 135].map(formatDuration)).toEqual(['Off', '45m', '2h', '2h 15m']);
  });

  it('spends exactly the chosen hours every week', () => {
    for (let hours = WEEKLY_HOURS.min; hours <= WEEKLY_HOURS.max; hours += WEEKLY_HOURS.step) {
      const minutes = getWeekSchedule(hours).reduce((total, day) => total + day.minutes, 0);
      expect(minutes).toBe(hours * 60);
    }
  });
});
