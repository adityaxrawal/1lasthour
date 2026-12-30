import {
  COMFORTABLE_PREP_DAYS,
  FINAL_REVIEW_DAYS,
  PRACTICE_HOURS,
  STUDY_TOPICS,
  WEEKLY_HOURS,
  WEEKLY_RHYTHM,
} from '../constants/studyPlanConstants';

export const PLAN_STATUS = {
  ON_TRACK: 'onTrack',
  ALMOST: 'almost',
  TIGHT: 'tight',
  VERY_TIGHT: 'veryTight',
  FINAL_WEEK: 'finalWeek',
};

/** Share of the needed hours that still counts as nearly enough. */
const ALMOST_RATIO = 0.75;

const sumHours = (topics) => topics.reduce((total, topic) => total + topic.hours, 0);

/**
 * Exams that have not started yet, soonest first.
 */
export function getUpcomingExams(exams, today) {
  return exams.filter((exam) => exam.startDay > today).sort((a, b) => a.startDay - b.startDay);
}

/**
 * The saved exam if it is still ahead. Otherwise the first exam with a comfortable amount of
 * time to prepare, or the last one available. Null when no exam is left.
 */
export function selectExam(upcomingExams, savedExamId, today) {
  return (
    upcomingExams.find((exam) => exam.id === savedExamId) ??
    upcomingExams.find((exam) => exam.startDay - today >= COMFORTABLE_PREP_DAYS) ??
    upcomingExams.at(-1) ??
    null
  );
}

function getStatusLevel({ daysLeft, weeklyHours, availableHours, requiredHours, neededHours }) {
  if (daysLeft <= FINAL_REVIEW_DAYS) return PLAN_STATUS.FINAL_WEEK;
  if (availableHours >= requiredHours) return PLAN_STATUS.ON_TRACK;
  if (neededHours > WEEKLY_HOURS.max) return PLAN_STATUS.VERY_TIGHT;
  return weeklyHours / neededHours >= ALMOST_RATIO ? PLAN_STATUS.ALMOST : PLAN_STATUS.TIGHT;
}

function getStatus({ daysLeft, weeklyHours, learningHours }) {
  const requiredHours = learningHours + PRACTICE_HOURS;
  const availableHours = Math.floor((daysLeft * weeklyHours) / 7);
  const neededHours = Math.ceil((requiredHours * 7) / daysLeft);

  return {
    level: getStatusLevel({ daysLeft, weeklyHours, availableHours, requiredHours, neededHours }),
    availableHours,
    requiredHours,
    neededHours,
  };
}

/**
 * Splits the days before the exam into phases, in proportion to the hours each one needs.
 * A phase is left out when no days remain for it.
 */
function getPhases({ today, exam, weeklyHours, learningHours }) {
  const daysLeft = exam.startDay - today;
  const finalDays = Math.min(FINAL_REVIEW_DAYS, daysLeft);
  const finalStart = exam.startDay - finalDays;
  const final = { start: finalStart, end: exam.startDay };
  if (finalStart === today) return { final };

  const lastDayBeforeFinal = finalStart - 1;
  if (learningHours === 0) return { practise: { start: today, end: lastDayBeforeFinal }, final };

  const practiceHours = PRACTICE_HOURS - (weeklyHours * finalDays) / 7;
  const learningShare = learningHours / (learningHours + practiceHours);
  const learningDays = Math.max(1, Math.round((finalStart - today) * learningShare));
  const learn = { start: today, end: today + learningDays - 1 };
  if (learn.end >= lastDayBeforeFinal) return { learn, final };

  return { learn, practise: { start: learn.end + 1, end: lastDayBeforeFinal }, final };
}

/** Spreads the learning phase over unfinished topics, by hours. */
function scheduleTopics({ completedIds, learn, learningHours }) {
  const learningDays = learn ? learn.end - learn.start + 1 : 0;
  let hoursSoFar = 0;

  return STUDY_TOPICS.map((topic) => {
    const isDone = completedIds.has(topic.id);
    if (isDone || !learn) return { ...topic, isDone, finishBy: null };

    hoursSoFar += topic.hours;
    const daysSoFar = Math.max(1, Math.round((learningDays * hoursSoFar) / learningHours));
    return { ...topic, isDone, finishBy: learn.start + daysSoFar - 1 };
  });
}

/**
 * Builds the whole study plan. Pure, so the same inputs always give the same plan.
 *
 * @param {Object} input
 * @param {number} input.today - Calendar day
 * @param {{ startDay: number } | null} input.exam - Null when no exam dates are available
 * @param {number} input.weeklyHours
 * @param {string[]} input.completedTopicIds
 */
export function createStudyPlan({ today, exam, weeklyHours, completedTopicIds }) {
  const completedIds = new Set(completedTopicIds);
  const learningHours = sumHours(STUDY_TOPICS.filter((topic) => !completedIds.has(topic.id)));
  const phases = exam ? getPhases({ today, exam, weeklyHours, learningHours }) : {};
  const topics = scheduleTopics({ completedIds, learn: phases.learn, learningHours });
  const daysLeft = exam ? exam.startDay - today : null;

  return {
    daysLeft,
    status: exam ? getStatus({ daysLeft, weeklyHours, learningHours }) : null,
    phases,
    topics,
    nextTopic: topics.find((topic) => !topic.isDone) ?? null,
    doneCount: topics.filter((topic) => topic.isDone).length,
  };
}

/** Shares a week's hours over its days, in minutes. */
export function getWeekSchedule(weeklyHours) {
  return WEEKLY_RHYTHM.map((day) => ({
    ...day,
    minutes: Math.round((day.share * weeklyHours * 60) / 100),
  }));
}
