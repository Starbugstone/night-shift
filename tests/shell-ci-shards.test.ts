// CI fans each pinned commit's checks out over several jobs (review/dev-speed-joint.md S5, T2: scripts/ci-shards.mjs,
// .github/workflows/pages-leg.yml). A fan-out is only as good as its coverage: a file in no shard, or a level in no
// sweep group, would pass CI unseen. Here: the plan puts every test file vitest discovers in exactly one entry, the
// workflow's matrices list exactly the plan's entries and groups, and the CI-side check (`ci-shards.mjs check`, run
// before the build) fails when the shards' reports do not add up to the discovered cases.
import { describe, expect, it } from 'vitest';
import leg from '../.github/workflows/pages-leg.yml?raw';
import release from '../scripts/difficulty-release.mjs?raw';
import { releaseGroups, releaseSeconds } from '../scripts/difficulty-schedule.mjs';
import { LEVELS } from '../src/levels/levels';
import { GROUPS, ROOT, SHARDS, caseProblems, levelIds, plan, reportCases, testFiles, unpassedCases, type JsonReport, type ListedCase } from '../scripts/ci-shards.mjs';
import { HEAVY } from '../scripts/heavy-tests.mjs';

/** The files vitest discovers here (vite.config.ts `include`), as `tests/<path>`; a glob leaves out its own file. */
const DISCOVERED = [...new Set([...Object.keys(import.meta.glob('./**/*.test.ts')).map((f) => `tests/${f.slice(2)}`), 'tests/shell-ci-shards.test.ts'])].sort();

/** The values of `<key>: [a, b, …]` in the workflow, as strings. */
function matrix(key: string): string[] {
  const m = new RegExp(`^ {8}${key}: \\[([^\\]]*)\\]`, 'm').exec(leg);
  return m ? m[1]!.split(',').map((x) => x.trim().replace(/^'|'$/g, '')) : [];
}

