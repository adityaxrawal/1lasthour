import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('cloudflare:workers', () => ({ DurableObject: class {} }));

import { parseDecks } from '../../scripts/flashcards/schema.js';
import { decksToSql } from '../../scripts/flashcards/toSql.js';
import { createWorkerApp } from '../../src/worker.js';
import { createIsolateCache, flashcardCache } from '../../src/worker/cache.js';
import {
  d1FlashcardsRepository,
  flashcardModulesSchema,
  getFlashcardModules,
} from '../../src/worker/flashcards.js';
import { blockedIpsRepository } from '../../src/worker/repositories.js';
import { watermarkContent } from '../../src/worker/watermark.js';

const readMigration = (name: string) =>
  readFileSync(new URL(`../../migrations/${name}`, import.meta.url), 'utf8');

/** A real SQLite database with the real migrations, behind the part of the D1 API we use. */
function createDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readMigration('0001_init.sql'));
  sqlite.exec(readMigration('0002_flashcards.sql'));
  sqlite.exec(`
    INSERT INTO topics (id, level, title, weight) VALUES ('quant', 1, 'Quant', '10');
    INSERT INTO modules (id, topic_id, number, title) VALUES
      ('rates', 'quant', 1, 'Rates'), ('money', 'quant', 2, 'Money'), ('empty', 'quant', 3, 'Empty');
  `);

  const prepare = vi.fn((sql: string) => {
    let params: SQLInputValue[] = [];
    const statement = {
      bind: (...values: SQLInputValue[]) => {
        params = values;
        return statement;
      },
      all: async () => ({ results: sqlite.prepare(sql).all(...params) }),
      first: async () => sqlite.prepare(sql).get(...params) ?? null,
    };
    return statement;
  });

  return { sqlite, prepare, db: { prepare } as unknown as D1Database };
}

const recallCard = (overrides = {}) => ({
  id: 'fc-one',
  losId: 'los-a',
  kind: 'recall',
  question: "What is the student's first question?",
  answer: 'This one',
  reason: 'Because it comes first.',
  hint: 'Look at the top.',
  version: 1,
  ...overrides,
});

const trapCard = (overrides = {}) => ({
  id: 'fc-trap',
  losId: 'los-a',
  kind: 'trap',
  question: 'The value is closest to:',
  answer: '42.00',
  reason: 'Grow the dividend first.',
  choices: [
    { text: '40.00', isCorrect: false, note: 'Did not grow it' },
    { text: '42.00', isCorrect: true },
    { text: '44.10', isCorrect: false, note: 'Grew it twice' },
  ],
  version: 1,
  ...overrides,
});

const deck = (cards: unknown[], overrides = {}) => ({
  topicId: 'quant',
  moduleId: 'rates',
  curriculumYear: 2027,
  status: 'live',
  cards,
  ...overrides,
});

const parse = (...decks: unknown[]) =>
  parseDecks(decks.map((content, index) => ({ name: `${index}.json`, content })));

