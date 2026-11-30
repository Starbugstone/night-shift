// Release council R9 (Sol P2): a cross-level guard proves it walked every level by the ids it actually registered or
// visited, not by the length of the list it meant to walk. Iterating `deep.slice(2)`, or skipping a level by id or by a
// filter, kept `deep.length === LEVELS.length` true while two levels went unchecked. docs/REGRESSIONS.md E29.
import { expect } from 'vitest';
import { LEVELS } from '../src/levels/levels';

/** What is wrong with `ids` as a walk of every level in `of` (LEVELS by default): levels left out, strays. */
export function levelWalkProblems(ids: Iterable<string>, of: readonly { readonly id: string }[] = LEVELS): string[] {
  const seen = new Set(ids);
  const want = new Set(of.map((l) => l.id));
  const bad: string[] = [];
  for (const id of want) if (!seen.has(id)) bad.push(`${id}: never walked`);
  for (const id of seen) if (!want.has(id)) bad.push(`${id}: walked but not in the list`);
  return bad;
}

/**
 * Fails unless `ids`, the level ids a guard registered or visited, are exactly the levels in `of` (LEVELS by default,
 * the training shifts included). A level walked twice (once per language, say) is fine. When a guard is about a subset,
 * pass a filter of LEVELS by level data (a hazard kind, a clock mode), never a list of level ids.
 */
export function expectEveryLevel(ids: Iterable<string>, of: readonly { readonly id: string }[] = LEVELS): void {
  expect(of.length, 'the list to walk is not empty').toBeGreaterThan(0);
  expect(levelWalkProblems(ids, of), 'the guard walked every level in the list').toEqual([]);
}
