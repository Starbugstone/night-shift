// Release council R9 (Sol P2): a cross-level guard proves it walked every level by the ids it actually checked, not by
// the length of the list it meant to walk. Iterating `deep.slice(2)`, or skipping a level by id or by a filter, kept
// `deep.length === LEVELS.length` true while two levels went unchecked. docs/REGRESSIONS.md E29.
//
// Release council R10 (Sol P2): counting the ids a guard *registered* was not enough either. A `continue` placed after
// `REGISTERED.push(level.id)` and before `it(...)` removed six pill-view cases while the walk check still passed. So a
// guard counts a level only inside the test body that checks it, once that check has returned (`levelRuns`), and an
// `afterAll` checks every case family ran on every level.
import { afterAll, expect, onTestFinished } from 'vitest';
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

/** What is wrong with the levels each family ran (`ran`), against the levels it must run (`of`). */
export function levelRunProblems(of: Readonly<Record<string, readonly { readonly id: string }[]>>, ran: ReadonlyMap<string, readonly string[]>): string[] {
  const bad: string[] = [];
  for (const [family, list] of Object.entries(of)) {
    if (list.length === 0) bad.push(`${family}: the list to walk is empty`);
    for (const p of levelWalkProblems(ran.get(family) ?? [], list)) bad.push(`${family}: ${p}`);
  }
  return bad;
}

/** Counts the levels a cross-level guard really checked, per case family. */
export interface LevelRuns<F extends string> {
  /**
   * Runs `body`, the check of level `id` for `family`, and counts the level once `body` returns (or its promise
   * resolves). Call it inside the test body: called at registration (outside a test) it throws.
   */
  check<T>(family: F, id: string, body: () => T): T;
  /** The ids each family has counted so far (for the mutation checks). */
  readonly ran: ReadonlyMap<F, readonly string[]>;
}

/**
 * Sets up the run count of a cross-level guard: `of` names each case family and the levels it must run (LEVELS, or a
 * filter of LEVELS by level data, never a list of level ids). Registers an `afterAll` in the calling suite that fails
 * unless every family ran exactly its levels. A level whose case was skipped (`continue` before `it`, `it.skip`, a
 * `-t` filter) or cut short counts as never walked. When a counted case already failed, the file is red anyway and the
 * levels it cut short are not reported again.
 */
export function levelRuns<F extends string>(of: Readonly<Record<F, readonly { readonly id: string }[]>>): LevelRuns<F> {
  const ran = new Map<F, string[]>((Object.keys(of) as F[]).map((f) => [f, []]));
  let failed = false;
  afterAll(() => {
    if (failed) return;
    expect(levelRunProblems(of, ran), 'every case family ran on every level in its list (counted inside the test bodies)').toEqual([]);
  });
  return {
    ran,
    check<T>(family: F, id: string, body: () => T): T {
      const list = ran.get(family);
      if (!list) throw new Error(`levelRuns: no case family "${family}"`);
      try {
        onTestFinished(({ task }) => { if (task.result?.state === 'fail') failed = true; });
      } catch {
        throw new Error(`levelRuns: ${family} counted ${id} outside a test body. Count a level inside the test that checks it, never where the test is registered (R10 Sol P2)`);
      }
      const out = body();
      if (out instanceof Promise) return out.then((v: unknown) => { list.push(id); return v; }) as T;
      list.push(id);
      return out;
    },
  };
}