describe('deck checks', () => {
  it('accepts a valid deck', () => {
    expect(parse(deck([recallCard(), trapCard()]))[0]?.cards).toHaveLength(2);
  });

  it.each([
    ['a hint that gives the answer away', recallCard({ hint: 'It is this one.' }), /gives the/],
    ['a long question', recallCard({ question: 'word '.repeat(31) }), /over 30 words/],
    ['inline LaTeX', recallCard({ reason: 'Use $x$ here.' }), /must not hold LaTeX/],
    ['a formula card without a formula', recallCard({ kind: 'formula' }), /have latex/],
    ['a gap card without a gap', recallCard({ kind: 'gap' }), /needs a ____/],
    ['a trap without choices', trapCard({ choices: undefined }), /have choices/],
    ['an answer that is not the correct choice', trapCard({ answer: '40.00' }), /must match/],
    ['an unknown field', recallCard({ level: 1 }), /level/i],
  ])('refuses %s', (_name, card, message) => {
    expect(() => parse(deck([card]))).toThrow(message);
  });

  it('refuses number choices out of order and wrong choices without a reason', () => {
    const [low, right, high] = trapCard().choices;
    expect(() => parse(deck([trapCard({ choices: [high, right, low] })]))).toThrow(/must rise/);
    expect(() =>
      parse(deck([trapCard({ choices: [{ text: '40.00', isCorrect: false }, right, high] })])),
    ).toThrow(/needs a note/);
  });

  it('reads minus signs and thousands, so -0.60, 0.60 and 1,000 differ and rise', () => {
    const [low, , high] = trapCard().choices;
    const withAmounts = (...[a, b, c]: string[]) =>
      deck([
        trapCard({
          answer: b,
          choices: [
            { ...low, text: a },
            { text: b, isCorrect: true },
            { ...high, text: c },
          ],
        }),
      ]);
    expect(() => parse(withAmounts('−0.60', '0.60', '1,000'))).not.toThrow();
    expect(() => parse(withAmounts('−0.36', '−0.60', '0.60'))).toThrow(/must rise/);
  });

  it('refuses the same card or module twice, even in different files', () => {
    expect(() => parse(deck([recallCard()]), deck([recallCard()], { moduleId: 'money' }))).toThrow(
      /card fc-one is already in 0.json/,
    );
    expect(() => parse(deck([recallCard()]), deck([trapCard()]))).toThrow(/quant.rates is already/);
  });
});

describe('loading decks', () => {
  const rows = (sqlite: DatabaseSync) =>
    sqlite.prepare('SELECT id, question, version, status FROM flashcards ORDER BY id').all();

  it('gives the same result when run twice, and escapes quotes', () => {
    const { sqlite } = createDatabase();
    const sql = decksToSql(parse(deck([recallCard(), trapCard()])));
    sqlite.exec(sql);
    const first = rows(sqlite);
    sqlite.exec(sql);
    expect(rows(sqlite)).toEqual(first);
    expect(first[0]).toMatchObject({ question: "What is the student's first question?" });
  });

  it('never replaces a newer card with an older file', () => {
    const { sqlite } = createDatabase();
    sqlite.exec(decksToSql(parse(deck([recallCard({ version: 2, question: 'New?' })]))));
    sqlite.exec(decksToSql(parse(deck([recallCard({ version: 1, question: 'Old?' })]))));
    expect(rows(sqlite)).toMatchObject([{ question: 'New?', version: 2 }]);
  });

  it('retires removed cards and leaves other modules alone', () => {
    const { sqlite } = createDatabase();
    const other = deck([recallCard({ id: 'fc-other' })], { moduleId: 'money' });
    sqlite.exec(decksToSql(parse(deck([recallCard(), trapCard()]), other)));
    sqlite.exec(decksToSql(parse(deck([recallCard()]))));
    expect(rows(sqlite)).toMatchObject([
      { id: 'fc-one', status: 'live' },
      { id: 'fc-other', status: 'live' },
      { id: 'fc-trap', status: 'retired' },
    ]);
  });

  it('keeps drafts hidden unless they are loaded for preview', async () => {
    const { sqlite, db } = createDatabase();
    const drafts = parse(deck([recallCard()], { status: 'draft' }));
    sqlite.exec(decksToSql(drafts));
    expect(await d1FlashcardsRepository.findModules(db, 1)).toEqual([]);
    sqlite.exec(decksToSql(drafts, { preview: true }));
    expect(await d1FlashcardsRepository.findModules(db, 1)).toHaveLength(1);
  });
});

