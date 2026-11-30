#!/usr/bin/env node
// CI fan-out for one pinned build leg (.github/workflows/pages-leg.yml, review/dev-speed-joint.md S5 + T2): the
// suite runs as a few test shards plus one job per difficulty part, the 20-seed sweep as a few level groups, and
// the leg's build job checks that the shards together ran exactly the cases `vitest list` discovers and that the
// groups together swept every level, before it builds.
//   node scripts/ci-shards.mjs plan                      the test entries (s1…, d0…) and release groups, as JSON
//   node scripts/ci-shards.mjs test <entry> <out-dir>    run one test entry; its JSON report goes to out-dir
//   node scripts/ci-shards.mjs release <g>               the 20-seed sweep of level group g of GROUPS (DIFFICULTY_OUT)
//   node scripts/ci-shards.mjs discover <out-dir>        `vitest list --json` of the whole suite
//   node scripts/ci-shards.mjs check <dir>               every discovered case ran in exactly one entry, every
//                                                        level has one 20-seed report (reports under <dir>)
// Every run clears the subset overrides (scripts/gate-env.mjs), like the local gates.
// tests/shell-ci-shards.test.ts keeps the plan total, disjoint and in step with the workflow's matrices.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gateEnv } from './gate-env.mjs';
import { HEAVY } from './heavy-tests.mjs';

/** The repo root: case ids name files relative to it. */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = ROOT;
const vitest = join(root, 'node_modules', '.bin', 'vitest');

/** Test shards for everything except the difficulty parts (each part has its own entry). */
export const SHARDS = 4;
/** Release sweep level groups. */
export const GROUPS = 3;
/** The difficulty parts (tests/difficulty/band-suite.ts), one entry each: `d<N>`. */
const PART = /^tests\/levels-difficulty\.p(\d+)\.test\.ts$/;

/** Every test file vitest discovers (vite.config.ts: `tests/**\/*.test.ts`), as sorted repo paths. */
export function testFiles(dir = root) {
  return readdirSync(join(dir, 'tests'), { recursive: true })
    .map((f) => `tests/${String(f).split(sep).join('/')}`)
    .filter((f) => f.endsWith('.test.ts') && !f.includes('/node_modules/'))
    .sort();
}

/**
 * The test entries: `s1`…`s<SHARDS>` share the files that are not difficulty parts, the HEAVY ones dealt first in
 * their listed (slowest first) order, back and forth, then the rest in path order; `d<N>` runs part N.
 * Each file is in exactly one entry.
 */
export function plan(files = testFiles()) {
  const parts = files.filter((f) => PART.test(f)).sort((a, b) => Number(PART.exec(a)[1]) - Number(PART.exec(b)[1]));
  const rest = files.filter((f) => !PART.test(f));
  const heavy = HEAVY.filter((f) => rest.includes(f));
  const shards = Array.from({ length: SHARDS }, () => []);
  heavy.forEach((f, i) => {
    const lap = Math.floor(i / SHARDS);
    shards[lap % 2 ? SHARDS - 1 - (i % SHARDS) : i % SHARDS].push(f);
  });
  rest.filter((f) => !heavy.includes(f)).forEach((f, i) => shards[(heavy.length + i) % SHARDS].push(f));
  const entries = shards.map((list, i) => ({ id: `s${i + 1}`, files: list }));
  for (const f of parts) entries.push({ id: `d${PART.exec(f)[1]}`, files: [f] });
  return entries;
}

/** A case's id: its file and its suite and test names (`vitest list` joins them with ` > `). */
const caseId = (file, name) => `${relative(root, file).split(sep).join('/')} > ${name}`;

/** Case id → count. */
function count(ids) {
  const out = new Map();
  for (const id of ids) out.set(id, (out.get(id) ?? 0) + 1);
  return out;
}

/**
 * The cases a vitest JSON report passed. A skipped, pending, todo or failed case does not count as run: the gate needs
 * every discovered case to pass (REGRESSIONS E26; the gate env clears every subset override, so nothing skips there).
 */
export function reportCases(report) {
  return report.testResults.flatMap((file) => file.assertionResults
    .filter((t) => t.status === 'passed')
    .map((t) => caseId(file.name, [...t.ancestorTitles, t.title].join(' > '))));
}

/** Cases a vitest JSON report holds that did not pass, as `id: status`. */
export function unpassedCases(report) {
  return report.testResults.flatMap((file) => file.assertionResults
    .filter((t) => t.status !== 'passed')
    .map((t) => `${caseId(file.name, [...t.ancestorTitles, t.title].join(' > '))}: ${t.status ?? 'no status'}`));
}

/** What is wrong with a set of entry reports against the discovered cases (`vitest list --json`). */
export function caseProblems(discovered, reports, entries) {
  const bad = [];
  // council round 9 (Sol P2): a planned file that discovers no case (it failed to load, or lost every case) would pass
  // the counts below, missing from both sides; every planned file must contribute at least one discovered case
  const listed = new Set(discovered.map((t) => relative(root, t.file).split(sep).join('/')));
  for (const e of entries) for (const f of e.files) if (!listed.has(f)) bad.push(`${f}: planned in entry ${e.id}, but vitest discovers no case in it`);
  const want = count(discovered.map((t) => caseId(t.file, t.name)));
  const ran = new Map();
  for (const e of entries) {
    const report = reports.get(e.id);
    if (!report) { bad.push(`entry ${e.id}: no report`); continue; }
    for (const line of unpassedCases(report)) bad.push(`entry ${e.id}: ${line}`);
    for (const [id, n] of count(reportCases(report))) ran.set(id, (ran.get(id) ?? 0) + n);
  }
  for (const [id, n] of want) if ((ran.get(id) ?? 0) !== n) bad.push(`${id}: discovered ${n}, passed ${ran.get(id) ?? 0}`);
  for (const [id, n] of ran) if (!want.has(id)) bad.push(`${id}: passed ${n}, never discovered`);
  return bad;
}

