import { describe, expect, it } from 'vitest';

import { getGradeOptions } from '../utils/gradeOptions';

import { DAY, makeCard, makeMemory, makeTrap } from './fixtures';

const getOptions = (input) =>
  getGradeOptions({ card: makeCard('a'), memory: null, misses: 0, ...DAY, ...input });
const getLabels = (input) => getOptions(input).map((option) => option.label);

describe('getGradeOptions', () => {
  it('offers three verdicts on a card recalled unaided', () => {
    expect(getLabels({ isHintUsed: false })).toEqual(['Forgot it', 'Took effort', 'Knew it']);
  });

  it('does not offer "Knew it" after a hint', () => {
    expect(getLabels({ isHintUsed: true })).toEqual(['Forgot it', 'Took effort']);
  });

  it('marks a trap from the choice that was made', () => {
    const card = makeTrap('t');
    expect(getLabels({ card, isCorrect: false })).toEqual(['Show me again']);
    expect(getLabels({ card, isCorrect: true })).toEqual(['Took effort', 'Knew it']);
  });

  it('says when each answer brings the card back', () => {
    expect(getOptions({})[0].when).toBe('in this set');
    expect(getOptions({ misses: 2 })[0].when).toBe('tomorrow');
  });

  it('keeps the planned day when a fresh card is only practised', () => {
    const whens = getOptions({ memory: makeMemory(), misses: 2 }).map((option) => option.when);
    expect(whens).toEqual(['in 5 days', 'in 5 days', 'in 5 days']);
  });
});
