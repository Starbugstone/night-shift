// Release council R8 (Fable F3): since the engine merge (788c379) L1 and L2 fly the one deep engine, but a dozen flight
// guards still skipped them with `!isTraining(l)`, a leftover of the separate tutorial engine. Widened, the pill-view
// guard failed in French on the second route of each tutorial. docs/REGRESSIONS.md E29.
//
// Rule: a flight or room guard (any test file that imports the flight or room engine, or a difficulty harness) names
// the training shifts (`isTraining`, `card === 'training'`) only on a line listed in ALLOWED below, with the design
// reason the training shifts differ. Every other mention fails, so a guard that skips L1 and L2 cannot come back
// unnoticed. A listed line that is gone fails too (the list only shrinks).
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels/levels';
import { levelRunProblems, levelRuns, levelWalkProblems } from './every-level';

const RAW = import.meta.glob(['./**/*.ts', '!./shell-training-exclusions.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** A test that exercises the flight or room engine: it imports from src/flight or src/abduct, or a flight or difficulty harness. */
const ENGINE = /from '(?:\.\.\/)+src\/(?:flight|abduct)\/|from '\.{1,2}\/(?:[\w-]+\/)*(?:flight-deep-harness|training-flight-harness|difficulty\/[\w-]+)'/;
/** A mention of the training shifts. */
const MENTION = /\bisTraining\b|\.card\s*[!=]==?\s*['"]training['"]/;

/**
 * Lines that may name the training shifts, by file: each snippet matches exactly one line of its file. `why` is the
 * design reason; "the separate tutorial engine" is never one.
 */
const ALLOWED: Readonly<Record<string, { why: string; lines: readonly string[] }>> = {
  // --- training-only checks: they select the training shifts, they skip nothing
  'training-flight-harness.ts': { why: 'the harness of the training-only flight checks (the tutorial golden, F6)', lines: ['export const TRAINING: readonly LevelDef[] = LEVELS.filter((l): l is LevelDef => isTraining(l));'] },
  'flight-sim.test.ts': { why: 'checks the training maps\' own parts (trainingParts); every level is walked by the deep guards', lines: ['const TUTORIALS = LEVELS.filter(isTraining);'] },
  'levels-layout.test.ts': { why: 'checks the training maps\' own layout (Zib\'s bubble, the tutorial pill)', lines: ['const TUTORIALS = LEVELS.filter(isTraining);'] },
  'levels-training-data.test.ts': { why: 'checks that LEVELS holds exactly the two training shifts', lines: ['expect(LEVELS.filter(isTraining)).toEqual(TRAINING);'] },
  'flight-tutorial-parity.ts': { why: 'replays the tutorial flight\'s recorded golden, which only the training shifts have', lines: ['if (!level || !isTraining(level)) throw'] },
  'flight-collectible.test.ts': { why: 'the L2 pickup fixture must be a training shift with a pickup', lines: ['if (!isTraining(tutorial) || !tutorial.map.collectible) throw'] },
  'shell-room-choice-routing.test.ts': {
    why: 'a failed training room opens the room choice of its own shift (G1, Q4); deep shifts are routed by their own test',
    lines: ['const TRAINING = LEVELS.map((l, i) => ({ l, i })).filter(({ l }) => isTraining(l));', 'for (const entry of isTraining(l) ?', 'const short = isTraining(l) ?'],
  },
  'shell-e2e-runner.test.ts': { why: 'the e2e runner flies the training rings by recorded approaches (scripts/tutorial-approaches.cjs)', lines: ['const want = LEVELS.flatMap((level, i) => isTraining(level)'] },
  'flight-critters.test.ts': {
    why: 'mutation examples: a dog on a three-target shift and a training dog each fail; the walk covers every level',
    lines: ['expect(LEVELS.filter((l) => isTraining(l)).every(', 'const dogLevel = LEVELS.filter((l) => !isTraining(l)).find(', 'checkDeepDog(LEVELS.find((l) => isTraining(l))!'],
  },
  // --- the training shifts' own data, by design
  'flight-training-lessons.test.ts': {
    why: 'the training shifts alone set flightLessons, zib, lockTick, openerAt, lessonZones, farm and town themes and the training hazard fields: the other levels must set none',
    lines: ['for (const level of [...LEVELS.filter((l) => !isTraining(l)), FIELD_CHECK]) {', 'const flown = [...LEVELS.filter((l) => !isTraining(l)), FIELD_CHECK];'],
  },
  'difficulty/stars.ts': { why: 'a training shift is scored route by route (one attempt per ring, trainingShiftAttempt): the tutorial tier', lines: ['if (!isTraining(level)) runs.push(deepShift('] },
  'difficulty/evaluate.ts': {
    why: 'the tutorial tier: gentle TRAINING_RULES rooms, the tutorial star floors, no casual Ghost cap or suspicion floor, a taught obstacle per room; and the tutorial exemption from the no-straight-line-win rule (user, 2026-11-30): L1 and L2 are judged on straight holds only',
    lines: [
      'const direct = !isTraining(level) ? directApproaches(level) : [];',
      'if (!isTraining(level)) base.violations.push(...directViolations(level, direct));',
      "const plain = !isTraining(level) && id !== 'field_check' ?",
      "isTraining(level) ? 'tutorial' :",
      'const ceiling = !isTraining(level) && row.profile',
      'if (!isTraining(level) && skilledStars && casualStars) {',
      'if (!isTraining(level) && base.casualMedianPeakSuspicion',
      'if (isTraining(level)) {',
    ],
  },
  'levels-difficulty-ids.test.ts': { why: 'a training shift is judged on the tutorial tier (STAR_FLOORS.tutorial), not by a BANDS entry; it is still a difficulty case', lines: ['const missing = LEVELS.filter((level) => !isTraining(level) && !BANDS[level.id])'] },
  'levels-deep.test.ts': { why: 'a fixture check: L3 and L4 are shifts', lines: ['expect(!isTraining(lv)).toBe(true);'] },
  'ui-trophies-specimens.test.ts': {
    why: 'trophy-room fixtures: a training shift\'s specimens come from its one target; the L8 fixture must be a shift',
    lines: ['if (!isTraining(lv)) {', "if (isTraining(l8)) throw new Error('expected deep level8');"],
  },
  // --- report and copy guards: a training shift has one target, Vrell's tutorial comments, no deadline and no era
  'levels-registries.test.ts': {
    why: 'a training report speaks Vrell\'s tutorial comments for one specimen, and a training shift has no work-order banner or Zib opener',
    lines: ['return !isTraining(l) ? l.map.targets.length : 1;', 'const bad = wrongCounts(l, !isTraining(l) ?', 'for (const l of LEVELS.filter((l) => !isTraining(l))) {\n        for (const c of deepComments(l))', 'if (isTraining(l)) continue;', "for (const l of LEVELS.filter((l) => !isTraining(l))) {\n      const evt = deepStartEvent"],
  },
  'ui-report-comment-reach.test.ts': { why: 'a training report speaks Vrell\'s tutorial comments', lines: ['const gen = !isTraining(lv) ? deepComments(lv) : tutorialComments(lv);'] },
  'ui-report-extras.test.ts': { why: 'the shift report\'s photo and readings; the tutorial report has its own test in this file', lines: ['if (isTraining(lv)) continue;'] },
  'ui-report-souvenir.test.ts': {
    why: 'a training shift offers its two routes into one building, and its recap has its own describe (tutorial recap)',
    lines: ['return !isTraining(lv) ? lv.map.targets.map(', 'for (const lv of COVERED.filter((l) => !isTraining(l))) {'],
  },
  'ui-copy-helpers.ts': { why: 'a training shift has no "missed" flight lines per target', lines: ['const shorts = !isTraining(lv) ?'] },
  'ui-i18n.test.ts': { why: 'a training shift\'s deep form names its target for the flight HUD (F5)', lines: ['if (isTraining(lv)) walk(lv.map);'] },
  'ui-copy-continuity.test.ts': {
    why: 'deadline, clock-face, retry-sun, era and banner wording: a training shift has an elapsed clock with no deadline, no era year and no work-order banner',
    lines: [
      "return !isTraining(lv) && lv.clockMode !== 'elapsed'",
      "expect(!isTraining(lv) && lv.clockMode !== 'elapsed'",
      "if (isTraining(lv)) continue;\n        for (const [screen, label] of Object.entries(deadlineLabels(lv)))",
      'for (const lv of LEVELS) if (!isTraining(lv)) expect(endsAtSunrise(lv)',
      'if (isTraining(lv) || dawnDeadline(lv.id)) continue;',
      "if (isTraining(lv)) continue;\n      const failed = new DeepRun(",
      "if (isTraining(lv)) continue;\n        for (const at of [0, 45, 100])",
      "const COUNTDOWN = LEVELS.filter((l) => !isTraining(l) && l.clockMode === 'countdown')",
      "if (isTraining(lv)) { wrong.push(`${id} is not a deep level`); continue; }",
      'if (isTraining(lv)) continue;\n        const look = clockLook(lv);',
      'if (!isTraining(lv) && year) out.set(lv.id, year);',
      'if (!isTraining(LEVELS[LEVELS.length - 1]!)) {',
    ],
  },
  // user, 2026-11-30: the tutorials are exempt from the beeline rule (AGENTS.md, no straight-line win)
  'difficulty/beeline.ts': {
    why: 'tutorial exemption (user, 2026-11-30): the no-straight-line-win rule applies from the Birch Lane shifts on; L1 and L2 are judged on straight holds only, so a first-time pilot can learn the beam before timing is asked',
    lines: ['export function beelineFlight(level: LevelDef, direct = !isTraining(level) ?', 'const holds = isTraining(level) ?', 'if (isTraining(level)) {\n      if (holds.every('],
  },
  'levels-helpers-beeline.test.ts': {
    why: 'tutorial exemption (user, 2026-11-30): the no-straight-line-win rule applies from the Birch Lane shifts on; L1 and L2 are judged on straight holds only, so a first-time pilot can learn the beam before timing is asked',
    lines: ['const direct = !isTraining(level) ? directApproaches(level, aids) : [];'],
  },
};

/**
 * Guards still waiting to walk the training shifts. Empty since the user exempted the tutorials (2026-11-30); it only
 * shrinks, so a new entry fails the check below.
 */
const PENDING: Readonly<Record<string, { why: string; lines: readonly string[] }>> = {};

/** ALLOWED and PENDING together, one entry per file. */
function merged(): Record<string, { why: string; lines: readonly string[] }> {
  const out: Record<string, { why: string; lines: readonly string[] }> = { ...ALLOWED };
  for (const [file, p] of Object.entries(PENDING)) out[file] = out[file] ? { why: `${out[file]!.why}; ${p.why}`, lines: [...out[file]!.lines, ...p.lines] } : p;
  return out;
}

const short = (path: string): string => path.replace(/^\.\//, '');

/**
 * The cross-level guards widened by E29 (release council R9, Sol P2): walking `deep.slice(2)`, or dropping L1 and L2 by
 * id or by a filter, must fail the guard itself instead of keeping `deep.length === LEVELS.length` true. Since council
 * R10 (Sol P2) each counts a level only inside the test body that checks it (`levelRuns` in tests/every-level.ts, whose
 * afterAll checks every case family against LEVELS): counting at registration let a `continue` placed after
 * `REGISTERED.push(level.id)` drop six pill-view cases while the walk check passed.
 */
const WALKERS = [
  'flight-pill-view.test.ts', 'flight-ring-lock-window.test.ts', 'flight-ring-average-entry.test.ts', 'flight-pill-reach.test.ts',
  'flight-pill-lines.test.ts', 'flight-pill-edges.test.ts', 'flight-route-pill.test.ts', 'flight-spot-causes.test.ts',
  'flight-hazard-fields.test.ts', 'flight-hazard-taught.test.ts', 'flight-autopilot.test.ts', 'flight-lesson-route.test.ts',
  'flight-deep-lifecycle.test.ts', 'flight-critters.test.ts', 'flight-pickup-look.test.ts', 'flight-easter-eggs.test.ts',
  'flight-collectible.test.ts', 'flight-2199-verse.test.ts', 'levels-difficulty-clock.test.ts', 'shell-data-couplings.test.ts',
  'audio-repeats.test.ts',
] as const;

/** Recording level ids by hand, the R9 way: a list pushed to at registration (or before the check) and checked later. */
const HAND_COUNT = /\bexpectEveryLevel\(|\b(?:REGISTERED|registered)(?:\.\w+)?\.push\(|\b\w*[wW]alked\.push\(|\b[A-Z_]*_WALKED\b/;

/**
 * A walker that no longer proves its walk: no `levelRuns(` count, no `.check(` inside a test, ids recorded by hand
 * (R10 Sol P2: a registration-time list counts cases that never run), or a `.length` compare against LEVELS.
 */
function unwalked(files: Readonly<Record<string, string>>): string[] {
  const bad: string[] = [];
  for (const file of WALKERS) {
    const src = files[`./${file}`];
    if (src === undefined) { bad.push(`${file}: gone; take it off WALKERS`); continue; }
    if (!/\blevelRuns(?:<\w+>)?\(/.test(src) || !/\bruns\.check\(/.test(src)) bad.push(`${file}: counts no level inside the test bodies that check it (levelRuns, runs.check)`);
    const hand = src.split('\n').findIndex((line) => !/^\s*(\/\/|\*|\/\*\*)/.test(line) && HAND_COUNT.test(line));
    if (hand >= 0) bad.push(`${file}:${hand + 1}: records level ids by hand; count each level with runs.check inside the test that checks it`);
    if (/\.length\)\.toBe\(LEVELS\.length\)/.test(src)) bad.push(`${file}: a length compare against LEVELS proves nothing about which levels ran`);
  }
  return bad;
}

/** levelRuns' answer to a count made where a test is registered, outside any test body (R10 Sol P2). */
const PROBE = levelRuns({ probe: LEVELS });
const AT_REGISTRATION = ((): string => {
  try {
    PROBE.check('probe', LEVELS[0]!.id, () => undefined);
    return 'counted';
  } catch (e) {
    return String(e);
  }
})();

/** Where `snippet` occurs in `src`: a snippet may span lines (a `\n` in it); returns the line of each mention it covers. */
function covered(src: string, snippet: string): number[] {
  const out: number[] = [];
  for (let at = src.indexOf(snippet); at >= 0; at = src.indexOf(snippet, at + 1)) {
    const first = src.slice(0, at).split('\n').length - 1;
    const lines = snippet.split('\n');
    lines.forEach((l, k) => { if (MENTION.test(l)) out.push(first + k); });
  }
  return out;
}

/** Problems in `files`: a mention on an unlisted line, a snippet that matches no line or several, an entry for an out-of-scope file. */
function violations(files: Readonly<Record<string, string>>, allowed: typeof ALLOWED): string[] {
  const bad: string[] = [];
  const inScope = new Set<string>();
  for (const [path, src] of Object.entries(files)) {
    const file = short(path);
    if (!ENGINE.test(src) && !file.startsWith('difficulty/')) continue;
    inScope.add(file);
    const lines = src.split('\n');
    const ok = new Set<number>();
    for (const snippet of allowed[file]?.lines ?? []) {
      const hits = covered(src, snippet);
      if (hits.length === 0) bad.push(`${file}: the allowed line "${snippet.split('\n')[0]}" is gone (or names no training shift): drop it from ALLOWED`);
      else if (src.split(snippet).length > 2) bad.push(`${file}: the allowed line "${snippet.split('\n')[0]}" matches several lines: make it unique`);
      for (const h of hits) ok.add(h);
    }
    lines.forEach((line, i) => {
      if (/^\s*(import\b|\/\/|\*|\/\*\*)/.test(line) || !MENTION.test(line) || ok.has(i)) return;
      bad.push(`${file}:${i + 1}: names the training shifts without a reason in ALLOWED (L1 and L2 fly the one engine): ${line.trim()}`);
    });
  }
  for (const [file, { why }] of Object.entries(allowed)) {
    if (!inScope.has(file)) bad.push(`${file}: listed in ALLOWED but not a flight or room guard any more`);
    if (why.length < 30) bad.push(`${file}: give the design reason`);
    if (/separate|old (tutorial )?engine|tutorial engine|own engine/i.test(why)) bad.push(`${file}: "the separate tutorial engine" is not a reason since the merge`);
  }
  return bad;
}

describe('flight and room guards walk the training shifts (R8 F3)', () => {
  it('finds the flight and room guards', () => {
    const scoped = Object.entries(RAW).filter(([p, src]) => ENGINE.test(src) || short(p).startsWith('difficulty/')).map(([p]) => short(p));
    for (const f of ['flight-pill-view.test.ts', 'flight-ring-average-entry.test.ts', 'flight-ring-lock-window.test.ts', 'abduct-deep.test.ts', 'difficulty/beeline.ts', 'levels-spawn-variety.test.ts']) {
      expect(scoped, f).toContain(f);
    }
  });

  it('names the training shifts only on listed lines, each with its design reason', () => {
    expect(violations(RAW, merged())).toEqual([]);
  });

  it('every widened guard checks the level ids it walked against LEVELS (R9 Sol P2)', () => {
    expect(unwalked(RAW)).toEqual([]);
  });

  it('lists what still waits, by file (only shrinks)', () => {
    expect(Object.keys(PENDING)).toEqual([]);
    for (const { why } of Object.values(PENDING)) expect(why).toMatch(/^PENDING /);
  });

  describe('mutation checks', () => {
    const pillView = Object.entries(RAW).find(([p]) => short(p) === 'flight-pill-view.test.ts')!;

    it('fails the old pill-view filter (R8 F3)', () => {
      const old = pillView[1].replace('const deep = LEVELS;', 'const deep = LEVELS.filter((l) => !isTraining(l));');
      expect(old).not.toBe(pillView[1]);
      expect(violations({ ...RAW, [pillView[0]]: old }, merged()).join('\n')).toMatch(/flight-pill-view\.test\.ts:\d+: names the training shifts/);
    });

    it('fails a new guard that skips them with card === \'training\'', () => {
      const fresh = "import { DeepFlightSim } from '../src/flight/deep-sim';\nfor (const l of LEVELS) { if (l.card === 'training') continue; }\n";
      expect(violations({ ...RAW, './flight-new.test.ts': fresh }, merged()).join('\n')).toMatch(/flight-new\.test\.ts:2: names the training shifts/);
    });

    it('counts a level only inside a test body, once its check returned (R10 Sol P2)', () => {
      expect(AT_REGISTRATION).toMatch(/counted level1 outside a test body/);
      expect(PROBE.ran.get('probe')).toEqual([]);
      expect(() => PROBE.check('probe', LEVELS[0]!.id, () => { throw new Error('the check failed'); })).toThrow('the check failed');
      expect(PROBE.ran.get('probe'), 'a check that threw counts nothing').toEqual([]);
      // this file's own afterAll checks the probe walked every level
      for (const level of LEVELS) PROBE.check('probe', level.id, () => expect(level.map.targets.length).toBeGreaterThan(0));
      expect(PROBE.ran.get('probe')).toEqual(LEVELS.map((l) => l.id));
    });

    it('fails each skip form at run time: a continue after registration, a slice, an id or a data filter (R10 Sol P2)', () => {
      const ids = LEVELS.map((l) => l.id);
      const ran = (list: readonly string[]): Map<string, readonly string[]> => new Map([['shift', list], ['steered', ids]]);
      const of = { shift: LEVELS, steered: LEVELS };
      expect(levelRunProblems(of, ran(ids))).toEqual([]);
      // Sol's form: `if (level.map.targets.length === 1) continue;` after the registration, before `it(...)`
      const sol = LEVELS.filter((l) => l.map.targets.length !== 1).map((l) => l.id);
      expect(sol.length).toBeLessThan(ids.length);
      expect(levelRunProblems(of, ran(sol))).toEqual(LEVELS.filter((l) => l.map.targets.length === 1).map((l) => `shift: ${l.id}: never walked`));
      expect(levelRunProblems(of, ran(ids.slice(2)))).toEqual([`shift: ${ids[0]}: never walked`, `shift: ${ids[1]}: never walked`]);
      expect(levelRunProblems(of, ran(ids.filter((id) => id !== 'level1')))).toEqual(['shift: level1: never walked']);
      expect(levelRunProblems(of, new Map([['shift', ids]]))).toEqual(ids.map((id) => `steered: ${id}: never walked`));
      expect(levelRunProblems({ shift: [] }, new Map())).toEqual(['shift: the list to walk is empty']);
    });

    it('fails a walk that drops the training shifts by slice, by id or by filter (R9 Sol P2)', () => {
      const ids = LEVELS.map((l) => l.id);
      expect(levelWalkProblems(ids)).toEqual([]);
      expect(levelWalkProblems([...ids, ...ids])).toEqual([]);
      expect(levelWalkProblems(ids.slice(2))).toEqual([`${ids[0]}: never walked`, `${ids[1]}: never walked`]);
      expect(levelWalkProblems(ids.filter((id) => id !== 'level1'))).toEqual(['level1: never walked']);
      expect(levelWalkProblems(LEVELS.filter((l) => l.map.targets.length > 1).map((l) => l.id)).length).toBeGreaterThan(0);
      expect(levelWalkProblems([...ids, 'not_a_level'])).toEqual(['not_a_level: walked but not in the list']);
    });

    it('fails a widened guard that drops its run count, or proves its walk by length (R9 Sol P2)', () => {
      const old = pillView[1].replace(/runs\.check\('(\w+)', level\.id, (\(\) => \{)/g, '$2').replace("it('walks every level in LEVELS, the training shifts included, EN and FR (counted as each case runs)', () => {\n", "$&    expect(deep.length).toBe(LEVELS.length);\n");
      expect(old).not.toBe(pillView[1]);
      const bad = unwalked({ ...RAW, [pillView[0]]: old }).join('\n');
      expect(bad).toMatch(/flight-pill-view\.test\.ts: counts no level inside the test bodies/);
      expect(bad).toMatch(/flight-pill-view\.test\.ts: a length compare/);
    });

    it('fails a walker that records its level ids at registration, the R9 way (R10 Sol P2)', () => {
      // Sol's mutation on the R9 pill-view: the ids pushed where the cases are registered, a continue after the push
      const r9 = pillView[1].replace('  for (const level of deep) {\n    it(', '  for (const level of deep) {\n    REGISTERED.push(level.id);\n    if (level.map.targets.length === 1) continue;\n    it(');
      expect(r9).not.toBe(pillView[1]);
      expect(unwalked({ ...RAW, [pillView[0]]: r9 }).join('\n')).toMatch(/flight-pill-view\.test\.ts:\d+: records level ids by hand/);
      for (const file of ['flight-ring-lock-window.test.ts', 'shell-data-couplings.test.ts', 'flight-route-pill.test.ts']) {
        const [path, src] = Object.entries(RAW).find(([p]) => short(p) === file)!;
        const hand = `${src}\nconst walked: string[] = [];\nfor (const level of LEVELS) { walked.push(level.id); }\nexpectEveryLevel(walked);\n`;
        expect(unwalked({ ...RAW, [path]: hand }).join('\n'), file).toMatch(new RegExp(`${file.replace(/\./g, '\\.')}:\\d+: records level ids by hand`));
      }
    });

    it('fails an allowed line that is gone, and a stale reason', () => {
      const gone = { ...merged(), 'flight-sim.test.ts': { why: ALLOWED['flight-sim.test.ts']!.why, lines: ['const NOT_THERE = isTraining;'] } };
      expect(violations(RAW, gone).join('\n')).toMatch(/flight-sim\.test\.ts: the allowed line "const NOT_THERE = isTraining;" is gone/);
      const stale = { ...merged(), 'flight-sim.test.ts': { ...ALLOWED['flight-sim.test.ts']!, why: 'the tutorials used to run a separate engine, keep skipping' } };
      expect(violations(RAW, stale).join('\n')).toMatch(/not a reason since the merge/);
    });
  });
});
