// The difficulty gate's one suite: star bands for every level and route/flight bands for the deep levels.
// See .claude/skills/evaluate-difficulty/SKILL.md. Each level is one synchronous sim case and vitest runs a
// file's cases on one worker, so the suite is split into DIFFICULTY_PARTS files by LEVELS index
// (tests/levels-difficulty.p0.test.ts … p5): level i runs in part i % DIFFICULTY_PARTS, so a new level always
// lands in a part. tests/levels-difficulty-parts.test.ts proves the parts register exactly the unsplit case set.
//   DIFFICULTY_SEEDS=20   more seeds per cell (slower, steadier numbers)
//   DIFFICULTY_LEVELS=level3,level4   which levels to evaluate (default: all; the others are registered as skipped)
//   DIFFICULTY_OUT=review/difficulty   also write <level>.md and <level>.json there
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/levels/levels';
import type { LevelDef } from '../../src/levels/types';
import { evaluateLevel, formatReport } from './evaluate';
import { SIM_BUDGET } from '../budget';

declare const process: { stdout: { write(s: string): void }; env: Record<string, string | undefined> };

export const DIFFICULTY_PARTS = 6;
export const SUITE_NAME = 'difficulty bands (human-model players)';

/** The case name, `<id> <title> sits in its band`: scripts/difficulty-release.mjs reads level ids from it. */
export const caseName = (level: LevelDef): string => `${level.id} ${level.title} sits in its band`;

/** The levels part `part` evaluates; with no part, every level (the unsplit suite). */
export function partLevels(part?: number, levels: readonly LevelDef[] = LEVELS): LevelDef[] {
  return part === undefined ? [...levels] : levels.filter((_, i) => i % DIFFICULTY_PARTS === part);
}

export interface BandCase {
  level: LevelDef;
  name: string;
  /** Left out by DIFFICULTY_LEVELS: registered as skipped, so no part is ever empty (passWithNoTests is off). */
  skip: boolean;
}

/** The cases part `part` registers (with no part, the unsplit suite's), in LEVELS order. */
export function bandCases(part?: number, wanted?: readonly string[]): BandCase[] {
  if (part !== undefined && !(Number.isSafeInteger(part) && part >= 0 && part < DIFFICULTY_PARTS)) {
    throw new Error(`difficulty part ${part} is outside 0..${DIFFICULTY_PARTS - 1}`);
  }
  for (const id of wanted ?? []) {
    if (!LEVELS.some((level) => level.id === id)) throw new Error(`Unknown level in DIFFICULTY_LEVELS: ${id}`);
  }
  return partLevels(part).map((level) => ({ level, name: caseName(level), skip: !!wanted && !wanted.includes(level.id) }));
}

/** Registers the cases of part `part` (or of every level) with vitest. */
export function bandSuite(part?: number): void {
  const seeds = Number(process.env.DIFFICULTY_SEEDS ?? 6);
  const wanted = process.env.DIFFICULTY_LEVELS?.split(',').map((id) => id.trim());
  const cases = bandCases(part, wanted);
  const out = process.env.DIFFICULTY_OUT;
  // SIM_BUDGET covers the 6-seed run; a longer sweep scales it with its seed count (20 seeds: 3⅓ budgets)
  const timeoutMs = SIM_BUDGET * (Number.isSafeInteger(seeds) && seeds > 6 ? seeds / 6 : 1);

  describe(SUITE_NAME, () => {
    for (const { level, name, skip } of cases) {
      if (skip) {
        it.skip(name, () => {});
        continue;
      }
      it(name, async () => {
        const report = evaluateLevel(level, seeds);
        const text = formatReport(report);
        process.stdout.write(`\n${text}\n`);
        if (out) {
          // No Node typings in this project: type just the two calls used.
          const fsModule = 'node:fs';
          const fs = (await import(/* @vite-ignore */ fsModule)) as {
            mkdirSync(path: string, options: { recursive: boolean }): void;
            writeFileSync(path: string, data: string): void;
          };
          fs.mkdirSync(out, { recursive: true });
          fs.writeFileSync(`${out}/${level.id}.md`, `${text}\n`);
          fs.writeFileSync(`${out}/${level.id}.json`, `${JSON.stringify(report, null, 2)}\n`);
        }
        expect(report.violations, text).toEqual([]);
      }, timeoutMs);
    }
  });
}
