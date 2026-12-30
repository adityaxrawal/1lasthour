/**
 * Checks every deck in data/flashcards and prints the SQL that loads them.
 *
 * Decks are kept out of git with the rest of the course content, because this repository is
 * public. Each deck is one JSON file, described by scripts/flashcards/schema.ts.
 *
 *   pnpm run flashcards:gen
 *   pnpm run flashcards:gen:preview   (staging only: drafts are loaded as live, for review)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDecks } from './flashcards/schema.js';
import { decksToSql } from './flashcards/toSql.js';

const DECKS_DIR = join(import.meta.dirname, '../data/flashcards');

const files = readdirSync(DECKS_DIR, { recursive: true, encoding: 'utf8' })
  .filter((name) => name.endsWith('.json'))
  .sort()
  .map((name) => ({
    name,
    content: JSON.parse(readFileSync(join(DECKS_DIR, name), 'utf8')) as unknown,
  }));

if (files.length === 0) throw new Error(`No decks found in ${DECKS_DIR}`);

process.stdout.write(
  decksToSql(parseDecks(files), { preview: process.argv.includes('--preview') }),
);
