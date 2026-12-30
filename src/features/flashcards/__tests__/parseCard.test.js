import { describe, expect, it } from 'vitest';

import { parseCard } from '../api/parseCard';

import { makeCard, makeTrap } from './fixtures';

describe('parseCard', () => {
  it('accepts a good card and names its module', () => {
    expect(parseCard(makeCard('a', { moduleRef: undefined }))).toEqual(makeCard('a'));
  });

  it('fills in optional parts', () => {
    const raw = { ...makeCard('a'), hint: ' ', latex: undefined, losId: null, version: 'x' };
    expect(parseCard(raw)).toMatchObject({ hint: null, latex: null, losId: '', version: 1 });
  });

  it.each([
    ['nothing', null],
    ['an unknown kind', { ...makeCard('a'), kind: 'essay' }],
    ['a missing answer', { ...makeCard('a'), answer: '' }],
    ['a trap with no choices', { ...makeTrap('a'), choices: null }],
    ['a trap with no right choice', { ...makeTrap('a'), choices: [{ text: 'x' }, { text: 'y' }] }],
    [
      'a trap with two right choices',
      {
        ...makeTrap('a'),
        choices: [
          { text: 'x', isCorrect: true },
          { text: 'y', isCorrect: true },
        ],
      },
    ],
  ])('drops %s', (_name, raw) => {
    expect(parseCard(raw)).toBeNull();
  });
});
