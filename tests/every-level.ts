// Release council R9 (Sol P2): a cross-level guard proves it walked every level by the ids it actually checked, not by
// the length of the list it meant to walk. Iterating `deep.slice(2)`, or skipping a level by id or by a filter, kept
// `deep.length === LEVELS.length` true while two levels went unchecked. docs/REGRESSIONS.md E29.
//
// Release council R10 (Sol P2): counting the ids a guard *registered* was not enough either. A `continue` placed after
// `REGISTERED.push(level.id)` and before `it(...)` removed six pill-view cases while the walk check still passed. So a
// guard counts a level only inside the test body that checks it, once that check has returned (`levelRuns`), and an
// `afterAll` checks every case family ran on every level.
//
// Release council R11 (Sol P2): returning was not enough either. An early `return` for single-target levels inside the
// pill-view body, or an empty body, still counted the level. So a body ends with an explicit `done()` after its checks,
// and a level counts only when the body called it and then returned. tests/shell-training-exclusions.test.ts checks
// in the source that every walker body ends with `done()` and has no `return` before it.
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

/** The completion signal of a level's check: the last statement of the body, after every assertion. */
export type LevelDone = () => void;

/** Counts the levels a cross-level guard really checked, per case family. */
export interface LevelRuns<F extends string> {
  /**
   * Runs `body`, the check of level `id` for `family`, and counts the level once `body` has called `done()` and then
   * returned (or its promise resolved). A body that returns without calling `done()` (an early `return`, an empty
   * body) throws, and the afterAll names its family and level. Call it inside the test body: called at registration
   * (outside a test) it throws.
   */
  check<T>(family: F, id: string, body: (done: LevelDone) => T): T;
  /** The ids each family has counted so far (for the mutation checks). */
  readonly ran: ReadonlyMap<F, readonly string[]>;
  /** `family: id` of each body that returned without calling `done()` (for the mutation checks). */
  readonly unsignalled: readonly string[];
  /**
   * What is wrong so far: each body that returned without `done()`, then (unless a counted case already failed, which
   * makes the file red anyway) each level a family never ran and each stray. The afterAll of `levelRuns` checks it.
   */
  problems(): string[];
}

/**
 * The run count of `levelRuns` without its afterAll (the mutation checks use it): `of` names each case family and the
 * levels it must run.
 */
export function levelCounter<F extends string>(of: Readonly<Record<F, readonly { readonly id: string }[]>>): LevelRuns<F> {
  const ran = new Map<F, string[]>((Object.keys(of) as F[]).map((f) => [f, []]));
  const unsignalled: string[] = [];
  let failed = false;
  return {
    ran,
    unsignalled,
    problems() {
      // reported even when a case failed: a body that skipped its done() is the bug, not a side effect of another failure
      const skipped = unsignalled.map((u) => `${u}: the check returned without calling done()`);
      return failed ? skipped : [...skipped, ...levelRunProblems(of, ran)];
    },
    check<T>(family: F, id: string, body: (done: LevelDone) => T): T {
      const list = ran.get(family);
      if (!list) throw new Error(`levelRuns: no case family "${family}"`);
      try {
        onTestFinished(({ task }) => { if (task.result?.state === 'fail') failed = true; });
      } catch {
        throw new Error(`levelRuns: ${family} counted ${id} outside a test body. Count a level inside the test that checks it, never where the test is registered (R10 Sol P2)`);
      }
      let signalled = false;
      const count = (): void => {
        if (signalled) { list.push(id); return; }
        unsignalled.push(`${family}: ${id}`);
        throw new Error(`levelRuns: the ${family} check of ${id} returned without calling done(). End the body with done(), after its assertions, and never return before it (R11 Sol P2)`);
      };
      const out = body(() => { signalled = true; });
      if (out instanceof Promise) return out.then((v: unknown) => { count(); return v; }) as T;
      count();
      return out;
    },
  };
}

/**
 * Sets up the run count of a cross-level guard: `of` names each case family and the levels it must run (LEVELS, or a
 * filter of LEVELS by level data listed with its reason in SUBSETS of tests/shell-training-exclusions.test.ts, never a
 * list of level ids). Registers an `afterAll` in the calling suite that fails unless every family ran exactly its
 * levels and every check ended with `done()`. A level whose case was skipped (`continue` before `it`, `it.skip`, a `-t`
 * filter), cut short or left before `done()` counts as never walked.
 */
export function levelRuns<F extends string>(of: Readonly<Record<F, readonly { readonly id: string }[]>>): LevelRuns<F> {
  const runs = levelCounter(of);
  afterAll(() => {
    expect(runs.problems(), 'every case family ran on every level in its list, each check ending with done() (counted inside the test bodies)').toEqual([]);
  });
  return runs;
}
