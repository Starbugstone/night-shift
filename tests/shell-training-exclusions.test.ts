// Release council R8 (Fable F3): since the engine merge (788c379) L1 and L2 fly the one deep engine, but a dozen flight
// guards still skipped them with `!isTraining(l)`, a leftover of the separate tutorial engine. Widened, the pill-view
// guard failed in French on the second route of each tutorial. docs/REGRESSIONS.md E29.
//
// Rule: a flight or room guard (any test file that imports the flight or room engine, or a difficulty harness) names
// the training shifts (`isTraining`, `card === 'training'`) only on a line listed in ALLOWED below, with the design
// reason the training shifts differ. Every other mention fails, so a guard that skips L1 and L2 cannot come back
// unnoticed. A listed line that is gone fails too (the list only shrinks).
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels/levels';
import { levelCounter, levelRunProblems, levelRuns, levelWalkProblems } from './every-level';
import { SIM_BUDGET } from './budget';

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
  'ads-report.test.ts': { why: 'ads never follow a training shift, and the ad question waits until one real shift is delivered (user, 2026-12-23; REGRESSIONS E31)', lines: ['const mayCarryAd = (level: LevelDef): boolean => !isTraining(level);'] },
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
 * The case families that walk a subset of LEVELS on purpose, by file (release council R11, Sol P3): every other family's
 * list is LEVELS itself. `filter` is the family's list as the source writes it, with the file's own level lists inlined
 * (`TIMED.filter(...)` reads `LEVELS.filter(...).filter(...)`); `why` says why the other levels have nothing to check.
 * Filtering L1 out of a family and its loop together left every check green before this list.
 */
const SUBSETS: Readonly<Record<string, readonly { families: readonly string[]; filter: string; why: string }[]>> = {
  'flight-hazard-fields.test.ts': [{ families: ['fields'], filter: "[...LEVELS, { id: 'field_check' }]", why: 'every level plus Field Check, the one more map the deep engine flies' }],
  'flight-autopilot.test.ts': [{ families: ['visit', 'beeline'], filter: 'LEVELS.filter((level) => !(level.id in OWN_DRIVER))', why: 'the levels whose targets the plain flight autopilot can fly; OWN_DRIVER names the test of each other one' }],
  'flight-lesson-route.test.ts': [{ families: ['hazard', 'first', 'retire', 'hold', 'quiet'], filter: 'LEVELS.filter(l => FLIGHT_LESSONS[l.id])', why: 'only a level with a flight lesson has a lesson tip to time against its hazard' }],
  'flight-deep-lifecycle.test.ts': [
    { families: ['delivery'], filter: 'LEVELS.filter((lv) => Number.isFinite(lv.budgetSec))', why: 'only a level with a deadline can lose a delivery to the deadline' },
    { families: ['opener'], filter: 'LEVELS.filter((lv) => Number.isFinite(lv.budgetSec)).filter((lv) => deepStartEvent(lv.id) !== null)', why: 'only a level with both a deadline and a shift opener can cut the opener with the warning' },
  ],
  'flight-collectible.test.ts': [{ families: ['roundtrip'], filter: 'LEVELS.filter((lv) => lv.map.collectible)', why: 'only a level with a map collectible has a pickup to save and reload (L1 has none)' }],
  'flight-2199-verse.test.ts': [{ families: ['sighting', 'verse en', 'verse fr'], filter: 'LEVELS.filter(l => l.map.hazards.some(isReciter))', why: 'only a level with a reciting poet shows a verse card' }],
  'shell-data-couplings.test.ts': [{ families: ['slumps'], filter: "LEVELS.filter(l => l.map.theme === 'grimsby2199')", why: 'only the Grimsby 2199 maps draw the RecitalView whose listeners slump' }],
};

/** Source text with its spacing made canonical, so a filter compares as written whatever the line breaks. */
const canon = (src: string): string => src.replace(/\s+/g, ' ').replace(/ ?([^\w$ ]) ?/g, '$1');