describe('CI shards cover the whole suite', () => {
  it('the script finds the same test files vitest discovers', () => {
    expect(testFiles()).toEqual(DISCOVERED);
  });

  it('every test file is in exactly one entry; each difficulty part has its own', () => {
    const entries = plan(DISCOVERED);
    const placed = entries.flatMap((e) => e.files);
    expect(placed.slice().sort()).toEqual(DISCOVERED);
    expect(new Set(placed).size).toBe(placed.length);
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
    expect(entries.filter((e) => e.id.startsWith('s')).length).toBe(SHARDS);
    expect(SHARDS).toBeGreaterThanOrEqual(3);
    expect(entries.every((e) => e.files.length > 0)).toBe(true);
    const parts = DISCOVERED.filter((f) => /^tests\/levels-difficulty\.p\d+\.test\.ts$/.test(f));
    expect(parts.length).toBeGreaterThanOrEqual(6);
    for (const f of parts) expect(entries.find((e) => e.files.includes(f))!.files).toEqual([f]);
    // the slow files are spread: no shard holds two of the four slowest
    const slow = HEAVY.filter((f) => !parts.includes(f)).slice(0, SHARDS);
    expect(new Set(slow.map((f) => entries.find((e) => e.files.includes(f))!.id)).size).toBe(SHARDS);
  });

  it('a new test file lands in a shard', () => {
    const entries = plan([...DISCOVERED, 'tests/zz-new.test.ts']);
    expect(entries.filter((e) => e.files.includes('tests/zz-new.test.ts')).length).toBe(1);
  });

  it('the workflow runs every entry and every sweep group, and nothing else', () => {
    expect(matrix('entry')).toEqual(plan().map((e) => e.id));
    expect(matrix('group')).toEqual(Array.from({ length: GROUPS }, (_, i) => String(i + 1)));
    expect(release).toContain('const all = releaseGroups(every, groupCount)[groupNo - 1];');
    expect(release).toContain('const queue = [...levels];');
  });

  it('sweeps every level exactly once regardless of discovery order, including unmeasured levels', () => {
    const current = LEVELS.map(level => level.id);
    for (const ids of [current, [...current, 'new_b', 'new_a']]) {
      for (let count = 1; count <= ids.length; count++) {
        const groups = releaseGroups(ids, count);
        expect(groups).toHaveLength(count);
        expect(groups.every(group => group.length > 0)).toBe(true);
        expect(groups.flat().sort()).toEqual([...ids].sort());
        expect(releaseGroups([...ids].reverse(), count)).toEqual(groups);
        for (const group of groups) {
          const weights = group.map(releaseSeconds);
          expect(weights).toEqual([...weights].sort((a, b) => b - a));
        }
      }
    }
    expect(() => releaseGroups(current, current.length + 1)).toThrow();
    expect(() => releaseGroups(current, 0)).toThrow();
  });

  it('balances measured work across the release jobs and breaks equal loads by group number', () => {
    const ids = LEVELS.map(level => level.id);
    const groups = releaseGroups(ids, GROUPS);
    const loads = groups.map(() => 0);
    expect(new Set(ids.map(releaseSeconds)).size).toBeGreaterThan(1);
    for (const id of releaseGroups(ids, 1)[0]!) {
      const index = loads.indexOf(Math.min(...loads));
      expect(groups[index]).toContain(id);
      loads[index] = loads[index]! + releaseSeconds(id);
    }
    expect(releaseGroups(['d', 'c', 'b', 'a'], 2)).toEqual([['a', 'c'], ['b', 'd']]);
  });

  it('the check fails when the shards do not add up to the discovered cases (mutation check)', () => {
    const entries = [{ id: 's1', files: ['tests/a.test.ts'] }, { id: 'd0', files: ['tests/levels-difficulty.p0.test.ts'] }];
    const abs = (f: string) => `${ROOT}/${f}`;
    const discovered: ListedCase[] = [
      { name: 'suite > one', file: abs('tests/a.test.ts') },
      { name: 'suite > twin', file: abs('tests/a.test.ts') },
      { name: 'suite > twin', file: abs('tests/a.test.ts') },
      { name: 'difficulty bands > level1 Night One sits in its band', file: abs('tests/levels-difficulty.p0.test.ts') },
    ];
    const report = (file: string, names: string[][], status = 'passed'): JsonReport => ({ testResults: [{ name: abs(file), assertionResults: names.map((n) => ({ ancestorTitles: n.slice(0, -1), title: n.at(-1)!, status })) }] });
    const a = report('tests/a.test.ts', [['suite', 'one'], ['suite', 'twin'], ['suite', 'twin']]);
    const d = report('tests/levels-difficulty.p0.test.ts', [['difficulty bands', 'level1 Night One sits in its band']]);
    expect(reportCases(a)).toEqual(['tests/a.test.ts > suite > one', 'tests/a.test.ts > suite > twin', 'tests/a.test.ts > suite > twin']);
    expect(caseProblems(discovered, new Map([['s1', a], ['d0', d]]), entries)).toEqual([]);
    expect(levelIds(discovered)).toEqual(['level1']);
    // an entry that never reported, a case that did not run, a case run twice, a case nobody discovered
    expect(caseProblems(discovered, new Map([['s1', a]]), entries)).toEqual(['entry d0: no report', 'tests/levels-difficulty.p0.test.ts > difficulty bands > level1 Night One sits in its band: discovered 1, passed 0']);
    const short = report('tests/a.test.ts', [['suite', 'one'], ['suite', 'twin']]);
    expect(caseProblems(discovered, new Map([['s1', short], ['d0', d]]), entries)).toEqual(['tests/a.test.ts > suite > twin: discovered 2, passed 1']);
    const twice = report('tests/a.test.ts', [['suite', 'one'], ['suite', 'one'], ['suite', 'twin'], ['suite', 'twin']]);
    expect(caseProblems(discovered, new Map([['s1', twice], ['d0', d]]), entries)).toEqual(['tests/a.test.ts > suite > one: discovered 1, passed 2']);
    const extra = report('tests/a.test.ts', [['suite', 'one'], ['suite', 'twin'], ['suite', 'twin'], ['suite', 'stray']]);
    expect(caseProblems(discovered, new Map([['s1', extra], ['d0', d]]), entries)).toEqual(['tests/a.test.ts > suite > stray: passed 1, never discovered']);
    // E26 (council round 8, Sol F3): a skipped (or failed, or todo) case is not a run case; every one must pass
    const name = 'tests/levels-difficulty.p0.test.ts > difficulty bands > level1 Night One sits in its band';
    for (const status of ['skipped', 'pending', 'todo', 'failed']) {
      const skipped = report('tests/levels-difficulty.p0.test.ts', [['difficulty bands', 'level1 Night One sits in its band']], status);
      expect(reportCases(skipped), status).toEqual([]);
      expect(unpassedCases(skipped), status).toEqual([`${name}: ${status}`]);
      expect(caseProblems(discovered, new Map([['s1', a], ['d0', skipped]]), entries), status).toEqual([`entry d0: ${name}: ${status}`, `${name}: discovered 1, passed 0`]);
    }
    // a report from an older vitest with no status at all fails too
    const bare: JsonReport = { testResults: [{ name: abs('tests/a.test.ts'), assertionResults: [{ ancestorTitles: ['suite'], title: 'one' }, { ancestorTitles: ['suite'], title: 'twin' }, { ancestorTitles: ['suite'], title: 'twin' }] }] };
    expect(caseProblems(discovered, new Map([['s1', bare], ['d0', d]]), entries).length).toBeGreaterThan(0);
    // council round 9 (Sol P2): a planned file missing from both discovery and the reports (it failed to load) fails
    const lost = [...entries, { id: 's2', files: ['tests/lost.test.ts'] }];
    expect(caseProblems(discovered, new Map([['s1', a], ['d0', d], ['s2', report('tests/lost.test.ts', [])]]), lost)).toEqual(['tests/lost.test.ts: planned in entry s2, but vitest discovers no case in it']);
    const lostInShard = [{ id: 's1', files: ['tests/a.test.ts', 'tests/lost.test.ts'] }, entries[1]!];
    expect(caseProblems(discovered, new Map([['s1', a], ['d0', d]]), lostInShard)).toEqual(['tests/lost.test.ts: planned in entry s1, but vitest discovers no case in it']);
  });
});
