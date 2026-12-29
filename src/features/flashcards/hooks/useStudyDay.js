import { useMemo } from 'react';

import { useChosenExam } from '@/features/study-guide';
import { useToday } from '@/hooks/useToday';

/** The two dates that decide when a card is due. */
export function useStudyDay() {
  const today = useToday();
  const examDay = useChosenExam()?.startDay ?? null;
  return useMemo(() => ({ today, examDay }), [today, examDay]);
}
