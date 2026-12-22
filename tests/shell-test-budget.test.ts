// One time budget for synchronous sims (review/dev-speed-joint.md S3, user decision D2 = A; tests/budget.ts):
// every per-test limit in tests/ is SIM_BUDGET (or scales it), never a number of its own. A limit sized from one
// host's timings fails a correct sim when the host is busy and never stops a synchronous hang; the watchdogs in
// scripts/heavy.sh and on the CI jobs do that.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { SIM_BUDGET } from './budget';

const SOURCES = import.meta.glob<string>('./**/*.ts', { query: '?raw', import: 'default', eager: true });

/** Every `it`/`test`/`describe` call in a source that sets its own time limit, as `file:line limit`, unless it uses SIM_BUDGET. */
export function ownLimits(file: string, text: string): string[] {
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const bad: string[] = [];
  const at = (n: ts.Node): string => `${file}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n)) {
      const callee = ts.isCallExpression(n.expression) ? n.expression.expression : n.expression;
      if (/^(it|test|describe)\b/.test(callee.getText(src))) {
        const limits = n.arguments.filter((a, i) => i > 1 && !ts.isFunctionLike(a) && !ts.isObjectLiteralExpression(a));
        for (const a of n.arguments) {
          if (!ts.isObjectLiteralExpression(a)) continue;
          for (const p of a.properties) if (ts.isPropertyAssignment(p) && p.name.getText(src) === 'timeout') limits.push(p.initializer);
        }
        for (const limit of limits) if (!/\bSIM_BUDGET\b|\btimeoutMs\b/.test(limit.getText(src))) bad.push(`${at(n)} ${limit.getText(src)}`);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
  return bad;
}

describe('one budget for synchronous sims', () => {
  it('every per-test time limit is SIM_BUDGET', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(100);
    expect(Object.entries(SOURCES).flatMap(([file, text]) => ownLimits(file, text))).toEqual([]);
    // the band suite scales the budget with its seed count, from SIM_BUDGET
    expect(SOURCES['./difficulty/band-suite.ts']).toMatch(/const timeoutMs = SIM_BUDGET \*/);
  }, SIM_BUDGET);

  it('the budget is about ten times the slowest measured sim (71 s), under the 45 min watchdog', () => {
    expect(SIM_BUDGET).toBeGreaterThanOrEqual(10 * 60_000);
    expect(SIM_BUDGET).toBeLessThan(45 * 60_000);
  });

  it('catches a limit of its own (mutation check)', () => {
    expect(ownLimits('a.test.ts', "it('sim', () => {}, 60_000);\n")).toEqual(['a.test.ts:1 60_000']);
    expect(ownLimits('a.test.ts', "const SLOW = 1;\nit.each([1])('sim %s', () => {}, SLOW);\n")).toEqual(['a.test.ts:2 SLOW']);
    expect(ownLimits('a.test.ts', "describe('x', { timeout: 9 }, () => {});\n")).toEqual(['a.test.ts:1 9']);
    expect(ownLimits('a.test.ts', "it('sim', () => {}, SIM_BUDGET);\nit('quick', () => {});\n")).toEqual([]);
  });
});
