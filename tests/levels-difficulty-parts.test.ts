// S1 (review/dev-speed-joint.md): the difficulty suite runs as DIFFICULTY_PARTS files so its levels spread over
// workers. The split must never drop a case: the parts' cases together are exactly the unsplit suite's, each in one
// part, and every part file is the plain one-liner (no file filters its part further).
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels/levels';
import { DIFFICULTY_PARTS, bandCases, caseName } from './difficulty/band-suite';

const files = import.meta.glob<string>('./levels-difficulty.p*.test.ts', { query: '?raw', import: 'default', eager: true });
const parts = Array.from({ length: DIFFICULTY_PARTS }, (_, i) => i);

describe('difficulty suite parts', () => {
  it(`has one file per part, p0..p${DIFFICULTY_PARTS - 1}, and no other`, () => {
    expect(Object.keys(files).sort()).toEqual(parts.map((i) => `./levels-difficulty.p${i}.test.ts`).sort());
  });

  it('each part file registers its own part and nothing else', () => {
    for (const i of parts) {
      const code = files[`./levels-difficulty.p${i}.test.ts`]!.replace(/^\s*\/\/.*$/gm, '').replace(/\s+/g, ' ').trim();
      expect(code, `part ${i}`).toBe(`import { bandSuite } from './difficulty/band-suite'; bandSuite(${i});`);
    }
  });

  it('the union of the parts is the unsplit case set, each case in exactly one part', () => {
    const union = parts.flatMap((i) => bandCases(i).map((c) => c.name));
    expect(new Set(union).size).toBe(union.length);
    expect([...union].sort()).toEqual(bandCases().map((c) => c.name).sort());
    expect(bandCases().map((c) => c.name)).toEqual(LEVELS.map(caseName));
  });

  it('a level subset skips the other cases but never empties a part', () => {
    const wanted = [LEVELS[LEVELS.length - 1]!.id];
    for (const i of parts) {
      const cases = bandCases(i, wanted);
      expect(cases.length, `part ${i}`).toBeGreaterThan(0);
      expect(cases.map((c) => c.name)).toEqual(bandCases(i).map((c) => c.name));
    }
    expect(parts.flatMap((i) => bandCases(i, wanted)).filter((c) => !c.skip).map((c) => c.level.id)).toEqual(wanted);
    expect(() => bandCases(0, ['no_such_level'])).toThrow(/Unknown level/);
  });
});
