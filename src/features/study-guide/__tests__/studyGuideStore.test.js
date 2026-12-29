import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { STUDY_TOPICS } from '../constants/studyPlanConstants';

const STORAGE_KEY = '1lasthour-study-guide';
const [FIRST, SECOND] = STUDY_TOPICS.map((topic) => topic.id);

/** Loads a separate copy of the store, as a new tab or a later visit would. */
async function openTab() {
  vi.resetModules();
  const { useStudyGuideStore } = await import('../store/studyGuideStore');
  return useStudyGuideStore;
}

const readSaved = () => JSON.parse(localStorage.getItem(STORAGE_KEY)).state;
const save = (state, version = 1) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, version }));

describe('studyGuideStore', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('brings everything back on a later visit', async () => {
    const visit = await openTab();
    visit.getState().selectExam('2027-08');
    visit.getState().setWeeklyHours(25);
    visit.getState().setTopicDone(FIRST, true);

    const laterVisit = await openTab();
    expect(laterVisit.getState()).toMatchObject({
      examId: '2027-08',
      weeklyHours: 25,
      completedTopicIds: [FIRST],
    });
  });

  it('keeps ticks made in two tabs at the same time', async () => {
    const tabA = await openTab();
    const tabB = await openTab();

    // No storage event has been delivered between these, so each tab holds an old copy.
    tabA.getState().setTopicDone(FIRST, true);
    tabB.getState().setTopicDone(SECOND, true);
    tabA.getState().setWeeklyHours(30);

    expect(readSaved()).toMatchObject({ weeklyHours: 30, completedTopicIds: [FIRST, SECOND] });
  });

  it('is unaffected by the same tick arriving twice, and can undo it', async () => {
    const store = await openTab();
    store.getState().setTopicDone(FIRST, true);
    store.getState().setTopicDone(FIRST, true);
    expect(store.getState().completedTopicIds).toEqual([FIRST]);

    store.getState().setTopicDone(FIRST, false);
    expect(store.getState().completedTopicIds).toEqual([]);
  });

  it('repairs damaged fields without losing the good ones', async () => {
    save({
      examId: '1999-06',
      weeklyHours: 'lots',
      completedTopicIds: [SECOND, 'gone', SECOND, FIRST],
    });
    const store = await openTab();
    expect(store.getState()).toMatchObject({
      examId: null,
      weeklyHours: 15,
      completedTopicIds: [FIRST, SECOND],
    });
  });

  it.each([
    [2, 5],
    [22, 20],
    [23, 25],
    [900, 40],
  ])('turns %i weekly hours into %i', async (input, expected) => {
    const store = await openTab();
    store.getState().setWeeklyHours(input);
    expect(store.getState().weeklyHours).toBe(expected);
  });

  it.each(['not json', 'null', '[]', '{"state":null,"version":1}'])(
    'starts fresh and stays usable when storage holds %s',
    async (raw) => {
      localStorage.setItem(STORAGE_KEY, raw);
      const store = await openTab();
      expect(store.getState().completedTopicIds).toEqual([]);

      store.getState().setTopicDone(FIRST, true);
      expect(readSaved().completedTopicIds).toEqual([FIRST]);
    }
  );

  it('keeps progress saved by a different version', async () => {
    save({ weeklyHours: 20, completedTopicIds: [FIRST] }, 7);
    const store = await openTab();
    expect(store.getState()).toMatchObject({ weeklyHours: 20, completedTopicIds: [FIRST] });
  });

  it('keeps working and says so when the browser refuses to save', async () => {
    const store = await openTab();
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    store.getState().setTopicDone(FIRST, true);
    store.getState().setTopicDone(SECOND, true);
    expect(store.getState()).toMatchObject({
      isSaved: false,
      completedTopicIds: [FIRST, SECOND],
    });

    setItem.mockRestore();
    store.getState().setWeeklyHours(20);
    expect(store.getState().isSaved).toBe(true);
    expect(readSaved().completedTopicIds).toEqual([FIRST, SECOND]);
  });
});
