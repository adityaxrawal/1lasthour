/**
 * Route Constants
 *
 * Centralized route path definitions for the application.
 * Use these constants instead of hardcoding paths.
 */

export const ROUTES = {
  HOME: '/',
  DASHBOARD: '/dashboard',
  THEME_DEMO: '/theme-demo',
  STUDY_GUIDE: '/study-guide',
  FLASHCARDS: '/flashcards',
  FLASHCARDS_STUDY: '/flashcards/study',

  // CFA Routes
  CFA: '/cfa',
  CFA_LEVEL_1: '/cfa/level-1',
  CFA_TOPIC: '/cfa/level-1/:topicId',
  CFA_MODULE: '/cfa/level-1/:topicId/:moduleId',
};

/**
 * Build a CFA topic URL
 * @param {string} topicId
 * @returns {string}
 */
export function cfaTopicPath(topicId) {
  return `/cfa/level-1/${topicId}`;
}

/**
 * Build a CFA module URL
 * @param {string} topicId
 * @param {string} moduleId
 * @returns {string}
 */
export function cfaModulePath(topicId, moduleId) {
  return `/cfa/level-1/${topicId}/${moduleId}`;
}

/** Search parameters of a module page. */
export const MODULE_PARAMS = {
  /** `?los=…` opens that learning outcome. */
  LOS: 'los',
  /** `?view=flashcards` opens the module's flashcards instead of its notes. */
  VIEW: 'view',
};
export const MODULE_VIEW_FLASHCARDS = 'flashcards';

/**
 * Build a link to one learning outcome in a module's notes
 * @param {string} topicId
 * @param {string} moduleId
 * @param {string} losId
 * @returns {string}
 */
export function cfaNotesPath(topicId, moduleId, losId) {
  const params = new URLSearchParams({ [MODULE_PARAMS.LOS]: losId });
  return `${cfaModulePath(topicId, moduleId)}?${params}`;
}

/**
 * Build a link to a module's flashcards
 * @param {string} topicId
 * @param {string} moduleId
 * @returns {string}
 */
export function cfaModuleFlashcardsPath(topicId, moduleId) {
  const params = new URLSearchParams({ [MODULE_PARAMS.VIEW]: MODULE_VIEW_FLASHCARDS });
  return `${cfaModulePath(topicId, moduleId)}?${params}`;
}
