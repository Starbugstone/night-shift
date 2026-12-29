// The site publishes only tested, pinned commits (council v0.2 item 9, docs/REGRESSIONS.md E7): Pages used to
// run the tests on the event checkout, then `git clone` the current tips of main and develop and publish those
// builds, so the live site could hold a commit no test had seen.
//
// Rule (.github/workflows/pages.yml): a `pin` job resolves each branch to one exact SHA (the pushed commit, or
// the other branch's tip or last good build); each build job checks out exactly that SHA, proves it, runs
// `npm test` before `npm run build` and uploads that build; the site is assembled only from those uploads, with
// no checkout, clone or build of its own, and /deployed.json names the pinned SHAs. Between the tests and the
// build, each pinned commit runs the 20-seed difficulty release sweep (`npm run difficulty:release`: `npm test`
// holds only the 6-seed sanity check, the exact bands are judged here).
//
// Cases guarded, by the review round and finding that found them:
// - a push gates only its own branch, and the other branch keeps its last good build (a failing develop tip
//   used to block every main deploy); right before publishing, every SHA must still be its branch's tip or what
//   the site serves now, so a rerun (which keeps its old event SHA) never republishes an older commit over a
//   newer deployment (round 2, Opus F3, Sol P1);
// - freshness is per branch: when the other branch's new tip is superseded while the run assembles, the deploy
//   publishes a fallback bundle (the pushed build with the other branch's live build), so a develop push
//   mid-main-deploy cannot cancel main; build artifacts and Pages bundles are named by run and attempt, and the
//   site is assembled only from the builds this attempt's successful legs name (round 3, Sol P1, P2);
// - matrix legs share one job-level outputs map (the last leg to finish wins), so the build legs declare no
//   outputs and the assemble job finds this attempt's uploads by exact name (attempt included) through the API
//   (round 4, Neon P1); the pages group queues every run (`queue: max`: by default a third push replaced the
//   queued one, Sol P3); a live build whose kept artifact expired is rebuilt through the same tests (Sol P4).
// - each pinned commit is one call of .github/workflows/pages-leg.yml (review/dev-speed-joint.md S5): the tests,
//   difficulty parts and sweep groups run as separate jobs that each check out and prove the pinned SHA, and the
//   leg's build job needs all of them, checks their cases add up (scripts/ci-shards.mjs) and uploads last.
// The second half of this file runs the workflow's own github-script steps against stubbed GitHub APIs.
import { describe, expect, it } from 'vitest';
import workflow from '../.github/workflows/pages.yml?raw';
import leg from '../.github/workflows/pages-leg.yml?raw';

/** Everything in the per-commit leg (pages-leg.yml) that would let an untested or unpinned build through. */
function legProblems(yml: string): string[] {
  const bad: string[] = [];
  const code = yml.replace(/^\s*#.*$/gm, '');
  const on = /\non:\n((?: {2,}[^\n]*\n|\n)+)/.exec(`\n${code}`)?.[1] ?? '';
  if (!/^ {2}workflow_call:/m.test(on)) bad.push('pages-leg.yml is not a reusable workflow (on: workflow_call)');
  if (/^ {4}outputs:/m.test(on)) bad.push('pages-leg.yml declares outputs (matrix calls share one outputs map)');
  if (/^concurrency:/m.test(code)) bad.push('pages-leg.yml has its own concurrency group (the pages group is the caller\'s)');
  const j = jobs(yml);
  for (const [name, s] of j) {
    if (/^ {4}outputs:/m.test(s)) bad.push(`pages-leg.yml ${name} declares job outputs`);
    if (!/^ {4}timeout-minutes:\s*\d+/m.test(s)) bad.push(`pages-leg.yml ${name} has no timeout-minutes`);
    const checkouts = [...s.matchAll(/uses: actions\/checkout@[^\n]*\n(?:\s+with:\s*\n\s+ref:\s*([^\n]+))?/g)];
    if (checkouts.length !== 1) bad.push(`pages-leg.yml ${name} has ${checkouts.length} checkouts, not one`);
    else if (!/^\$\{\{\s*inputs\.sha\s*\}\}$/.test(checkouts[0]![1]?.trim() ?? '')) bad.push(`pages-leg.yml ${name} does not check out the pinned SHA`);
    if (!/git rev-parse HEAD/.test(s)) bad.push(`pages-leg.yml ${name} does not prove the checkout is the pinned commit`);
    if (s.indexOf('npm ci') < s.indexOf('git rev-parse HEAD')) bad.push(`pages-leg.yml ${name} installs before proving the checkout`);
  }
  const test = j.get('test') ?? '';
  if (!/node scripts\/ci-shards\.mjs test "\$ENTRY"/.test(test)) bad.push('pages-leg.yml test does not run its entry of the suite');
  if (!/fail-fast:\s*false/.test(test)) bad.push('pages-leg.yml test lets one entry cancel the others');
  if (!/\bnpm test\b/.test(test)) bad.push('pages-leg.yml test has no npm test path for a commit from before the shards');
  const release = j.get('release') ?? '';
  const sweep = /\n {6}- name: Difficulty release sweep[^\n]*\n((?: {8}[^\n]*\n)+)/.exec(release)?.[1] ?? '';
  if (!sweep) bad.push('pages-leg.yml release has no "Difficulty release sweep" step');
  else {
    if (/^ {8}if:/m.test(sweep)) bad.push('pages-leg.yml release runs the difficulty sweep only under a condition');
    if (!/\bexit "\$status"/.test(sweep) || /(ci-shards\.mjs release "\$GROUP"|npm run difficulty:release)\s*(\|\|\s*true|;)/.test(sweep)) bad.push('pages-leg.yml release ignores the difficulty sweep\'s exit status');
    if (!/node scripts\/ci-shards\.mjs release "\$GROUP"/.test(sweep)) bad.push('pages-leg.yml release does not sweep its level group');
  }
  if (!/node scripts\/ci-shards\.mjs discover/.test(j.get('discover') ?? '')) bad.push('pages-leg.yml discover does not list the suite\'s cases');
  const built = [...j].find(([, s]) => /npm run build/.test(s));
  if (!built) bad.push('pages-leg.yml has no job that builds');
  else {
    const [name, s] = built;
    if ([...j].filter(([, x]) => /npm run build/.test(x)).length !== 1) bad.push('pages-leg.yml builds in more than one job');
    const needs = /^ {4}needs:\s*\[([^\]]*)\]/m.exec(s)?.[1]?.split(',').map((x) => x.trim()) ?? [];
    for (const other of j.keys()) if (other !== name && !needs.includes(other)) bad.push(`pages-leg.yml ${name} does not wait for ${other}`);
    if (/^ {4}if:/m.test(s)) bad.push(`pages-leg.yml ${name} runs under a condition (it must need every other job to pass)`);
    if (!/name:\s*dist-\$\{\{\s*inputs\.branch\s*\}\}-\$\{\{\s*inputs\.sha\s*\}\}-\$\{\{\s*github\.run_id\s*\}\}-\$\{\{\s*github\.run_attempt\s*\}\}/.test(s)) bad.push(`pages-leg.yml ${name} does not name its build by branch, commit, run and attempt`);
    // the upload is the leg's last step: this attempt's artifact exists only if every check before it passed
    if (/actions\/upload-artifact[\s\S]*\n {6}- /.test(s)) bad.push(`pages-leg.yml ${name} has a step after its upload`);
    const check = /\n {6}- name: Check the shards ran every case[^\n]*\n((?: {8}[^\n]*\n)+)/.exec(s)?.[1] ?? '';
    if (!check || /^ {8}if:/m.test(check) || !/node scripts\/ci-shards\.mjs check/.test(check)) bad.push(`pages-leg.yml ${name} does not check the shards ran every case`);
    const order = ['actions/checkout', 'npm ci', 'ci-shards.mjs check', 'npm run build', 'actions/upload-artifact'].map((step) => s.indexOf(step));
    if (order.some((i) => i < 0) || order.some((i, k) => k > 0 && i < order[k - 1]!)) {
      bad.push(`pages-leg.yml ${name} must run checkout → npm ci → the case check → npm run build → upload, in that order`);
    }
    const fetch = /uses: actions\/download-artifact@[^\n]*\n(?:\s+if:[^\n]*\n)?\s+with:\s*\n((?:\s{10}[^\n]*\n)+)/.exec(s)?.[1] ?? '';
    if (!/pattern:[^\n]*\$\{\{\s*inputs\.sha\s*\}\}-\$\{\{\s*github\.run_id\s*\}\}-/.test(fetch)) bad.push(`pages-leg.yml ${name} fetches reports that are not this leg's commit and run`);
  }
  return bad;
}