/** Each source parsed once: the mutation checks change one walker and reread the others. */
const PARSED = new Map<string, ts.SourceFile>();
function parsed(file: string, src: string): ts.SourceFile {
  const key = `${file}\0${src}`;
  let sf = PARSED.get(key);
  if (!sf) PARSED.set(key, sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS));
  return sf;
}
const lineOf = (sf: ts.SourceFile, node: ts.Node): number => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
const isFunction = (n: ts.Node): n is ts.FunctionLikeDeclaration => ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n) || ts.isConstructorDeclaration(n);
function each(node: ts.Node, visit: (n: ts.Node) => boolean | void): void {
  if (visit(node) === false) return;
  ts.forEachChild(node, (c) => each(c, visit));
}

/** The `runs.check(` calls in a file, each with its level check (the callback). */
function levelChecks(sf: ts.SourceFile): { call: ts.CallExpression; body: ts.Expression | undefined }[] {
  const out: { call: ts.CallExpression; body: ts.Expression | undefined }[] = [];
  each(sf, (n) => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'check' && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'runs') out.push({ call: n, body: n.arguments[2] });
  });
  return out;
}

/**
 * What is wrong with the level checks of a walker (R11 Sol P2): each `runs.check` body is written inline, takes
 * `done`, has at least one statement before it, ends with `done();` and calls it nowhere else, and never returns
 * (a `return` in a nested function is that function's own).
 */
function bodyProblems(file: string, sf: ts.SourceFile): string[] {
  const bad: string[] = [];
  const checks = levelChecks(sf);
  if (checks.length === 0) bad.push(`${file}: counts no level inside the test bodies that check it (levelRuns, runs.check)`);
  each(sf, (n) => {
    if (ts.isPropertyAccessExpression(n) && n.name.text === 'check' && ts.isIdentifier(n.expression) && n.expression.text === 'runs' && !(ts.isCallExpression(n.parent) && n.parent.expression === n)) bad.push(`${file}:${lineOf(sf, n)}: runs.check is taken without calling it; call it with the level check inline`);
    if (ts.isVariableDeclaration(n) && n.initializer && ts.isCallExpression(n.initializer) && ts.isIdentifier(n.initializer.expression) && n.initializer.expression.text === 'levelRuns' && n.name.getText(sf) !== 'runs') bad.push(`${file}:${lineOf(sf, n)}: name the level count runs`);
  });
  for (const { call, body } of checks) {
    const at = `${file}:${lineOf(sf, call)}`;
    if (!body || !(ts.isArrowFunction(body) || ts.isFunctionExpression(body))) { bad.push(`${at}: pass the level check inline, as (done) => { ...; done(); }`); continue; }
    if (body.parameters.length !== 1 || body.parameters[0]!.name.getText(sf) !== 'done') bad.push(`${at}: the level check takes done and nothing else`);
    if (!ts.isBlock(body.body)) { bad.push(`${at}: the level check is an expression; write a block that ends with done()`); continue; }
    const statements = body.body.statements;
    const last = statements[statements.length - 1];
    const ends = !!last && ts.isExpressionStatement(last) && ts.isCallExpression(last.expression) && ts.isIdentifier(last.expression.expression) && last.expression.expression.text === 'done' && last.expression.arguments.length === 0;
    if (statements.length === 0 || (ends && statements.length === 1)) bad.push(`${at}: the level check is empty: it checks nothing before done()`);
    else if (!ends) bad.push(`${at}: the level check does not end with done(); call it last, after the assertions`);
    let dones = 0;
    each(body.body, (n) => {
      if (ts.isIdentifier(n) && n.text === 'done' && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) dones++;
      if (isFunction(n)) return false;
      if (ts.isReturnStatement(n)) bad.push(`${file}:${lineOf(sf, n)}: the level check returns before done(); wrap the rest in an if instead, so every level reaches done()`);
    });
    each(body.body, (n) => { if (isFunction(n)) { each(n, (m) => { if (ts.isIdentifier(m) && m.text === 'done' && !(ts.isPropertyAccessExpression(m.parent) && m.parent.name === m)) dones++; }); return false; } });
    if (ends && dones !== 1) bad.push(`${at}: done is used ${dones} times; call it once, as the last statement`);
  }
  return bad;
}

