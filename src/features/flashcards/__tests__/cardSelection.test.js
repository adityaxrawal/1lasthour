import { describe, expect, it } from 'vitest';

import { CARD_KIND, MAX_SET_SIZE, NEW_CARDS_PER_DAY } from '../constants/flashcardConstants';
import {
  getNextStudyDay,
  selectLastHourCards,
  selectModuleCards,
  selectTodayCards,
} from '../utils/cardSelection';

import { DAY, makeCard, makeMemory, makeTrap, TODAY } from './fixtures';

const makeCards = (count, prefix = 'c', overrides) =>
  Array.from({ length: count }, (_, i) => makeCard(`${prefix}${i}`, overrides));
const getIds = (cards) => cards.map((card) => card.id);
const due = (overrides) => makeMemory({ dueDay: TODAY, ...overrides });

describe('selectTodayCards', () => {
  it('puts cards nearest to being forgotten first, then new ones', () => {
    const memories = { strong: due({ stability: 90 }), weak: due({ stability: 2 }) };
    const cards = [makeCard('new'), makeCard('strong'), makeCard('weak')];
    expect(getIds(selectTodayCards(cards, memories, DAY))).toEqual(['weak', 'strong', 'new']);
  });

  it('counts new cards already started today towards the daily limit', () => {
    const memories = Object.fromEntries(
      ['x', 'y', 'z'].map((id) => [id, makeMemory({ firstDay: TODAY, lastDay: TODAY })])
    );
    expect(selectTodayCards(makeCards(30), memories, DAY)).toHaveLength(NEW_CARDS_PER_DAY - 3);
  });

  it('mixes modules', () => {
    const cards = [
      ...makeCards(2, 'a', { moduleRef: 'a' }),
      ...makeCards(3, 'b', { moduleRef: 'b' }),
    ];
    expect(getIds(selectTodayCards(cards, {}, DAY))).toEqual(['a0', 'b0', 'a1', 'b1', 'b2']);
  });

  it('keeps a set to a size that can be finished after months away', () => {
    const cards = makeCards(400);
    const memories = Object.fromEntries(cards.map((card) => [card.id, due()]));
    expect(selectTodayCards(cards, memories, DAY)).toHaveLength(MAX_SET_SIZE);
  });

  it('is empty when there are no cards', () => {
    expect(selectTodayCards([], {}, DAY)).toEqual([]);
  });
});

describe('selectModuleCards', () => {
  it('offers due and new cards', () => {
    const { cards, isPractice } = selectModuleCards(makeCards(12), { c5: due() }, DAY);
    expect(cards).toHaveLength(NEW_CARDS_PER_DAY + 1);
    expect(cards[0].id).toBe('c5');
    expect(isPractice).toBe(false);
  });

  it('offers practice when every card is fresh', () => {
    const memories = { c0: makeMemory(), c1: makeMemory() };
    const { cards, isPractice } = selectModuleCards(makeCards(2), memories, DAY);
    expect(cards).toHaveLength(2);
    expect(isPractice).toBe(true);
  });
});

describe('selectLastHourCards', () => {
  it('takes only studied formulas and traps, most forgotten first', () => {
    const cards = [
      makeCard('recall'),
      makeTrap('trap'),
      makeCard('formula', { kind: CARD_KIND.FORMULA }),
      makeTrap('unseen'),
    ];
    const memories = {
      recall: makeMemory({ lapses: 9 }),
      trap: makeMemory(),
      formula: makeMemory({ lapses: 3 }),
    };
    expect(getIds(selectLastHourCards(cards, memories, DAY))).toEqual(['formula', 'trap']);
  });
});

describe('getNextStudyDay', () => {
  it('is the soonest due day, and never today', () => {
    const cards = makeCards(2);
    const memories = { c0: makeMemory({ dueDay: TODAY + 8 }), c1: makeMemory() };
    expect(getNextStudyDay(cards, memories, DAY)).toBe(TODAY + 5);
    expect(getNextStudyDay(cards, { ...memories, c1: due() }, DAY)).toBe(TODAY + 1);
  });

  it('is tomorrow while new cards are waiting, and null with no cards', () => {
    expect(getNextStudyDay(makeCards(2), { c0: makeMemory() }, DAY)).toBe(TODAY + 1);
    expect(getNextStudyDay([], {}, DAY)).toBeNull();
  });
});