describe('reading cards', () => {
  const rates = { topicId: 'quant', moduleId: 'rates' };
  const empty = { topicId: 'quant', moduleId: 'empty' };

  it('parses module lists strictly', () => {
    expect(flashcardModulesSchema.parse('quant.rates,quant.empty,quant.rates')).toEqual([
      rates,
      empty,
    ]);
    const tooMany = Array.from({ length: 21 }, (_, i) => `quant.m${i}`).join(',');
    for (const bad of [undefined, '', 'quant', 'a.b.c', 'a.b,', "a.b'--", 'A.b', tooMany]) {
      expect(flashcardModulesSchema.safeParse(bad).success).toBe(false);
    }
  });

  it('returns modules in the order asked, with parsed choices and empty modules', async () => {
    const { sqlite, db } = createDatabase();
    sqlite.exec(decksToSql(parse(deck([trapCard(), recallCard()]))));
    const [first, second] = await d1FlashcardsRepository.findCards(db, 1, [empty, rates]);
    expect(first).toEqual({ ...empty, cards: [] });
    expect(second?.cards.map((card) => card.id)).toEqual(['fc-trap', 'fc-one']);
    expect(second?.cards[0]?.choices).toHaveLength(3);
    expect(await d1FlashcardsRepository.findCards(db, 2, [rates])).toEqual([
      { ...rates, cards: [] },
    ]);
  });

  it('hides cards of an unpublished module', async () => {
    const { sqlite, db } = createDatabase();
    sqlite.exec(decksToSql(parse(deck([recallCard()]))));
    sqlite.exec("UPDATE modules SET is_published = 0 WHERE id = 'rates'");
    expect((await d1FlashcardsRepository.findCards(db, 1, [rates]))[0]?.cards).toEqual([]);
  });

  it('asks the database only for modules that are not cached', async () => {
    const { db, prepare } = createDatabase();
    const cache = createIsolateCache(10);
    await getFlashcardModules(db, cache, 1, [rates], 60);
    await getFlashcardModules(db, cache, 1, [rates, empty], 60);
    await getFlashcardModules(db, cache, 1, [empty, rates], 60);
    expect(prepare).toHaveBeenCalledTimes(2);
  });

  it('keeps ids, kinds and formulas free of watermark characters', () => {
    const card = { id: 'fc-one', kind: 'recall', latex: 'a + b', losId: 'los-a', version: 1 };
    expect(watermarkContent(card, 'seed-1234')).toEqual(card);
  });
});

describe('flashcard routes', () => {
  const allow = { limit: async () => ({ success: true }) } as unknown as RateLimit;

  const request = (path: string, db: D1Database) =>
    createWorkerApp().fetch(
      new Request(`https://api.test${path}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 Chrome/131.0',
          Accept: 'application/json',
          'Accept-Language': 'en',
          'Accept-Encoding': 'gzip',
          'X-Request-Signature': 'dev-bypass',
        },
      }),
      {
        DB: db,
        RL_GLOBAL: allow,
        RL_SEARCH: allow,
        RL_CFA: allow,
        NODE_ENV: 'development',
        LOG_LEVEL: 'error',
        CORS_ORIGINS: 'http://localhost:1223',
        ALLOWED_ORIGIN: 'http://localhost:1223',
        ALLOW_VERCEL_PREVIEWS: 'false',
        REPLAY_FAIL_MODE: 'open',
        TOKEN_TTL_MS: '30000',
        SESSION_SECRET: 'a'.repeat(64),
        IP_SALT: 'b'.repeat(32),
      } as unknown as Env,
    );

  beforeEach(() => {
    flashcardCache.clear();
    blockedIpsRepository.clearCache();
  });

  it('serves the module list and the cards', async () => {
    const { sqlite, db } = createDatabase();
    sqlite.exec(decksToSql(parse(deck([recallCard(), trapCard()]))));

    const list = await request('/api/v1/flashcards/modules?level=1', db);
    expect(list.status).toBe(200);
    expect(await list.json()).toMatchObject({ data: [{ moduleId: 'rates', cardCount: 2 }] });

    const cards = await request('/api/v1/flashcards?level=1&modules=quant.rates', db);
    expect(cards.status).toBe(200);
    expect(await cards.json()).toMatchObject({
      data: [{ moduleId: 'rates', cards: [{ id: 'fc-one' }, { id: 'fc-trap' }] }],
    });
  });

  it.each([
    '/api/v1/flashcards/modules',
    '/api/v1/flashcards/modules?level=9',
    '/api/v1/flashcards?level=1',
    '/api/v1/flashcards?modules=quant.rates',
    '/api/v1/flashcards?level=1&modules=quant',
  ])('answers 400 for %s', async (path) => {
    expect((await request(path, createDatabase().db)).status).toBe(400);
  });
});