/** The families a `levelRuns({...})` call declares, each with the list expression it walks. */
function familyLists(file: string, sf: ts.SourceFile): { family: string; list: ts.Expression; at: string }[] | string[] {
  const out: { family: string; list: ts.Expression; at: string }[] = [];
  const bad: string[] = [];
  each(sf, (n) => {
    if (!(ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'levelRuns')) return;
    const at = `${file}:${lineOf(sf, n)}`;
    const arg = n.arguments[0];
    if (!arg || !ts.isObjectLiteralExpression(arg)) { bad.push(`${at}: write the families of levelRuns as an object literal`); return; }
    for (const p of arg.properties) {
      if (ts.isPropertyAssignment(p)) out.push({ family: ts.isComputedPropertyName(p.name) ? p.name.expression.getText(sf) : ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) ? p.name.text : p.name.getText(sf), list: p.initializer, at });
      else if (ts.isShorthandPropertyAssignment(p)) out.push({ family: p.name.text, list: p.name, at });
      else if (ts.isSpreadAssignment(p)) {
        // `...Object.fromEntries(LANGS.map((lang) => [`text ${lang}`, LEVELS]))`: one family per key
        const e = p.expression;
        const map = ts.isCallExpression(e) && e.expression.getText(sf) === 'Object.fromEntries' ? e.arguments[0] : undefined;
        const fn = map && ts.isCallExpression(map) && ts.isPropertyAccessExpression(map.expression) && map.expression.name.text === 'map' ? map.arguments[0] : undefined;
        const pair = fn && ts.isArrowFunction(fn) && ts.isArrayLiteralExpression(fn.body) && fn.body.elements.length === 2 ? fn.body : undefined;
        if (pair) out.push({ family: pair.elements[0]!.getText(sf), list: pair.elements[1]!, at });
        else bad.push(`${at}: spread families only as Object.fromEntries(keys.map((k) => [family, levels]))`);
      } else bad.push(`${at}: write each family as family: levels`);
    }
  });
  return bad.length ? bad : out;
}

/** The variables of a file that have a value, by name. */
const DECLS = new WeakMap<ts.SourceFile, Map<string, ts.VariableDeclaration[]>>();
function declsOf(sf: ts.SourceFile): Map<string, ts.VariableDeclaration[]> {
  let decls = DECLS.get(sf);
  if (decls) return decls;
  decls = new Map();
  const into = decls;
  each(sf, (n) => { if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) into.set(n.name.text, [...(into.get(n.name.text) ?? []), n]); });
  DECLS.set(sf, decls);
  return decls;
}

/** `list` as source text, with the file's own level lists (a const whose value walks LEVELS) inlined. */
function inlined(sf: ts.SourceFile, list: ts.Expression, bad: string[], file: string, depth = 0): string {
  const decls = declsOf(sf);
  const params = new Set<string>();
  each(list, (n) => { if (ts.isParameter(n)) params.add(n.name.getText(sf)); });
  const edits: { from: number; to: number; text: string }[] = [];
  each(list, (n) => {
    if (!ts.isIdentifier(n) || params.has(n.text) || (ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) || (ts.isPropertyAssignment(n.parent) && n.parent.name === n) || ts.isParameter(n.parent)) return;
    const found = decls.get(n.text);
    if (!found) return;
    const init = found[0]!.initializer!;
    if (isFunction(init) || depth > 8) return;
    const text = inlined(sf, init, bad, file, depth + 1);
    if (!/\bLEVELS\b/.test(text)) return;
    if (found.length > 1) { bad.push(`${file}:${lineOf(sf, n)}: ${n.text} names several level lists; give each its own name`); return; }
    const bare = ts.isCallExpression(init) || ts.isIdentifier(init) || ts.isPropertyAccessExpression(init) || ts.isElementAccessExpression(init) || ts.isArrayLiteralExpression(init) || ts.isParenthesizedExpression(init);
    edits.push({ from: n.getStart(sf), to: n.end, text: bare ? text : `(${text})` });
  });
  let text = list.getText(sf);
  const start = list.getStart(sf);
  for (const e of edits.sort((a, b) => b.from - a.from)) text = text.slice(0, e.from - start) + e.text + text.slice(e.to - start);
  return text;
}

