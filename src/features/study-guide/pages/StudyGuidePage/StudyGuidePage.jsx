import React, { memo, useCallback } from 'react';

import { GlobalHeader } from '@/components/layout/GlobalHeader';
import { Footer } from '@/features/landing/components';
import { LANDING_NAV_LINKS } from '@/features/landing/constants/landingConstants';
import { useStudyGuideSync } from '@features/study-guide/hooks/useStudyGuideSync';
import { useStudyPlan } from '@features/study-guide/hooks/useStudyPlan';
import { useStudyGuideStore } from '@features/study-guide/store/studyGuideStore';

import { LastHourSection } from './components/LastHourSection';
import { PhasesSection } from './components/PhasesSection';
import { PlannerSection } from './components/PlannerSection';
import { StartStudyingSection } from './components/StartStudyingSection';
import { StuckSection } from './components/StuckSection';
import { TopicOrderSection } from './components/TopicOrderSection';
import { WeekSection } from './components/WeekSection';

const StudyGuidePage = memo(function StudyGuidePage() {
  useStudyGuideSync();
  const { upcomingExams, exam, passedExam, weeklyHours, plan } = useStudyPlan();
  const isSaved = useStudyGuideStore((state) => state.isSaved);
  const selectExam = useStudyGuideStore((state) => state.selectExam);
  const setWeeklyHours = useStudyGuideStore((state) => state.setWeeklyHours);
  const setTopicDone = useStudyGuideStore((state) => state.setTopicDone);

  const scrollTo = useCallback((id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen bg-bg font-sans text-ink">
      <GlobalHeader navLinks={LANDING_NAV_LINKS} onScrollTo={scrollTo} />

      <main className="pt-16">
        <PlannerSection
          upcomingExams={upcomingExams}
          exam={exam}
          passedExam={passedExam}
          weeklyHours={weeklyHours}
          plan={plan}
          onExamChange={selectExam}
          onWeeklyHoursChange={setWeeklyHours}
          onTopicDoneChange={setTopicDone}
        />
        {exam && <PhasesSection phases={plan.phases} />}
        <TopicOrderSection
          topics={plan.topics}
          nextTopicId={plan.nextTopic?.id}
          doneCount={plan.doneCount}
          isSaved={isSaved}
          onTopicDoneChange={setTopicDone}
        />
        <WeekSection weeklyHours={weeklyHours} />
        <StuckSection />
        <LastHourSection />
        <StartStudyingSection />
      </main>

      <Footer />
    </div>
  );
});

StudyGuidePage.displayName = 'StudyGuidePage';

export { StudyGuidePage };