/** Top-level jobs of a workflow file: name → its lines (no YAML parser needed for this layout). */
function jobs(yml: string): Map<string, string> {
  const body = yml.slice(yml.indexOf('\njobs:\n') + 7);
  const out = new Map<string, string>();
  let name = '';
  for (const line of body.split('\n')) {
    const m = /^ {2}([a-z][\w-]*):\s*$/.exec(line);
    if (m) out.set((name = m[1]!), '');
    else if (name && !/^\S/.test(line)) out.set(name, `${out.get(name)!}${line}\n`);
    else if (/^\S/.test(line)) name = '';
  }
  return out;
}

/** Everything that would let an untested or unpinned commit reach the site. */
function problems(yml: string, legYml: string = leg): string[] {
  const bad: string[] = [];
  const j = jobs(yml);
  const code = `${yml}\n${legYml}`.replace(/^\s*#.*$/gm, '');
  if (/\bgit\s+(clone|worktree|pull)\b/.test(code)) bad.push('a run step clones or pulls a branch');
  if (/ref:\s*['"]?(main|develop|preprod|refs\/heads)/.test(code)) bad.push('a checkout names a branch instead of a pinned SHA');
  if (/continue-on-error:\s*true/.test(code)) bad.push('a step may fail without failing the run');
  // Sol P3: one pending run per group by default; every push must wait its turn, none may cancel another
  const group = /\nconcurrency:\n((?:(?: {2}[^\n]*)?\n)+)/.exec(yml.replace(/^\s*#.*$/gm, ''))?.[1] ?? '';
  if (!/^ {2}group:\s*pages\s*$/m.test(group)) bad.push('the workflow does not run in the pages concurrency group');
  if (!/^ {2}queue:\s*max\s*$/m.test(group)) bad.push('the pages group keeps only one pending run (queue: max is missing)');
  if (!/^ {2}cancel-in-progress:\s*false\s*$/m.test(group)) bad.push('a run may cancel the one in progress');
  // Neon P1: matrix legs share one job-level outputs map, so a leg can overwrite another's outputs
  for (const [name, s] of j) {
    if (/^ {4}strategy:/m.test(s) && /^ {4}outputs:/m.test(s)) bad.push(`${name} declares job outputs on a matrix job (its legs overwrite each other)`);
  }

  const pin = j.get('pin');
  if (!pin) bad.push('no pin job');
  else {
    if (!/outputs:\s*\n\s+targets:/.test(pin)) bad.push('pin does not output its targets');
    if (!/context\.sha/.test(pin)) bad.push('pin does not use the pushed commit (context.sha)');
    if (!/repos\.getBranch/.test(pin)) bad.push('pin does not resolve the other branch to a SHA');
  }

  // the build job calls pages-leg.yml once per pinned commit (review/dev-speed-joint.md S5); the leg fans its tests
  // and sweep out over several jobs and fans back in to its own build job
  const build = [...j].find(([, s]) => /uses:\s*\.\/\.github\/workflows\/pages-leg\.yml/.test(s));
  if (!build) bad.push('no job builds the site (none calls pages-leg.yml)');
  else {
    const [name, s] = build;
    if (!/needs:\s*\[?\s*pin\b/.test(s)) bad.push(`${name} does not wait for pin`);
    if (!/fromJSON\(needs\.pin\.outputs\.build\)/.test(s)) bad.push(`${name} does not build the pinned builds`);
    if (!/fail-fast:\s*false/.test(s)) bad.push(`${name} lets one branch's failure cancel the other's build`);
    if (!/^ {6}sha:\s*\$\{\{\s*matrix\.sha\s*\}\}\s*$/m.test(s)) bad.push(`${name} does not pass the pinned SHA to the leg`);
    if (!/^ {6}branch:\s*\$\{\{\s*matrix\.branch\s*\}\}\s*$/m.test(s)) bad.push(`${name} does not pass the branch to the leg`);
  }
  for (const [name, s] of j) {
    if (build && name === build[0]) continue;
    if (/actions\/checkout|npm (ci|test|run build)|vite build/.test(s)) bad.push(`${name} checks out or builds outside the pinned build job`);
  }
  bad.push(...legProblems(legYml));

  const assemble = [...j].find(([, s]) => /upload-pages-artifact/.test(s));
  if (!assemble) bad.push('no job uploads the Pages artifact');
  else {
    const [name, s] = assemble;
    if (build && !new RegExp(`needs:[^\\n]*\\b${build[0]}\\b`).test(s)) bad.push(`${name} does not wait for the builds`);
    if (!/actions\/download-artifact/.test(s)) bad.push(`${name} does not publish the uploaded builds`);
    if (!/deployed\.json/.test(s) || !/PUBLISHED/.test(s)) bad.push(`${name} does not write the published SHAs to /deployed.json`);
    if (!/id: choose/.test(s)) bad.push(`${name} has no step choosing each branch's build`);
    // an earlier attempt's upload of a build that failed this time must not be fetched (Sol P2, round 3)
    if (/^\s+pattern:/m.test(s)) bad.push(`${name} fetches builds by pattern, not by this attempt's artifact names`);
    if (/needs\.build\.outputs/.test(s)) bad.push(`${name} reads the matrix job's outputs`);
    const find = s.indexOf('id: find');
    if (find < 0 || find > s.indexOf('actions/download-artifact')) bad.push(`${name} does not find this attempt's builds before fetching them`);
    else {
      if (!/listWorkflowRunArtifacts/.test(s) || !/run_id: context\.runId/.test(s)) bad.push(`${name} does not list this run's artifacts`);
      if (!/`dist-\$\{b\.branch\}-\$\{b\.sha\}-\$\{context\.runId\}-\$\{attempt\}`/.test(s)) bad.push(`${name} does not look for each build by its exact name and attempt`);
    }
    for (const key of ['main', 'develop', 'live']) {
      if (!new RegExp(`name:\\s*\\$\\{\\{\\s*steps\\.find\\.outputs\\.${key}\\s*\\}\\}`).test(s)) bad.push(`${name} does not fetch the ${key} build by this attempt's name`);
    }
    if (!/BUILT:\s*\$\{\{\s*toJSON\(steps\.find\.outputs\)\s*\}\}/.test(s)) bad.push(`${name} does not tell the choose step which builds this attempt made`);
    if (!/name === `dist-\$\{b\.branch\}-\$\{b\.sha\}-\$\{context\.runId\}-\$\{process\.env\.RUN_ATTEMPT\}`/.test(s)) bad.push(`${name} accepts a build from another attempt`);
    const bundles = [...s.matchAll(/uses: actions\/upload-pages-artifact@[^\n]*\n(?:\s+if:[^\n]*\n)?\s+with:\s*\n((?:\s{10}[^\n]*\n)+)/g)].map((m) => /name:\s*([^\n]+)/.exec(m[1]!)?.[1]?.trim() ?? '');
    if (bundles.some((n) => !/^\$\{\{\s*steps\.choose\.outputs\.(bundle|fallback_bundle)\s*\}\}$/.test(n))) bad.push(`${name} uploads a Pages bundle without a per-attempt name`);
    if (new Set(bundles).size !== bundles.length) bad.push(`${name} uploads two Pages bundles with one name`);
  }
  const deploy = [...j].find(([, s]) => /actions\/deploy-pages/.test(s));
  if (!deploy || (assemble && !new RegExp(`needs:[^\\n]*\\b${assemble[0]}\\b`).test(deploy[1]))) bad.push('deploy does not wait for the assembled site');
  else {
    const s = deploy[1];
    const fresh = s.indexOf('id: fresh');
    if (fresh < 0 || fresh > s.indexOf('actions/deploy-pages')) bad.push('deploy does not check the SHAs are still current before publishing');
    if (!/if:\s*\$\{\{\s*steps\.fresh\.outputs\.publish == 'true'\s*\}\}\s*\n\s*uses: actions\/deploy-pages/.test(s)) bad.push('deploy publishes without the freshness check');
    if (!/uses: actions\/deploy-pages@[^\n]*\n\s+with:\s*\n\s+artifact_name:\s*\$\{\{\s*steps\.fresh\.outputs\.artifact\s*\}\}/.test(s)) bad.push('deploy does not publish the bundle the freshness check picked');
  }
  return bad;
}

describe('Pages publishes only pinned, tested commits', () => {
  it('the workflow pins, tests, builds and publishes each exact commit', () => {
    expect(jobs(workflow).size).toBeGreaterThanOrEqual(4);
    expect(problems(workflow)).toEqual([]);
  });

  it('catches the old clone-the-tips layout and other shortcuts (mutation check)', () => {
    const cloneTips = leg.replace('      - run: npm ci --no-audit --no-fund\n', '      - run: npm ci --no-audit --no-fund\n      - run: git clone --branch develop "$REPO" develop && (cd develop && npm ci && npm run build)\n');
    expect(cloneTips).not.toBe(leg);
    expect(problems(workflow, cloneTips)).toContain('a run step clones or pulls a branch');
    const buildFirst = leg.replace('      - run: npm run build\n', '').replace('      - name: Check the shards ran every case', '      - run: npm run build\n      - name: Check the shards ran every case');
    expect(buildFirst).not.toBe(leg);
    expect(problems(workflow, buildFirst).some((p) => p.includes('in that order'))).toBe(true);
    // the leg's build must wait for every test, sweep and discovery job, and check their cases add up
    const untested = leg.replace('    needs: [test, release, discover]\n', '    needs: [release, discover]\n');
    expect(untested).not.toBe(leg);
    expect(problems(workflow, untested)).toContain('pages-leg.yml build does not wait for test');
    const unchecked1 = leg.replace(/\n {6}- name: Check the shards ran every case[^\n]*\n(?: {8}[^\n]*\n)+/, '\n');
    expect(unchecked1).not.toBe(leg);
    expect(problems(workflow, unchecked1)).toContain('pages-leg.yml build does not check the shards ran every case');
    const unproven = leg.replace(/(\n {2}release:\n[\s\S]*?)\n {6}- name: Check the checkout is the pinned commit\n(?: {8}[^\n]*\n)+/, '$1\n');
    expect(unproven).not.toBe(leg);
    expect(problems(workflow, unproven)).toContain('pages-leg.yml release does not prove the checkout is the pinned commit');
    const legGroup = leg.replace('\njobs:\n', '\nconcurrency:\n  group: pages\njobs:\n');
    expect(problems(workflow, legGroup)).toContain('pages-leg.yml has its own concurrency group (the pages group is the caller\'s)');
    const branchRef = leg.replace('ref: ${{ inputs.sha }}', 'ref: develop');
    expect(branchRef).not.toBe(leg);
    expect(problems(workflow, branchRef)).toContain('a checkout names a branch instead of a pinned SHA');
    const unpinned = workflow.replace('      sha: ${{ matrix.sha }}\n', '      sha: ${{ github.sha }}\n');
    expect(unpinned).not.toBe(workflow);
    expect(problems(unpinned)).toContain('build does not pass the pinned SHA to the leg');
    const noPin = workflow.replace(/\n {2}pin:\n/, '\n  resolve:\n');
    expect(problems(noPin)).toContain('no pin job');
    const noSweep = leg.replace(/\n {6}- name: Difficulty release sweep[^\n]*\n(?: {8}[^\n]*\n)+/, '\n');
    expect(noSweep).not.toBe(leg);
    expect(problems(workflow, noSweep)).toContain('pages-leg.yml release has no "Difficulty release sweep" step');
    const ignored = leg.replace('exit "$status"', 'exit 0');
    expect(ignored).not.toBe(leg);
    expect(problems(workflow, ignored)).toContain('pages-leg.yml release ignores the difficulty sweep\'s exit status');
    const skipped = leg.replace('      - name: Difficulty release sweep (20 seeds, exact bands)\n', '      - name: Difficulty release sweep (20 seeds, exact bands)\n        if: github.ref == \'refs/heads/main\'\n');
    expect(skipped).not.toBe(leg);
    expect(problems(workflow, skipped)).toContain('pages-leg.yml release runs the difficulty sweep only under a condition');
    const failFast = workflow.replace('fail-fast: false', 'fail-fast: true');
    expect(failFast).not.toBe(workflow);
    expect(problems(failFast)).toContain('build lets one branch\'s failure cancel the other\'s build');
    const unchecked = workflow.replace("        if: ${{ steps.fresh.outputs.publish == 'true' }}\n", '');
    expect(unchecked).not.toBe(workflow);
    expect(problems(unchecked)).toContain('deploy publishes without the freshness check');
    // round 3 (Sol P2): attempt-blind names, pattern downloads and duplicate bundle names
    const attemptBlind = leg.replaceAll('-${{ github.run_id }}-${{ github.run_attempt }}', '');
    expect(attemptBlind).not.toBe(leg);
    expect(problems(workflow, attemptBlind)).toContain('pages-leg.yml build does not name its build by branch, commit, run and attempt');
    const pattern = workflow.replace(/(\n {6}- name: Fetch this attempt's main build\n)/, '\n      - uses: actions/download-artifact@v4\n        with:\n          pattern: dist-*\n          path: dists$1');
    expect(pattern).not.toBe(workflow);
    expect(problems(pattern)).toContain('assemble fetches builds by pattern, not by this attempt\'s artifact names');
    const sameName = workflow.replace('name: ${{ steps.choose.outputs.fallback_bundle }}', 'name: ${{ steps.choose.outputs.bundle }}');
    expect(sameName).not.toBe(workflow);
    expect(problems(sameName)).toContain('assemble uploads two Pages bundles with one name');
    const defaultName = workflow.replace('          name: ${{ steps.choose.outputs.bundle }}\n', '');
    expect(defaultName).not.toBe(workflow);
    expect(problems(defaultName)).toContain('assemble uploads a Pages bundle without a per-attempt name');
    const anyBundle = workflow.replace('          artifact_name: ${{ steps.fresh.outputs.artifact }}\n', '');
    expect(anyBundle).not.toBe(workflow);
    expect(problems(anyBundle)).toContain('deploy does not publish the bundle the freshness check picked');
    // round 4 (Neon P1): matrix job outputs, a step after the upload, an attempt-blind match
    const matrixOutputs = workflow.replace('    # no job outputs', '    outputs:\n      main: ${{ jobs.build.outputs.main }}\n    # no job outputs');
    expect(matrixOutputs).not.toBe(workflow);
    expect(problems(matrixOutputs)).toContain('build declares job outputs on a matrix job (its legs overwrite each other)');
    const legOutputs = leg.replace('\njobs:\n', '\n    outputs:\n      main:\n        value: ${{ jobs.build.outputs.main }}\njobs:\n');
    expect(problems(workflow, legOutputs)).toContain('pages-leg.yml declares outputs (matrix calls share one outputs map)');
    const afterUpload = leg.replace('          retention-days: 90\n', '          retention-days: 90\n      - run: echo done\n');
    expect(afterUpload).not.toBe(leg);
    expect(problems(workflow, afterUpload)).toContain('pages-leg.yml build has a step after its upload');
    const anyAttempt = workflow.replace('name === `dist-${b.branch}-${b.sha}-${context.runId}-${process.env.RUN_ATTEMPT}`', 'name.startsWith(`dist-${b.branch}-${b.sha}-${context.runId}-`)');
    expect(anyAttempt).not.toBe(workflow);
    expect(problems(anyAttempt)).toContain('assemble accepts a build from another attempt');
    const viaOutputs = workflow.replace('name: ${{ steps.find.outputs.main }}', 'name: ${{ needs.build.outputs.main }}');
    expect(problems(viaOutputs)).toContain('assemble reads the matrix job\'s outputs');
    // round 4 (Sol P3): the default one-pending-run queue
    const single = workflow.replace(/\n {2}# every push waits[^\n]*\n {2}queue: max\n/, '\n');
    expect(single).not.toBe(workflow);
    expect(problems(single)).toContain('the pages group keeps only one pending run (queue: max is missing)');
    expect(problems(workflow.replace('  cancel-in-progress: false\n  # every', '  cancel-in-progress: true\n  # every'))).toContain('a run may cancel the one in progress');
  });
});

// The workflow's own scripts

/** The `script: |` block of the github-script step with this id, dedented. */
function stepScript(yml: string, id: string): string {
  const lines = yml.split('\n');
  const at = lines.findIndex(line => line.trim() === `- id: ${id}` || line.trim() === `id: ${id}`);
  if (at < 0) throw new Error(`no step ${id}`);
  const start = lines.findIndex((line, i) => i > at && /^\s+script: \|\s*$/.test(line));
  const body: string[] = [];
  let indent = -1;
  for (const line of lines.slice(start + 1)) {
    if (line.trim() === '') { body.push(''); continue; }
    const lead = line.length - line.trimStart().length;
    if (indent < 0) indent = lead;
    if (lead < indent) break;
    body.push(line.slice(indent));
  }
  return body.join('\n');
}

interface World {
  /** Branch tips on GitHub now. */
  tips: Record<string, string>;
  /** What /deployed.json on the site says. */
  live: { branch: string; sha: string; run?: number; artifact?: string }[];
  /** Kept build artifacts (`dist-<branch>-<sha>`) and the run that made each. */
  kept?: Record<string, number>;
  /** Files in the assemble job's working directory. */
  files?: string[];
  /** Artifacts this run has uploaded so far (any attempt), in the order the API lists them. */
  runArtifacts?: { name: string; expired?: boolean }[];
  /** Round 5 (Fable): what the n-th listing of this run's artifacts returns (1-based), for a listing that lags. */
  listing?: (n: number) => { name: string; expired?: boolean }[];
  runId?: number;
  ref?: string;
  sha?: string;
  env?: Record<string, string>;
}

interface Outcome {
  outputs: Record<string, string>; failed?: string; warnings: string[];
  /** How many times the step listed the run's artifacts, and every pause it took (ms). */
  listings: number; pauses: number[];
}

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (...args: string[]) => (...args: unknown[]) => Promise<unknown>;

async function runStep(id: string, world: World): Promise<Outcome> {
  const out: Outcome = { outputs: {}, warnings: [], listings: 0, pauses: [] };
  const github = {
    rest: {
      repos: {
        async getBranch({ branch }: { branch: string }) {
          const sha = world.tips[branch];
          if (!sha) throw Object.assign(new Error('Branch not found'), { status: 404 });
          return { data: { commit: { sha } } };
        },
        async getPages() { return { data: { html_url: 'https://owner.github.io/night-shift/' } }; },
      },
      actions: {
        async listArtifactsForRepo({ name }: { name: string }) {
          const run = world.kept?.[name];
          return { data: { artifacts: run ? [{ name, expired: false, workflow_run: { id: run } }] : [] } };
        },
        listWorkflowRunArtifacts: 'listWorkflowRunArtifacts',
      },
    },
    async paginate(method: string, args: { run_id: number }) {
      expect(method).toBe('listWorkflowRunArtifacts');
      expect(args.run_id).toBe(world.runId ?? RUN);
      out.listings++;
      return (world.listing?.(out.listings) ?? world.runArtifacts ?? []).map(a => ({ expired: false, ...a }));
    },
  };
  const context = { repo: { owner: 'owner', repo: 'night-shift' }, ref: world.ref ?? 'refs/heads/main', sha: world.sha ?? '', runId: world.runId ?? RUN };
  const core = {
    setOutput(name: string, value: string) { out.outputs[name] = value; },
    setFailed(message: string) { out.failed = message; },
    warning(message: string) { out.warnings.push(message); },
    info() {},
    summary: { addRaw() { return this; }, async write() {} },
  };
  const fetch = async (url: string) => {
    expect(url).toMatch(/^https:\/\/owner\.github\.io\/night-shift\/deployed\.json\?run=/);
    return { ok: true, json: async () => world.live };
  };
  const files = new Set(world.files ?? []);
  const require = (name: string) => {
    if (name !== 'fs') throw new Error(`unexpected require(${name})`);
    return { existsSync: (path: string) => files.has(path) };
  };
  const process = { env: world.env ?? {} };
  // no real waiting: a pause is recorded and resolves at once
  const setTimeout = (resolve: () => void, ms: number) => { out.pauses.push(ms); resolve(); };
  await new AsyncFunction('github', 'context', 'core', 'fetch', 'require', 'process', 'setTimeout', stepScript(workflow, id))(github, context, core, fetch, require, process, setTimeout);
  return out;
}

const M1 = 'a'.repeat(40);
const M2 = 'b'.repeat(40);
const M3 = 'c'.repeat(40);
const P1 = '1'.repeat(40);
const P2 = '2'.repeat(40);
const RUN = 7;
/** The artifact a build leg of this run uploads, by attempt. */
const art = (branch: string, sha: string, attempt = 1) => `dist-${branch}-${sha}-${RUN}-${attempt}`;
const index = (name: string) => `dists/${name}/index.html`;
/** The assemble job's view of the build legs: the artifact each successful leg of this attempt named. */
const builtBy = (legs: Record<string, string>) => JSON.stringify({ main: '', develop: '', live: '', ...legs });
/** Run choose, then fresh, as the assemble and deploy jobs do. */
async function chooseThenFresh(world: World & { attempt?: number }, later: Pick<World, 'tips' | 'live'>) {
  const choose = await runStep('choose', { ...world, env: { RUN_ATTEMPT: String(world.attempt ?? 1), ...world.env } });
  const fresh = await runStep('fresh', {
    ...later,
    env: { PUBLISHED: choose.outputs.published!, BUNDLE: choose.outputs.bundle!, FALLBACK: choose.outputs.fallback!, FALLBACK_BUNDLE: choose.outputs.fallback_bundle! },
  });
  return { choose, fresh };
}

describe('a push gates only its own branch (Opus F3)', () => {
  it('a main push builds only main and keeps the live develop build', async () => {
    const pin = await runStep('pin', {
      ref: 'refs/heads/main', sha: M2, tips: { main: M2, develop: P1 },
      live: [{ branch: 'main', sha: M1 }, { branch: 'develop', sha: P1 }], kept: { [`dist-develop-${P1}`]: 41 },
    });
    expect(pin.failed).toBeUndefined();
    expect(JSON.parse(pin.outputs.build!)).toEqual([{ branch: 'main', sha: M2, gate: true }]);
    expect(JSON.parse(pin.outputs.keep!)).toEqual({ branch: 'develop', sha: P1, run: 41, name: `dist-develop-${P1}` });
  });

  it('a newer develop tip is built too, without gating main', async () => {
    const pin = await runStep('pin', {
      ref: 'refs/heads/main', sha: M2, tips: { main: M2, develop: P2 },
      live: [{ branch: 'main', sha: M1 }, { branch: 'develop', sha: P1 }], kept: { [`dist-develop-${P1}`]: 41 },
    });
    expect(JSON.parse(pin.outputs.build!)).toEqual([{ branch: 'main', sha: M2, gate: true }, { branch: 'develop', sha: P2, gate: false }]);
    // the develop tip fails its tests: main still publishes, develop keeps its last good build
    const choose = await runStep('choose', {
      tips: { main: M2, develop: P2 }, live: [],
      files: [index(art('main', M2)), `dists/dist-develop-${P1}/index.html`],
      env: { BUILD: pin.outputs.build!, BUILT: builtBy({ main: art('main', M2) }), PUSHED: 'main', KEEP: pin.outputs.keep!, RUN_ATTEMPT: '1' },
    });
    expect(choose.failed).toBeUndefined();
    expect(JSON.parse(choose.outputs.published!)).toEqual([
      { branch: 'main', sha: M2, dir: `dists/${art('main', M2)}`, run: RUN, artifact: art('main', M2) },
      { branch: 'develop', sha: P1, dir: `dists/dist-develop-${P1}`, run: 41, artifact: `dist-develop-${P1}` },
    ]);
    expect(choose.outputs.fallback).toBe('');
  });

  it('with no earlier build to keep, the other branch has to pass', async () => {
    const pin = await runStep('pin', { ref: 'refs/heads/develop', sha: P2, tips: { main: M1, develop: P2 }, live: [] });
    expect(JSON.parse(pin.outputs.build!)).toEqual([{ branch: 'main', sha: M1, gate: true }, { branch: 'develop', sha: P2, gate: true }]);
    const choose = await runStep('choose', {
      tips: { main: M1, develop: P2 }, live: [], files: [index(art('develop', P2))],
      env: { BUILD: pin.outputs.build!, BUILT: builtBy({ develop: art('develop', P2) }), PUSHED: 'develop', KEEP: '', RUN_ATTEMPT: '1' },
    });
    expect(choose.failed).toMatch(/main .* no earlier good build/);
  });

  it('the pushed branch failing publishes nothing', async () => {
    const build = JSON.stringify([{ branch: 'develop', sha: P2, gate: true }]);
    const choose = await runStep('choose', {
      tips: { main: M1, develop: P2 }, live: [], files: [`dists/dist-main-${M1}/index.html`],
      env: { BUILD: build, BUILT: builtBy({}), PUSHED: 'develop', KEEP: JSON.stringify({ branch: 'main', sha: M1, run: 3, name: `dist-main-${M1}` }), RUN_ATTEMPT: '1' },
    });
    expect(choose.failed).toMatch(/develop .* failed/);
    expect(choose.outputs.published).toBeUndefined();
  });

  it('runs only from main or develop', async () => {
    const pin = await runStep('pin', { ref: 'refs/heads/feature', sha: M1, tips: { main: M1 }, live: [] });
    expect(pin.failed).toMatch(/main or develop/);
  });
});

describe('a rerun never republishes an older commit (Sol P1)', () => {
  it('old event SHA, new branch tip: the rerun publishes nothing', async () => {
    // the run was for main M1; main has moved on to M3 since
    const choose = await runStep('choose', {
      tips: { main: M3, develop: P1 }, live: [{ branch: 'main', sha: M3 }, { branch: 'develop', sha: P1 }],
      files: [index(art('main', M1, 2)), `dists/dist-develop-${P1}/index.html`],
      env: { BUILD: JSON.stringify([{ branch: 'main', sha: M1, gate: true }]), BUILT: builtBy({ main: art('main', M1, 2) }), PUSHED: 'main', KEEP: JSON.stringify({ branch: 'develop', sha: P1, run: 41, name: `dist-develop-${P1}` }), RUN_ATTEMPT: '2' },
    });
    expect(choose.failed).toBeUndefined();
    expect(choose.outputs.published).toBe('');
    // "Re-run failed jobs" of the deploy alone reuses the old assembled site: the deploy check stops it
    const fresh = await runStep('fresh', {
      tips: { main: M3, develop: P1 }, live: [{ branch: 'main', sha: M3 }, { branch: 'develop', sha: P1 }],
      env: { PUBLISHED: JSON.stringify([{ branch: 'main', sha: M1 }, { branch: 'develop', sha: P1 }]), BUNDLE: 'pages-7-1' },
    });
    expect(fresh.outputs.publish).toBe('false');
    expect(fresh.warnings.join()).toMatch(/Superseded/);
  });

  it('an old kept build is stale once the other branch deployed a newer one', async () => {
    const fresh = await runStep('fresh', {
      tips: { main: M2, develop: P2 }, live: [{ branch: 'main', sha: M1 }, { branch: 'develop', sha: P2 }],
      env: { PUBLISHED: JSON.stringify([{ branch: 'main', sha: M2 }, { branch: 'develop', sha: P1 }]), BUNDLE: 'pages-7-1' },
    });
    expect(fresh.outputs.publish).toBe('false');
  });

  it('current tips, or the build the site already serves, publish', async () => {
    const fresh = await runStep('fresh', {
      tips: { main: M2, develop: P2 }, live: [{ branch: 'main', sha: M1 }, { branch: 'develop', sha: P1 }],
      env: { PUBLISHED: JSON.stringify([{ branch: 'main', sha: M2 }, { branch: 'develop', sha: P1 }]), BUNDLE: 'pages-7-1' },
    });
    expect(fresh.outputs.publish).toBe('true');
    expect(fresh.outputs.artifact).toBe('pages-7-1');
  });
});

const M0 = '0'.repeat(40);
const P0 = 'f'.repeat(40);

describe('a branch superseded mid-run falls back to its live build (Sol P1, round 3)', () => {
  it('main push, develop advances before the deploy: main publishes with the live develop', async () => {
    // main M1 is pushed; develop's tip P1 is newer than the live P0, so it is built too
    const pin = await runStep('pin', {
      ref: 'refs/heads/main', sha: M1, tips: { main: M1, develop: P1 },
      live: [{ branch: 'main', sha: M0 }, { branch: 'develop', sha: P0 }], kept: { [`dist-develop-${P0}`]: 11, [`dist-main-${M0}`]: 12 },
    });
    expect(JSON.parse(pin.outputs.build!)).toEqual([{ branch: 'main', sha: M1, gate: true }, { branch: 'develop', sha: P1, gate: false }]);
    // both pass; develop is pushed to P2 while this run assembles (its own run waits in the pages queue)
    const { choose, fresh } = await chooseThenFresh({
      tips: { main: M1, develop: P1 }, live: [],
      files: [index(art('main', M1)), index(art('develop', P1)), `dists/dist-develop-${P0}/index.html`],
      env: { BUILD: pin.outputs.build!, BUILT: builtBy({ main: art('main', M1), develop: art('develop', P1) }), PUSHED: 'main', KEEP: pin.outputs.keep! },
    }, { tips: { main: M1, develop: P2 }, live: [{ branch: 'main', sha: M0 }, { branch: 'develop', sha: P0 }] });
    expect(JSON.parse(choose.outputs.published!).map((b: { sha: string }) => b.sha)).toEqual([M1, P1]);
    expect(JSON.parse(choose.outputs.fallback!).map((b: { sha: string }) => b.sha)).toEqual([M1, P0]);
    expect(fresh.outputs.publish).toBe('true');
    expect(fresh.outputs.artifact).toBe(choose.outputs.fallback_bundle);
    expect(fresh.outputs.artifact).toBe('pages-7-1-fallback');
  });

  it('develop push, main advances before the deploy: develop publishes with the live main', async () => {
    const pin = await runStep('pin', {
      ref: 'refs/heads/develop', sha: P1, tips: { main: M1, develop: P1 },
      live: [{ branch: 'main', sha: M0 }, { branch: 'develop', sha: P0 }], kept: { [`dist-develop-${P0}`]: 11, [`dist-main-${M0}`]: 12 },
    });
    expect(JSON.parse(pin.outputs.build!)).toEqual([{ branch: 'main', sha: M1, gate: false }, { branch: 'develop', sha: P1, gate: true }]);
    const { choose, fresh } = await chooseThenFresh({
      tips: { main: M1, develop: P1 }, live: [],
      files: [index(art('main', M1)), index(art('develop', P1)), `dists/dist-main-${M0}/index.html`],
      env: { BUILD: pin.outputs.build!, BUILT: builtBy({ main: art('main', M1), develop: art('develop', P1) }), PUSHED: 'develop', KEEP: pin.outputs.keep! },
    }, { tips: { main: M2, develop: P1 }, live: [{ branch: 'main', sha: M0 }, { branch: 'develop', sha: P0 }] });
    expect(JSON.parse(choose.outputs.fallback!).map((b: { sha: string }) => b.sha)).toEqual([M0, P1]);
    expect(fresh.outputs.publish).toBe('true');
    expect(fresh.outputs.artifact).toBe('pages-7-1-fallback');
  });

  it('nothing advanced: the run publishes both new builds', async () => {
    const world = { tips: { main: M1, develop: P1 }, live: [{ branch: 'main', sha: M0 }, { branch: 'develop', sha: P0 }] };
    const { fresh } = await chooseThenFresh({
      ...world, files: [index(art('main', M1)), index(art('develop', P1)), `dists/dist-develop-${P0}/index.html`],
      env: { BUILD: JSON.stringify([{ branch: 'main', sha: M1, gate: true }, { branch: 'develop', sha: P1, gate: false }]), BUILT: builtBy({ main: art('main', M1), develop: art('develop', P1) }), PUSHED: 'main', KEEP: JSON.stringify({ branch: 'develop', sha: P0, run: 11, name: `dist-develop-${P0}` }) },
    }, world);
    expect(fresh.outputs.publish).toBe('true');
    expect(fresh.outputs.artifact).toBe('pages-7-1');
  });

  it('the pushed commit superseded: no bundle publishes', async () => {
    const { fresh } = await chooseThenFresh({
      tips: { main: M1, develop: P1 }, live: [],
      files: [index(art('main', M1)), index(art('develop', P1)), `dists/dist-develop-${P0}/index.html`],
      env: { BUILD: JSON.stringify([{ branch: 'main', sha: M1, gate: true }, { branch: 'develop', sha: P1, gate: false }]), BUILT: builtBy({ main: art('main', M1), develop: art('develop', P1) }), PUSHED: 'main', KEEP: JSON.stringify({ branch: 'develop', sha: P0, run: 11, name: `dist-develop-${P0}` }) },
    }, { tips: { main: M2, develop: P2 }, live: [{ branch: 'main', sha: M0 }, { branch: 'develop', sha: P0 }] });
    expect(fresh.outputs.publish).toBe('false');
  });

  it('the fallback is stale too (a newer build of that branch went live): no bundle publishes', async () => {
    const { fresh } = await chooseThenFresh({
      tips: { main: M1, develop: P1 }, live: [],
      files: [index(art('main', M1)), index(art('develop', P1)), `dists/dist-develop-${P0}/index.html`],
      env: { BUILD: JSON.stringify([{ branch: 'main', sha: M1, gate: true }, { branch: 'develop', sha: P1, gate: false }]), BUILT: builtBy({ main: art('main', M1), develop: art('develop', P1) }), PUSHED: 'main', KEEP: JSON.stringify({ branch: 'develop', sha: P0, run: 11, name: `dist-develop-${P0}` }) },
    }, { tips: { main: M1, develop: P2 }, live: [{ branch: 'main', sha: M0 }, { branch: 'develop', sha: P2 }] });
    expect(fresh.outputs.publish).toBe('false');
  });

  it('a site published with run and artifact names is kept by that exact artifact', async () => {
    const name = `dist-develop-${P0}-5-2`;
    const pin = await runStep('pin', {
      ref: 'refs/heads/main', sha: M1, tips: { main: M1, develop: P0 },
      live: [{ branch: 'main', sha: M0, run: 5, artifact: `dist-main-${M0}-5-2` }, { branch: 'develop', sha: P0, run: 5, artifact: name }],
      kept: { [name]: 5 },
    });
    expect(JSON.parse(pin.outputs.build!)).toEqual([{ branch: 'main', sha: M1, gate: true }]);
    expect(JSON.parse(pin.outputs.keep!)).toEqual({ branch: 'develop', sha: P0, run: 5, name });
    // an artifact of that name from another run is not the live build
    const other = await runStep('pin', {
      ref: 'refs/heads/main', sha: M1, tips: { main: M1, develop: P0 },
      live: [{ branch: 'develop', sha: P0, run: 5, artifact: name }], kept: { [name]: 6 },
    });
    expect(other.outputs.keep).toBe('');
  });
});

describe('a rerun uses only its own attempt\'s builds (Sol P2, round 3)', () => {
  it('an earlier attempt\'s artifact never stands in for a build that failed this attempt', async () => {
    // attempt 1 built develop P2 and failed later; attempt 2 reran the develop leg and it failed its tests.
    // Attempt 1's upload is still on the run, so the downloaded files hold it, but no leg of attempt 2 names it.
    const choose = await runStep('choose', {
      tips: { main: M1, develop: P2 }, live: [],
      files: [index(art('main', M1, 2)), index(art('develop', P2, 1)), `dists/dist-develop-${P0}/index.html`],
      env: {
        BUILD: JSON.stringify([{ branch: 'main', sha: M1, gate: true }, { branch: 'develop', sha: P2, gate: false }]),
        BUILT: builtBy({ main: art('main', M1, 2) }), PUSHED: 'main', RUN_ATTEMPT: '2',
        KEEP: JSON.stringify({ branch: 'develop', sha: P0, run: 11, name: `dist-develop-${P0}` }),
      },
    });
    expect(choose.failed).toBeUndefined();
    expect(JSON.parse(choose.outputs.published!).map((b: { sha: string }) => b.sha)).toEqual([M1, P0]);
    expect(choose.warnings.join()).toMatch(/failed; the site keeps/);
    // the pushed branch's leg failed this attempt: an earlier attempt's upload does not rescue it
    const pushedFailed = await runStep('choose', {
      tips: { main: M1, develop: P0 }, live: [], files: [index(art('main', M1, 1))],
      env: { BUILD: JSON.stringify([{ branch: 'main', sha: M1, gate: true }]), BUILT: builtBy({}), PUSHED: 'main', RUN_ATTEMPT: '2', KEEP: '' },
    });
    expect(pushedFailed.failed).toMatch(/main .* failed/);
  });

  it('a build named by another run or commit is not accepted', async () => {
    for (const wrong of [`dist-main-${M1}-6-1`, `dist-main-${M2}-${RUN}-1`, `dist-develop-${M1}-${RUN}-1`, `dist-main-${M1}-${RUN}-2`, `dist-main-${M1}-${RUN}-1-x`]) {
      const choose = await runStep('choose', {
        tips: { main: M1 }, live: [], files: [index(wrong)],
        env: { BUILD: JSON.stringify([{ branch: 'main', sha: M1, gate: true }]), BUILT: builtBy({ main: wrong }), PUSHED: 'main', RUN_ATTEMPT: '1', KEEP: '' },
      });
      expect(choose.failed, wrong).toMatch(/main .* failed/);
    }
  });

  it('each attempt uploads its Pages bundles under its own names', async () => {
    const names = [];
    for (const attempt of [1, 2, 3]) {
      const choose = await runStep('choose', {
        tips: { main: M1, develop: P1 }, live: [],
        files: [index(art('main', M1, attempt)), index(art('develop', P1, attempt)), `dists/dist-develop-${P0}/index.html`],
        env: {
          BUILD: JSON.stringify([{ branch: 'main', sha: M1, gate: true }, { branch: 'develop', sha: P1, gate: false }]),
          BUILT: builtBy({ main: art('main', M1, attempt), develop: art('develop', P1, attempt) }), PUSHED: 'main', RUN_ATTEMPT: String(attempt),
          KEEP: JSON.stringify({ branch: 'develop', sha: P0, run: 11, name: `dist-develop-${P0}` }),
        },
      });
      expect(choose.outputs.bundle).toBe(`pages-${RUN}-${attempt}`);
      names.push(choose.outputs.bundle, choose.outputs.fallback_bundle);
    }
    expect(names.every(Boolean)).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });
});

// Round 4

/** Model of GitHub's matrix job outputs (Neon P1): every leg evaluates the job's outputs, and they are merged into one
 * map in the order the legs finish, the last leg's value winning for each name. */
function mergedMatrixOutputs(legs: Record<string, string>[]): Record<string, string> {
  return Object.assign({}, ...legs);
}

/** One whole run, as GitHub would play it: pin, the build legs (a leg uploads only when `passes`), find, choose, fresh.
 * `state` is the repository and site; a publish updates the site and keeps the published artifacts. */
interface Site { tips: Record<string, string>; live: World['live']; kept: Record<string, number> }
async function wholeRun(state: Site, push: { branch: string; sha: string; runId: number }, passes: (sha: string, live: boolean) => boolean, order: 'as-pinned' | 'reversed' = 'as-pinned') {
  const base = { tips: state.tips, live: state.live, kept: state.kept, runId: push.runId };
  const pin = await runStep('pin', { ...base, ref: `refs/heads/${push.branch}`, sha: push.sha });
  if (pin.failed) return { pin };
  const build = JSON.parse(pin.outputs.build!) as { branch: string; sha: string; gate: boolean; live?: boolean }[];
  const uploads = build.filter(b => passes(b.sha, b.live === true)).map(b => ({ name: `dist-${b.branch}-${b.sha}-${push.runId}-1` }));
  if (order === 'reversed') uploads.reverse();
  const find = await runStep('find', { ...base, runArtifacts: uploads, env: { BUILD: pin.outputs.build!, RUN_ATTEMPT: '1' } });
  const keep = pin.outputs.keep ? JSON.parse(pin.outputs.keep) as { name: string } : null;
  const files = [...Object.values(find.outputs).filter(Boolean), ...(keep ? [keep.name] : [])].map(index);
  const choose = await runStep('choose', { ...base, files, env: { BUILD: pin.outputs.build!, BUILT: JSON.stringify(find.outputs), PUSHED: pin.outputs.pushed!, KEEP: pin.outputs.keep ?? '', RUN_ATTEMPT: '1' } });
  if (choose.failed || !choose.outputs.published) return { pin, find, choose };
  const fresh = await runStep('fresh', { ...base, env: { PUBLISHED: choose.outputs.published, BUNDLE: choose.outputs.bundle!, FALLBACK: choose.outputs.fallback!, FALLBACK_BUNDLE: choose.outputs.fallback_bundle! } });
  if (fresh.outputs.publish === 'true') {
    const list = JSON.parse(fresh.outputs.artifact === choose.outputs.bundle ? choose.outputs.published : choose.outputs.fallback!) as { branch: string; sha: string; run: number; artifact: string }[];
    state.live = list.map(({ branch, sha, run, artifact }) => ({ branch, sha, run, artifact }));
    for (const p of list) state.kept[p.artifact] = p.run;
  }
  return { pin, find, choose, fresh };
}

const liveSha = (state: Site, branch: string) => state.live.find(t => t.branch === branch)?.sha;

describe('the build legs may finish in any order (round 4, Neon P1)', () => {
  it('job-level outputs on a matrix lose the leg that finished first (the old layout)', () => {
    const mainLeg = { main: art('main', M1), develop: '' };
    const developLeg = { main: '', develop: art('develop', P1) };
    // whichever leg finishes last blanks the other's name, so the assemble job skipped that branch
    expect(mergedMatrixOutputs([mainLeg, developLeg]).main).toBe('');
    expect(mergedMatrixOutputs([developLeg, mainLeg]).develop).toBe('');
  });

  it('the assemble job finds every passing leg, whichever finished last', async () => {
    const build = JSON.stringify([{ branch: 'main', sha: M1, gate: true }, { branch: 'develop', sha: P1, gate: true }]);
    const names = [];
    for (const runArtifacts of [[{ name: art('main', M1) }, { name: art('develop', P1) }], [{ name: art('develop', P1) }, { name: art('main', M1) }]]) {
      const find = await runStep('find', { tips: {}, live: [], runArtifacts, env: { BUILD: build, RUN_ATTEMPT: '1' } });
      names.push(find.outputs);
    }
    expect(names[0]).toEqual({ main: art('main', M1), develop: art('develop', P1), live: '' });
    expect(names[1]).toEqual(names[0]);
  });

  it('the first develop run (no kept build) publishes both branches in either finishing order', async () => {
    for (const order of ['as-pinned', 'reversed'] as const) {
      const state: Site = { tips: { main: M1, develop: P1 }, live: [], kept: {} };
      const run = await wholeRun(state, { branch: 'develop', sha: P1, runId: 20 }, () => true, order);
      expect(run.choose?.failed, order).toBeUndefined();
      expect(state.live.map(t => t.sha), order).toEqual([M1, P1]);
    }
  });

  it('only this attempt\'s uploads count, and an expired upload is not one', async () => {
    const build = JSON.stringify([{ branch: 'main', sha: M1, gate: true }]);
    const rerun = await runStep('find', { tips: {}, live: [], runArtifacts: [{ name: art('main', M1, 1) }], env: { BUILD: build, RUN_ATTEMPT: '2' } });
    expect(rerun.outputs.main).toBe('');
    expect(rerun.warnings.join()).toMatch(/earlier attempt; use "Re-run all jobs"/);
    const expired = await runStep('find', { tips: {}, live: [], runArtifacts: [{ name: art('main', M1, 1), expired: true }], env: { BUILD: build, RUN_ATTEMPT: '1' } });
    expect(expired.outputs.main).toBe('');
  });
});

describe('a live build whose artifact expired is rebuilt through the tests (round 4, Sol P4)', () => {
  // the site serves develop P0 (run 5), but run 5's artifacts have expired
  const start = (): Site => ({ tips: { main: M1, develop: P2 }, live: [{ branch: 'main', sha: M0, run: 5, artifact: `dist-main-${M0}-5-1` }, { branch: 'develop', sha: P0, run: 5, artifact: `dist-develop-${P0}-5-1` }], kept: {} });

  it('pin rebuilds the live SHA beside the newer tip', async () => {
    const s = start();
    const pin = await runStep('pin', { ...s, ref: 'refs/heads/main', sha: M1 });
    expect(JSON.parse(pin.outputs.build!)).toEqual([{ branch: 'main', sha: M1, gate: true }, { branch: 'develop', sha: P2, gate: false }, { branch: 'develop', sha: P0, gate: false, live: true }]);
    expect(pin.outputs.keep).toBe('');
  });

  it('a failing develop tip no longer blocks a passing main: the rebuilt live develop is kept', async () => {
    const s = start();
    const run = await wholeRun(s, { branch: 'main', sha: M1, runId: 30 }, sha => sha !== P2);
    expect(run.choose?.failed).toBeUndefined();
    expect(run.choose?.warnings.join()).toMatch(/failed; the site keeps/);
    expect(s.live).toEqual([{ branch: 'main', sha: M1, run: 30, artifact: `dist-main-${M1}-30-1` }, { branch: 'develop', sha: P0, run: 30, artifact: `dist-develop-${P0}-30-1` }]);
    // and the next run keeps that rebuilt artifact instead of rebuilding again
    const pin = await runStep('pin', { ...s, ref: 'refs/heads/main', sha: M1 });
    expect(JSON.parse(pin.outputs.keep!)).toEqual({ branch: 'develop', sha: P0, run: 30, name: `dist-develop-${P0}-30-1` });
  });

  it('a passing tip publishes, with the rebuilt live build as the fallback bundle', async () => {
    const s = start();
    const run = await wholeRun(s, { branch: 'main', sha: M1, runId: 31 }, () => true);
    expect(JSON.parse(run.choose!.outputs.fallback!).map((b: { sha: string }) => b.sha)).toEqual([M1, P0]);
    expect(liveSha(s, 'develop')).toBe(P2);
  });

  it('both failing still fails the run, publishing nothing', async () => {
    const s = start();
    const run = await wholeRun(s, { branch: 'main', sha: M1, runId: 32 }, sha => sha === M1);
    expect(run.choose?.failed).toMatch(/develop .* no earlier good build/);
    expect(liveSha(s, 'main')).toBe(M0);
  });

  it('a live SHA that is still the tip is built once, as the tip', async () => {
    const pin = await runStep('pin', { ...start(), tips: { main: M1, develop: P0 }, ref: 'refs/heads/main', sha: M1 });
    expect(JSON.parse(pin.outputs.build!)).toEqual([{ branch: 'main', sha: M1, gate: true }, { branch: 'develop', sha: P0, gate: true }]);
  });
});

describe('every push waits its turn in the pages queue (round 4, Sol P3)', () => {
  /** GitHub's concurrency group: one run at a time; `single` keeps one pending run (a newer one replaces it), `max`
   * keeps up to 100 in arrival order. Returns the runs that execute, in order. */
  const schedule = (running: string, arrivals: string[], queue: 'single' | 'max'): string[] => {
    const pending: string[] = [];
    for (const run of arrivals) {
      if (queue === 'single') pending.splice(0, pending.length, run);
      else if (pending.length < 100) pending.push(run);
    }
    return [running, ...pending];
  };
  const queueMode = (yml: string): 'single' | 'max' => (/\nconcurrency:\n(?:(?: {2}[^\n]*)?\n)*? {2}queue: max\n/.test(yml) ? 'max' : 'single');

  // Sol's sequence: develop P1 is running, main M1 is queued, then develop P2 arrives and fails its tests
  const play = async (queue: 'single' | 'max') => {
    const state: Site = {
      tips: { main: M1, develop: P2 },
      live: [{ branch: 'main', sha: M0, run: 3, artifact: `dist-main-${M0}-3-1` }, { branch: 'develop', sha: P0, run: 3, artifact: `dist-develop-${P0}-3-1` }],
      kept: { [`dist-main-${M0}-3-1`]: 3, [`dist-develop-${P0}-3-1`]: 3 },
    };
    const pushes: Record<string, { branch: string; sha: string; runId: number }> = {
      P1: { branch: 'develop', sha: P1, runId: 41 }, M1: { branch: 'main', sha: M1, runId: 42 }, P2: { branch: 'develop', sha: P2, runId: 43 },
    };
    const ran = schedule('P1', ['M1', 'P2'], queue);
    for (const id of ran) await wholeRun(state, pushes[id]!, sha => sha !== P2);
    return { ran, state };
  };

  it('the workflow queues every run', () => {
    expect(queueMode(workflow)).toBe('max');
  });

  it('with the queue, the main push still reaches production when the later develop push fails', async () => {
    const { ran, state } = await play(queueMode(workflow));
    expect(ran).toEqual(['P1', 'M1', 'P2']);
    expect(liveSha(state, 'main')).toBe(M1);
    expect(liveSha(state, 'develop')).toBe(P0);
  });

  it('with the default one-pending-run group, M1 was replaced and production stayed on M0 (the old behaviour)', async () => {
    const { ran, state } = await play('single');
    expect(ran).toEqual(['P1', 'P2']);
    expect(liveSha(state, 'main')).toBe(M0);
  });
});

// Round 5 (Fable): the find step listed the run's artifacts once. This repo has seen the listing lag behind an upload
// (the note above the build job); a lag made the run report "tests, sweep or build failed" for a build that passed.
describe('the artifact listing may lag behind the uploads (round 5, Fable)', () => {
  const build = JSON.stringify([{ branch: 'main', sha: M1, gate: true }, { branch: 'develop', sha: P1, gate: true }]);
  const both = [{ name: art('main', M1) }, { name: art('develop', P1) }];

  it('lists again, a few seconds apart, until every build this attempt uploaded is listed', async () => {
    for (const shows of [2, 3]) {
      const find = await runStep('find', { tips: {}, live: [], listing: n => n < shows ? both.slice(0, 1) : both, env: { BUILD: build, BUILD_RESULT: 'success', RUN_ATTEMPT: '1' } });
      expect(find.outputs, `listed on call ${shows}`).toEqual({ main: art('main', M1), develop: art('develop', P1), live: '' });
      expect(find.listings).toBe(shows);
      expect(find.pauses).toEqual(Array(shows - 1).fill(5000));
      expect(find.warnings).toEqual([]);
    }
  });

  it('a lagging listing still publishes the passing push', async () => {
    const state = { tips: { main: M1, develop: P1 }, live: [], kept: {} } as Site;
    const pin = await runStep('pin', { ...state, ref: 'refs/heads/main', sha: M1, runId: RUN });
    const find = await runStep('find', { ...state, listing: n => n < 3 ? [] : both, env: { BUILD: pin.outputs.build!, BUILD_RESULT: 'success', RUN_ATTEMPT: '1' } });
    const choose = await runStep('choose', { ...state, files: Object.values(find.outputs).filter(Boolean).map(index), env: { BUILD: pin.outputs.build!, BUILT: JSON.stringify(find.outputs), BUILD_RESULT: 'success', PUSHED: 'main', KEEP: '', RUN_ATTEMPT: '1' } });
    expect(choose.failed).toBeUndefined();
    expect((JSON.parse(choose.outputs.published!) as { sha: string }[]).map(p => p.sha)).toContain(M1);
  });

  it('a build that never appears stops after five listings and says its artifact was not found', async () => {
    const find = await runStep('find', { tips: {}, live: [], listing: () => both.slice(1), env: { BUILD: build, BUILD_RESULT: 'success', RUN_ATTEMPT: '1' } });
    expect(find.listings).toBe(5);
    expect(find.pauses).toEqual([5000, 5000, 5000, 5000]);
    expect(find.outputs.main).toBe('');
    expect(find.warnings.join('\n')).toMatch(/every build leg passed, but dist-main-\w+-7-1 was not listed after 5 listings/);
    const choose = await runStep('choose', { tips: { main: M1, develop: P1 }, live: [], files: [index(art('develop', P1))], env: { BUILD: build, BUILT: JSON.stringify(find.outputs), BUILD_RESULT: 'success', PUSHED: 'main', KEEP: '', RUN_ATTEMPT: '1' } });
    expect(choose.failed).toMatch(/every build leg passed, but its build artifact was not found; nothing is published/);
    expect(choose.failed).not.toMatch(/tests, sweep or build failed/);
  });

  it('a leg that failed still reads as a failed build, after the same bounded wait', async () => {
    const find = await runStep('find', { tips: {}, live: [], listing: () => both.slice(1), env: { BUILD: build, BUILD_RESULT: 'failure', RUN_ATTEMPT: '1' } });
    expect(find.listings).toBe(5);
    expect(find.warnings.join('\n')).not.toMatch(/every build leg passed/);
    const choose = await runStep('choose', { tips: { main: M1, develop: P1 }, live: [], files: [index(art('develop', P1))], env: { BUILD: build, BUILT: JSON.stringify(find.outputs), BUILD_RESULT: 'failure', PUSHED: 'main', KEEP: '', RUN_ATTEMPT: '1' } });
    expect(choose.failed).toMatch(/its tests, sweep or build failed; nothing is published/);
  });

  it('every build listed at once: one listing, no pause', async () => {
    const find = await runStep('find', { tips: {}, live: [], runArtifacts: both, env: { BUILD: build, BUILD_RESULT: 'success', RUN_ATTEMPT: '1' } });
    expect(find.listings).toBe(1);
    expect(find.pauses).toEqual([]);
  });
});