/**
 * What is wrong with the level lists of a walker (R11 Sol P3): each family walks LEVELS itself (imported, never
 * redeclared), or the subset SUBSETS lists for it, exactly as written there, with a reason.
 */
function listProblems(file: string, sf: ts.SourceFile, subsets: typeof SUBSETS): string[] {
  const bad: string[] = [];
  const families = familyLists(file, sf);
  if (families.length && typeof families[0] === 'string') return families as string[];
  const imported = sf.statements.some((s) => ts.isImportDeclaration(s) && (s.moduleSpecifier as ts.StringLiteral).text === '../src/levels/levels'
    && !!s.importClause?.namedBindings && ts.isNamedImports(s.importClause.namedBindings) && s.importClause.namedBindings.elements.some((e) => e.name.text === 'LEVELS' && !e.propertyName));
  let redeclared = false;
  each(sf, (n) => { if ((ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n)) && n.name.getText(sf) === 'LEVELS') redeclared = true; });
  if (!imported || redeclared) bad.push(`${file}: import LEVELS from '../src/levels/levels' and never redeclare it`);
  const listed = new Map<string, { filter: string; why: string }>();
  for (const s of subsets[file] ?? []) for (const f of s.families) listed.set(f, s);
  const seen = new Set<string>();
  for (const { family, list, at } of families as { family: string; list: ts.Expression; at: string }[]) {
    seen.add(family);
    const walks = inlined(sf, list, bad, file);
    const subset = listed.get(family);
    if (canon(walks) === 'LEVELS') {
      if (subset) bad.push(`${file}: the ${family} family walks LEVELS now; take it off SUBSETS`);
      continue;
    }
    if (!subset) bad.push(`${at}: the ${family} family walks ${canon(walks)}, not LEVELS. Walk LEVELS itself, or list the subset in SUBSETS with its filter and the reason the other levels have nothing to check (R11 Sol P3)`);
    else if (canon(walks) !== canon(subset.filter)) bad.push(`${at}: the ${family} family walks ${canon(walks)}, not the subset SUBSETS lists (${canon(subset.filter)})`);
  }
  for (const s of subsets[file] ?? []) {
    for (const f of s.families) if (!seen.has(f)) bad.push(`${file}: SUBSETS lists a ${f} family the file no longer has`);
    if (s.why.length < 30) bad.push(`${file}: give the reason the ${s.families.join(', ')} subset skips the other levels`);
  }
  return bad;
}

/** What is wrong with one walker, `src` of `file` (see unwalked). */
function walkerProblems(file: string, src: string, subsets: typeof SUBSETS = SUBSETS): string[] {
  const bad: string[] = [];
  if (!/\blevelRuns(?:<\w+>)?\(/.test(src)) bad.push(`${file}: counts no level inside the test bodies that check it (levelRuns, runs.check)`);
  const hand = src.split('\n').findIndex((line) => !/^\s*(\/\/|\*|\/\*\*)/.test(line) && HAND_COUNT.test(line));
  if (hand >= 0) bad.push(`${file}:${hand + 1}: records level ids by hand; count each level with runs.check inside the test that checks it`);
  if (/\.length\)\.toBe\(LEVELS\.length\)/.test(src)) bad.push(`${file}: a length compare against LEVELS proves nothing about which levels ran`);
  const sf = parsed(file, src);
  bad.push(...bodyProblems(file, sf), ...listProblems(file, sf, subsets));
  return bad;
}

