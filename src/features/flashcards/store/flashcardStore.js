import { create } from 'zustand';

import { isCardDue, scheduleCard } from '../utils/schedule';
import { addAnswer, createStudySet, removeLastAnswer } from '../utils/studySet';

import { progressStorage } from './progressStorage';

/** A card can move to another module, so its memory is looked up by card, not by module. */
function readMemories(moduleRefs) {
  const memories = {};
  for (const moduleRef of moduleRefs) {
    for (const [cardId, memory] of Object.entries(progressStorage.readModule(moduleRef))) {
      if (!memories[cardId] || memory.reps > memories[cardId].reps) memories[cardId] = memory;
    }
  }
  return memories;
}

function readProgress() {
  const startedModuleRefs = progressStorage.getModuleRefs();
  return {
    startedModuleRefs,
    memories: readMemories(startedModuleRefs),
    studySet: progressStorage.readStudySet(),
    /** False when the browser refused to store the latest change. */
    isSaved: progressStorage.isPersistent(),
  };
}

function saveMemory(moduleRef, cardId, memory) {
  const memories = progressStorage.readModule(moduleRef);
  if (memory) memories[cardId] = memory;
  else delete memories[cardId];
  progressStorage.writeModule(moduleRef, memories);
}

/**
 * What the student remembers, and the set they are working on, saved in this browser.
 *
 * Storage is the source of truth, and this store is a copy of it for React. Every change reads
 * storage first, so two open tabs never overwrite each other's answers.
 */
export const useFlashcardStore = create((set, get) => {
  const reload = () => set(readProgress());

  /** The saved set, only if it is still at the turn the student was looking at. */
  const getSetAt = ({ setId, turn }) => {
    const studySet = progressStorage.readStudySet();
    return studySet?.id === setId && studySet.turn === turn ? studySet : null;
  };

  return {
    ...readProgress(),

    /** Reads storage again, after another tab changed it. */
    reload,

    startSet(cards) {
      if (cards.length === 0) return;
      progressStorage.writeStudySet(createStudySet(`${Date.now()}-${Math.random()}`, cards));
      reload();
    },

    /**
     * Saves an answer. It names the turn it belongs to, so a double tap, a late swipe or
     * another tab can never grade a card that the student has not answered.
     *
     * Dates change only when the card is new or due. Repeats within a set and extra practice
     * would otherwise make a card look better known than it is.
     */
    answerCard({ setId, turn, card, grade, today, examDay }) {
      const studySet = getSetAt({ setId, turn });
      if (studySet) {
        const { id: cardId, moduleRef, version } = card;
        const previous =
          progressStorage.readModule(moduleRef)[cardId] ?? get().memories[cardId] ?? null;
        const isScheduled = !previous || isCardDue(previous, { version, today, examDay });

        // The memory goes first. If the tab closes between the two, the card is only asked again.
        if (isScheduled) {
          const memory = scheduleCard({ memory: previous, version, grade, today, examDay });
          saveMemory(moduleRef, cardId, memory);
        }
        progressStorage.writeStudySet(
          addAnswer(studySet, { cardId, moduleRef, grade, isScheduled, previous })
        );
      }
      reload();
    },

    undoAnswer({ setId, turn }) {
      const studySet = getSetAt({ setId, turn });
      const answer = studySet?.answers.at(-1);
      if (answer) {
        if (answer.isScheduled) saveMemory(answer.moduleRef, answer.cardId, answer.previous);
        progressStorage.writeStudySet(removeLastAnswer(studySet));
      }
      reload();
    },

    leaveSet() {
      progressStorage.writeStudySet(null);
      reload();
    },
  };
});
