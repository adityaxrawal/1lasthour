import React from 'react';

import { ROUTES } from '@/config/routes';
import { StudyCard } from '@features/flashcards/components/StudyCard';
import { StudyTopBar } from '@features/flashcards/components/StudyTopBar';
import { useFlashcardModules } from '@features/flashcards/hooks/flashcardQueries';
import { useKeyboardShortcuts } from '@features/flashcards/hooks/useKeyboardShortcuts';
import { useStudyDay } from '@features/flashcards/hooks/useStudyDay';
import { useFlashcardStore } from '@features/flashcards/store/flashcardStore';
import { getGradeOptions } from '@features/flashcards/utils/gradeOptions';

import { sessionShape } from './propTypes';

/** The card the student is on, with their place in the set. */
export function ActiveSet({ session: { studySet, cardsById, progress } }) {
  const day = useStudyDay();
  const memories = useFlashcardStore((state) => state.memories);
  const answerCard = useFlashcardStore((state) => state.answerCard);
  const undoAnswer = useFlashcardStore((state) => state.undoAnswer);
  const { data: modules } = useFlashcardModules();

  const { id: setId, turn } = studySet;
  const card = cardsById.get(progress.currentId);
  const canUndo = studySet.answers.length > 0;
  const undo = () => undoAnswer({ setId, turn });

  useKeyboardShortcuts((key) => {
    if (key !== 'u' || !canUndo) return false;
    undo();
    return true;
  });

  return (
    <>
      <StudyTopBar
        exitPath={ROUTES.FLASHCARDS}
        doneCount={progress.doneCount}
        total={progress.total}
        onUndo={canUndo ? undo : null}
      />
      <main className="flex flex-1 flex-col">
        <StudyCard
          key={`${setId}:${turn}`}
          card={card}
          moduleTitle={
            modules?.find((module) => module.moduleRef === card.moduleRef)?.moduleTitle ?? ''
          }
          remainingCount={progress.remainingCount}
          missCount={progress.missesById[card.id] ?? 0}
          getOptions={(answer) =>
            getGradeOptions({
              ...answer,
              ...day,
              card,
              memory: memories[card.id] ?? null,
              misses: progress.missesById[card.id] ?? 0,
            })
          }
          onGrade={(grade) => answerCard({ setId, turn, card, grade, ...day })}
        />
      </main>
    </>
  );
}

ActiveSet.propTypes = { session: sessionShape.isRequired };
