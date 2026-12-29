import { createBatchLoader } from '@/lib/createBatchLoader';
import { signedFetch } from '@/lib/signedFetch';

import { FLASHCARD_LEVEL, MAX_MODULES_PER_REQUEST } from '../constants/flashcardConstants';
import { toModuleRef } from '../utils/moduleRef';

import { parseCard } from './parseCard';

const getList = ({ data } = {}) => {
  if (!Array.isArray(data)) throw new Error('Unexpected flashcards response');
  return data;
};

async function fetchCards(moduleRefs) {
  const response = await signedFetch(
    `/api/v1/flashcards?level=${FLASHCARD_LEVEL}&modules=${moduleRefs.join(',')}`
  );
  return new Map(
    getList(response).map(({ topicId, moduleId, cards }) => [
      toModuleRef(topicId, moduleId),
      cards.map(parseCard).filter(Boolean),
    ])
  );
}

export const flashcardsApi = {
  /** Modules that have flashcards, in study order. */
  getModules: async () => {
    const response = await signedFetch(`/api/v1/flashcards/modules?level=${FLASHCARD_LEVEL}`);
    return getList(response).map((module) => ({
      ...module,
      moduleRef: toModuleRef(module.topicId, module.moduleId),
    }));
  },

  /** One module's cards. Modules asked for together share a request. */
  getModuleCards: createBatchLoader(fetchCards, MAX_MODULES_PER_REQUEST),
};
