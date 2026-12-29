import { LEVEL_1_EXAMS, STUDY_TOPICS, WEEKLY_HOURS } from '../constants/studyPlanConstants';

const EXAM_IDS = new Set(LEVEL_1_EXAMS.map((exam) => exam.id));

/** Keeps weekly hours on a step the slider can show. */
export function normalizeWeeklyHours(value) {
  if (!Number.isFinite(value)) return WEEKLY_HOURS.default;
  const stepped = Math.round(value / WEEKLY_HOURS.step) * WEEKLY_HOURS.step;
  return Math.min(WEEKLY_HOURS.max, Math.max(WEEKLY_HOURS.min, stepped));
}

/** Drops repeats and topics that no longer exist, and keeps study order. */
export function normalizeTopicIds(value) {
  const savedIds = new Set(Array.isArray(value) ? value : []);
  return STUDY_TOPICS.filter((topic) => savedIds.has(topic.id)).map((topic) => topic.id);
}

/**
 * Turns whatever was in storage into valid progress. Saved data can be from an older release,
 * edited by hand or damaged, so every field is checked on its own.
 */
export function sanitizeProgress(value) {
  return {
    examId: EXAM_IDS.has(value?.examId) ? value.examId : null,
    weeklyHours: normalizeWeeklyHours(value?.weeklyHours),
    completedTopicIds: normalizeTopicIds(value?.completedTopicIds),
  };
}