/** Level ids the difficulty suite registers (its `<id> <title> sits in its band` cases). */
export function levelIds(discovered) {
  return discovered.map((t) => /> (\S+) .* sits in its band$/.exec(t.name)?.[1]).filter(Boolean);
}

function run(cmd, args, env = {}) {
  const child = spawn(cmd, args, { cwd: root, env: { ...gateEnv(process.env).env, ...env }, stdio: 'inherit' });
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => child.kill(sig));
  child.on('close', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
}

function fail(message) {
  console.error(`ci-shards: ${message}`);
  process.exit(2);
}

/** `vitest list` of the whole suite, written to `file` (a test that prints while loading cannot corrupt it). */
function discover(file) {
  execFileSync(vitest, ['list', `--json=${file}`], { cwd: root, env: gateEnv(process.env).env, stdio: ['ignore', 'ignore', 'inherit'] });
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** `<dir>/**` files with this name, newest attempt first: artifact dirs are named `…-<attempt>-<entry>`. */
function findReports(dir, name) {
  const found = [];
  const walk = (d) => {
    for (const ent of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.name === name) found.push(p);
    }
  };
  if (existsSync(dir)) walk(dir);
  const attempt = (p) => Number(/-(\d+)-[^-/\\]+[/\\][^/\\]+$/.exec(p)?.[1] ?? 0);
  return found.sort((a, b) => attempt(b) - attempt(a));
}

function check(dir) {
  const discovered = JSON.parse(readFileSync(findReports(dir, 'discovery.json')[0] ?? fail(`no discovery.json under ${dir}`), 'utf8'));
  const entries = plan();
  const reports = new Map();
  for (const e of entries) {
    // "Re-run failed jobs" keeps an entry that passed in an earlier attempt of this run (same pinned commit):
    // its newest report counts
    const file = findReports(dir, `cases-${e.id}.json`)[0];
    if (file) reports.set(e.id, JSON.parse(readFileSync(file, 'utf8')));
  }
  const bad = caseProblems(discovered, reports, entries);
  const levels = levelIds(discovered);
  if (!levels.length) bad.push('the discovered cases hold no difficulty level');
  for (const id of levels) {
    const files = findReports(dir, `${id}.json`);
    const groups = new Set(files.map((f) => /-(g\d+)[/\\][^/\\]+$/.exec(f)?.[1]).filter(Boolean));
    if (groups.size > 1) bad.push(`level ${id}: swept by ${groups.size} groups (${[...groups].sort().join(', ')})`);
    const report = files[0] && JSON.parse(readFileSync(files[0], 'utf8'));
    if (!report) bad.push(`level ${id}: no 20-seed release report`);
    else if (report.seeds !== 20) bad.push(`level ${id}: its release report has ${report.seeds} seeds, not 20`);
  }
  const cases = discovered.length;
  if (bad.length) {
    console.error(`ci-shards: the shards do not add up to the suite (${bad.length} problems):\n${bad.slice(0, 50).map((b) => `  ${b}`).join('\n')}`);
    process.exit(1);
  }
  console.log(`ci-shards: ${entries.length} entries ran all ${cases} discovered cases once; ${levels.length} levels swept at 20 seeds`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, arg, out] = process.argv.slice(2);
  if (cmd === 'plan') {
    console.log(JSON.stringify({ entries: plan().map((e) => e.id), groups: Array.from({ length: GROUPS }, (_, i) => i + 1) }));
  } else if (cmd === 'test') {
    const entry = plan().find((e) => e.id === arg) ?? fail(`unknown test entry ${arg}; the plan has ${plan().map((e) => e.id).join(', ')}`);
    if (!out) fail('test: name the report directory');
    if (!entry.files.length) fail(`entry ${arg} has no files`);
    mkdirSync(out, { recursive: true });
    console.log(`ci-shards: ${arg} runs ${entry.files.length} files`);
    run(vitest, ['run', '--reporter=default', '--reporter=json', `--outputFile.json=${join(resolve(out), `cases-${arg}.json`)}`, ...entry.files]);
  } else if (cmd === 'release') {
    const g = Number(arg);
    if (!Number.isSafeInteger(g) || g < 1 || g > GROUPS) fail(`release: name a group, 1 … ${GROUPS}`);
    run(process.execPath, [join(root, 'scripts', 'difficulty-release.mjs'), `--group=${g}/${GROUPS}`]);
  } else if (cmd === 'discover') {
    if (!arg) fail('discover: name the output directory');
    mkdirSync(arg, { recursive: true });
    const discovered = discover(join(resolve(arg), 'discovery.json'));
    console.log(`ci-shards: ${discovered.length} cases discovered`);
  } else if (cmd === 'check') {
    check(arg ?? fail('check: name the reports directory'));
  } else {
    fail('usage: node scripts/ci-shards.mjs plan | test <entry> <out-dir> | release <group> | discover <out-dir> | check <dir>');
  }
}
