import { createSafeStorage } from '@/lib/safeStorage';

import { THEME_CONSTANTS } from './themeConstants';

// Browsers that block storage throw on every use, which would take the whole site down.
const storage = createSafeStorage();

export const saveThemeToStorage = (theme) => {
  storage.setItem(THEME_CONSTANTS.STORAGE_KEY, theme);
};

export const getSavedThemeFromStorage = () => storage.getItem(THEME_CONSTANTS.STORAGE_KEY);
