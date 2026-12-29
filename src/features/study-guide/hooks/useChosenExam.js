import { useToday } from '@/hooks/useToday';

import { LEVEL_1_EXAMS } from '../constants/studyPlanConstants';
import { useStudyGuideStore } from '../store/studyGuideStore';
import { getUpcomingExams } from '../utils/studyPlan';

import { useStudyGuideSync } from './useStudyGuideSync';

/**
 * The exam that the student picked in the study guide, or null when they have not picked one
 * or it has started.
 * @returns {{ id: string, label: string, startDay: number } | null}
 */
export function useChosenExam() {
  useStudyGuideSync();
  const today = useToday();
  const examId = useStudyGuideStore((state) => state.examId);
  return getUpcomingExams(LEVEL_1_EXAMS, today).find((exam) => exam.id === examId) ?? null;
}
