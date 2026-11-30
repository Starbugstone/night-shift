// Council round 9 (Neon P3): `dispatch2199.replay` ("Bureau epilogue") outlived the epilogue the outro film replaced, and
// the Field Check's `continueToOrder` outlived its button; this guard then found `dispatch2199.agent` (the memo header
// reads `memo.toAgentSenior`) and `dispatch2199.poetry` / `.dozer` (copies of the `humor` spotted lines the game reads). Every top-level key of these tables is read by some code
// outside src/i18n, so a string nothing shows any more fails here instead of waiting for a translator to polish it.
// docs/REGRESSIONS.md C31.
import { describe, expect, it } from 'vitest';
import { en } from '../src/i18n/en';

const SRC = import.meta.glob(['../src/**/*.ts', '!../src/i18n/**'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const FILES = Object.values(SRC);

/** The tables this guard walks: those whose strings went dead in round 9, and the one the refund note reads. */
const TABLES = ['dispatch2199', 'fieldCheck', 'economyNote'] as const;

/**
 * Keys of the `name` table that no code outside src/i18n reads: as `name.key` or `name['key']`, through an alias
 * (`const w = tr().name;` then `w.key`), by destructuring it, or as a quoted key in a file that indexes the table.
 */
export function deadKeys(name: string, table: Record<string, unknown>, files: readonly string[]): string[] {
  const read = new Set<string>();
  for (const src of files) {
    if (!new RegExp(`\\b${name}\\b`).test(src)) continue;
    const owners = [name];
    for (const m of src.matchAll(new RegExp(`(?:const|let)\\s+(\\w+)\\s*(?::[^=;]+)?=\\s*[\\w().]*\\b${name}\\s*;`, 'g'))) owners.push(m[1]!);
    for (const m of src.matchAll(new RegExp(`(?:const|let)\\s*\\{([^}]*)\\}\\s*=\\s*[\\w().]*\\b${name}\\b`, 'g'))) for (const k of m[1]!.split(',')) read.add(k.split(':')[0]!.trim());
    const indexed = new RegExp(`\\b${name}\\[(?!['"])|\\['${name}'\\]`).test(src);
    for (const key of Object.keys(table)) {
      if (owners.some((o) => new RegExp(`\\b${o}\\.${key}\\b|\\b${o}\\[['"]${key}['"]\\]`).test(src))) read.add(key);
      else if (indexed && new RegExp(`['"]${key}['"]`).test(src)) read.add(key);
    }
  }
  return Object.keys(table).filter((k) => !read.has(k));
}

describe('no dead strings in the round-9 tables', () => {
  for (const name of TABLES) {
    it(`${name}: every key is read outside src/i18n`, () => {
      expect(deadKeys(name, en[name] as Record<string, unknown>, FILES)).toEqual([]);
    });
  }

  it('fails a key nothing reads (mutation check)', () => {
    expect(deadKeys('dispatch2199', { ...en.dispatch2199, replay: 'Bureau epilogue' }, FILES)).toEqual(['replay']);
    expect(deadKeys('fieldCheck', { ...en.fieldCheck, continueToOrder: 'Start the bakery call' }, FILES)).toEqual(['continueToOrder']);
    expect(deadKeys('economyNote', { ...en.economyNote, refundAll: 'x' }, FILES)).toEqual(['refundAll']);
  });
});
