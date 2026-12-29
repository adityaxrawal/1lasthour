import { useMemo } from 'react';

import { useToday } from '@/hooks/useToday';

import { LEVEL_1_EXAMS } from '../constants/studyPlanConstants';
import { useStudyGuideStore } from '../store/studyGuideStore';
import { createStudyPlan, getUpcomingExams, selectExam } from '../utils/studyPlan';

/**
 * The student's current plan, worked out from saved progress and today's date.
 * Nothing derived is stored, so the plan can never disagree with its inputs.
 */
export function useStudyPlan() {
  const today = useToday();
  const savedExamId = useStudyGuideStore((state) => state.examId);
  const weeklyHours = useStudyGuideStore((state) => state.weeklyHours);
  const completedTopicIds = useStudyGuideStore((state) => state.completedTopicIds);

  return useMemo(() => {
    const upcomingExams = getUpcomingExams(LEVEL_1_EXAMS, today);
    const exam = selectExam(upcomingExams, savedExamId, today);
    const passedExam =
      savedExamId && exam?.id !== savedExamId
        ? LEVEL_1_EXAMS.find(({ id }) => id === savedExamId)
        : null;

    return {
      upcomingExams,
      exam,
      passedExam: passedExam ?? null,
      weeklyHours,
      plan: createStudyPlan({ today, exam, weeklyHours, completedTopicIds }),
    };
  }, [today, savedExamId, weeklyHours, completedTopicIds]);
}
