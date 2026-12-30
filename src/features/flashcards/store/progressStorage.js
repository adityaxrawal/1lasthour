import { createSafeStorage } from '@/lib/safeStorage';

import { sanitizeMemories, sanitizeStudySet } from './sanitize';

/** Each module is saved on its own, so a save stays small however many modules are studied. */
export const MODULE_KEY_PREFIX = '1lasthour-flashcards:';
export const STUDY_SET_KEY = '1lasthour-flashcards-set';

const storage = createSafeStorage();

function readJson(name) {
  try {
    return JSON.parse(storage.getItem(name));
  } catch {
    return null;
  }
}

export const isProgressKey = (name) => name === STUDY_SET_KEY || name.startsWith(MODULE_KEY_PREFIX);

export const progressStorage = {
  readModule: (moduleRef) => sanitizeMemories(readJson(MODULE_KEY_PREFIX + moduleRef)),

  writeModule(moduleRef, memories) {
    const name = MODULE_KEY_PREFIX + moduleRef;
    if (Object.keys(memories).length > 0) storage.setItem(name, JSON.stringify(memories));
    else storage.removeItem(name);
  },

  getModuleRefs: () =>
    storage
      .getNames(MODULE_KEY_PREFIX)
      .map((name) => name.slice(MODULE_KEY_PREFIX.length))
      .sort(),

  readStudySet: () => sanitizeStudySet(readJson(STUDY_SET_KEY)),

  writeStudySet(studySet) {
    if (studySet) storage.setItem(STUDY_SET_KEY, JSON.stringify(studySet));
    else storage.removeItem(STUDY_SET_KEY);
  },

  isPersistent: storage.isPersistent,
};