/**
 * A walker that no longer proves its walk: no `levelRuns(` count, no `.check(` inside a test, ids recorded by hand
 * (R10 Sol P2: a registration-time list counts cases that never run), a `.length` compare against LEVELS, a level
 * check that can return before `done()` (R11 Sol P2), or a family list that is not LEVELS nor a listed subset (R11 Sol
 * P3). A file that counts with levelRuns must be on WALKERS.
 */
function unwalked(files: Readonly<Record<string, string>>, subsets: typeof SUBSETS = SUBSETS): string[] {
  const bad: string[] = [];
  for (const file of WALKERS) {
    const src = files[`./${file}`];
    if (src === undefined) bad.push(`${file}: gone; take it off WALKERS`);
    else bad.push(...walkerProblems(file, src, subsets));
  }
  for (const file of Object.keys(subsets)) if (!(WALKERS as readonly string[]).includes(file)) bad.push(`${file}: listed in SUBSETS but not on WALKERS`);
  for (const [path, src] of Object.entries(files)) {
    const file = short(path);
    if (file !== 'every-level.ts' && /\blevelRuns(?:<\w+>)?\(/.test(src) && !(WALKERS as readonly string[]).includes(file)) bad.push(`${file}: counts levels with levelRuns but is not on WALKERS`);
  }
  return bad;
}

/** levelRuns' answer to a count made where a test is registered, outside any test body (R10 Sol P2). */
const PROBE = levelRuns({ probe: LEVELS });
const AT_REGISTRATION = ((): string => {
  try {
    PROBE.check('probe', LEVELS[0]!.id, (done) => done());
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
  }, SIM_BUDGET);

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
      for (const level of LEVELS) PROBE.check('probe', level.id, (done) => {
        expect(level.map.targets.length).toBeGreaterThan(0);
        done();
      });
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
      const old = pillView[1].replace(/runs\.check\('(\w+)', level\.id, (\(done\) => \{)/g, '$2').replace("it('walks every level in LEVELS, the training shifts included, EN and FR (counted as each case runs)', () => {\n", "$&    expect(deep.length).toBe(LEVELS.length);\n");
      expect(old).not.toBe(pillView[1]);
      const bad = unwalked({ ...RAW, [pillView[0]]: old }).join('\n');
      expect(bad).toMatch(/flight-pill-view\.test\.ts: counts no level inside the test bodies/);
      expect(bad).toMatch(/flight-pill-view\.test\.ts: a length compare/);
    }, SIM_BUDGET);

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
    }, SIM_BUDGET);

    /** `src` with the body of `file`'s first `runs.check` of `family` rewritten by `edit`, statement by statement. */
    const mutateCheck = (file: string, family: string, edit: (statements: string[]) => string[]): string => {
      const src = RAW[`./${file}`]!;
      const sf = parsed(file, src);
      const found = levelChecks(sf).find(({ call }) => call.arguments[0]!.getText(sf) === `'${family}'`);
      const body = found?.body;
      if (!body || !(ts.isArrowFunction(body) || ts.isFunctionExpression(body)) || !ts.isBlock(body.body)) throw new Error(`${file}: no ${family} check`);
      const block = body.body;
      return `${src.slice(0, block.getStart(sf))}{\n${edit(block.statements.map((st) => st.getText(sf))).join('\n')}\n}${src.slice(block.end)}`;
    };
    /** pill-view and two other walkers, each with one of its families. */
    const MUTANTS = [['flight-pill-view.test.ts', 'shift'], ['flight-ring-lock-window.test.ts', 'lock'], ['shell-data-couplings.test.ts', 'projector']] as const;
    const fails = (file: string, src: string): string => walkerProblems(file, src).join('\n');
    const at = (file: string, rest: string): RegExp => new RegExp(`${file.replace(/\./g, '\\.')}:\\d+: ${rest}`);

    it('passes every walker as it is: each level check ends with done(), each family walks LEVELS or a listed subset (R11 Sol P2, P3)', () => {
      for (const [file] of MUTANTS) expect(fails(file, RAW[`./${file}`]!), file).toBe('');
    });

    it('counts nothing for a check that returns before done(), or never calls it (R11 Sol P2)', async () => {
      const c = levelCounter({ probe: LEVELS });
      const one = LEVELS.find((l) => l.map.targets.length === 1)!;
      // Sol's form: an early return for single-target levels inside the body
      const sol = (level: typeof one) => (done: () => void): void => {
        if (level.map.targets.length === 1) return;
        expect(level.map.targets.length).toBeGreaterThan(1);
        done();
      };
      expect(() => c.check('probe', one.id, sol(one))).toThrow(`the probe check of ${one.id} returned without calling done()`);
      expect(() => c.check('probe', 'level1', () => {})).toThrow('the probe check of level1 returned without calling done()');
      await expect(c.check('probe', 'level2', async () => {})).rejects.toThrow('the probe check of level2 returned without calling done()');
      expect(() => c.check('probe', 'level3', (done) => { done(); throw new Error('an assertion after done() failed'); })).toThrow('an assertion after done()');
      expect(c.ran.get('probe'), 'nothing counted').toEqual([]);
      expect(c.unsignalled).toEqual([`probe: ${one.id}`, 'probe: level1', 'probe: level2']);
      // the afterAll names the family and the level, even with every other level walked
      for (const level of LEVELS) c.check('probe', level.id, (done) => { expect(level.id).toBeTruthy(); done(); });
      expect(c.problems()).toEqual([`probe: ${one.id}: the check returned without calling done()`, 'probe: level1: the check returned without calling done()', 'probe: level2: the check returned without calling done()']);
    });

    it('fails Sol\'s early return, an empty body and done() moved before the assertions, in the source (R11 Sol P2)', () => {
      for (const [file, family] of MUTANTS) {
        const sol = mutateCheck(file, family, (st) => ['if (level.map.targets.length === 1) return;', ...st]);
        expect(fails(file, sol), `${file}: early return`).toMatch(at(file, 'the level check returns before done\\(\\)'));
        expect(fails(file, mutateCheck(file, family, () => [])), `${file}: empty`).toMatch(at(file, 'the level check is empty'));
        expect(fails(file, mutateCheck(file, family, () => ['done();'])), `${file}: only done()`).toMatch(at(file, 'the level check is empty'));
        const early = mutateCheck(file, family, (st) => ['done();', ...st.slice(0, -1)]);
        expect(fails(file, early), `${file}: done() first`).toMatch(at(file, 'the level check does not end with done\\(\\)'));
        const twice = mutateCheck(file, family, (st) => ['done();', ...st]);
        expect(fails(file, twice), `${file}: done() twice`).toMatch(at(file, 'done is used 2 times'));
        // a return inside a nested function is that function's own
        expect(fails(file, mutateCheck(file, family, (st) => ['const f = (): number => { return 1; };', 'f();', ...st])), `${file}: nested return`).toBe('');
      }
      const named = RAW['./flight-ring-lock-window.test.ts']!.replace("runs.check('lock', level.id, (done) => {", "runs.check('lock', level.id, lockCheck(level)); const unused = ((done: () => void) => {");
      expect(fails('flight-ring-lock-window.test.ts', named)).toMatch(at('flight-ring-lock-window.test.ts', 'pass the level check inline'));
    }, SIM_BUDGET);

    it('fails L1 filtered out of a family and its loop together, and an unlisted subset (R11 Sol P3)', () => {
      const noL1 = (src: string): string => src.split('\n').map((line) => (/^import\b/.test(line) ? line : line.replace(/\bLEVELS\b/g, "LEVELS.filter((l) => l.id !== 'level1')"))).join('\n');
      for (const [file, family] of MUTANTS) {
        const src = RAW[`./${file}`]!;
        expect(fails(file, noL1(src)), `${file}: no L1`).toMatch(at(file, `the ${family} family walks LEVELS\\.filter\\(\\(l\\)=>l\\.id!=='level1'\\), not LEVELS`));
        const call = src.match(/levelRuns(?:<\w+>)?\(\{[^\n]*\}\)/)![0];
        const subset = src.replace(call, call.replace(new RegExp(`\\b${family}: LEVELS\\b`), `${family}: LEVELS.filter((l) => l.map.targets.length > 1)`));
        expect(subset, file).not.toBe(src);
        expect(fails(file, subset), `${file}: unlisted subset`).toMatch(at(file, `the ${family} family walks LEVELS\\.filter\\(\\(l\\)=>l\\.map\\.targets\\.length>1\\), not LEVELS`));
        // the same subset behind a name of its own is inlined, and fails the same way
        const named = subset.replace('LEVELS.filter((l) => l.map.targets.length > 1)', 'MANY') + '\nconst MANY = LEVELS.filter((l) => l.map.targets.length > 1);\n';
        expect(fails(file, named), `${file}: named subset`).toMatch(at(file, `the ${family} family walks LEVELS\\.filter\\(\\(l\\)=>l\\.map\\.targets\\.length>1\\), not LEVELS`));
      }
      // a listed subset filtered further: L2 out of the collectible round trip (L1 has no pickup)
      const collect = RAW['./flight-collectible.test.ts']!.replace('LEVELS.filter((lv) => lv.map.collectible)', "LEVELS.filter((lv) => lv.map.collectible && lv.id !== 'level2')");
      expect(fails('flight-collectible.test.ts', collect)).toMatch(at('flight-collectible.test.ts', 'the roundtrip family walks .*, not the subset SUBSETS lists'));
      // a listed subset without its reason, or a stale entry
      const thin = { ...SUBSETS, 'flight-collectible.test.ts': [{ ...SUBSETS['flight-collectible.test.ts']![0]!, why: 'has a pickup' }] };
      expect(unwalked(RAW, thin).join('\n')).toMatch(/flight-collectible\.test\.ts: give the reason the roundtrip subset/);
      const stale = { ...SUBSETS, 'flight-pill-view.test.ts': [{ families: ['shift'], filter: 'LEVELS', why: 'a stale entry for a family that walks LEVELS itself' }] };
      expect(unwalked(RAW, stale).join('\n')).toMatch(/flight-pill-view\.test\.ts: the shift family walks LEVELS now; take it off SUBSETS/);
      // a local LEVELS that shadows the import
      const shadow = RAW['./flight-ring-lock-window.test.ts']!.replace('const runs = levelRuns(', "const LEVELS = ALL.filter((l) => l.id !== 'level1');\nconst runs = levelRuns(");
      expect(fails('flight-ring-lock-window.test.ts', shadow)).toMatch(/flight-ring-lock-window\.test\.ts: import LEVELS from '\.\.\/src\/levels\/levels' and never redeclare it/);
    }, SIM_BUDGET);

    it('fails an allowed line that is gone, and a stale reason', () => {
      const gone = { ...merged(), 'flight-sim.test.ts': { why: ALLOWED['flight-sim.test.ts']!.why, lines: ['const NOT_THERE = isTraining;'] } };
      expect(violations(RAW, gone).join('\n')).toMatch(/flight-sim\.test\.ts: the allowed line "const NOT_THERE = isTraining;" is gone/);
      const stale = { ...merged(), 'flight-sim.test.ts': { ...ALLOWED['flight-sim.test.ts']!, why: 'the tutorials used to run a separate engine, keep skipping' } };
      expect(violations(RAW, stale).join('\n')).toMatch(/not a reason since the merge/);
    });
  });
});
