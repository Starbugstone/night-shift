#!/usr/bin/env node
// Gate runs walk everything (review/dev-speed-joint.md T2b): `node scripts/gate-env.mjs full|release` runs the full
// suite or the 20-seed release sweep with every subset override cleared from the environment, and refuses extra
// arguments (a file filter or `-t` would make a partial run look like a gate). `npm run test:full` and
// `npm run difficulty:release` call it. For a subset, use `npm run test:area -- <files>`, `npm run difficulty`
// or `npm run difficulty:subset`: those are feedback, never the gate.
// tests/shell-gate-env.test.ts fails when a test reads an environment variable that is in neither list below.
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Variables that narrow or change what the tests check: a gate run clears them. */
export const SUBSET_ENV = [
  'DIFFICULTY_LEVELS', // a level subset of the difficulty suite and the release sweep
  'DIFFICULTY_SEEDS', // seed count (the gate runs 6 in the suite, 20 in the sweep)
  'VITE_TRAINING_SEEDS', // seed count of tests/levels-training-switch.test.ts
  'PARITY_RECORD', // records the F6 parity golden instead of checking it
];

/** Variables tests read that change only where output goes or how fast it runs: a gate run keeps them. */
export const OUTPUT_ENV = [
  'DIFFICULTY_OUT', // where the difficulty reports are written
  'DIFFICULTY_JOBS', // release sweep processes at once
  'ENTRY_TABLE', // tests/flight-ring-average-entry.test.ts writes its table there
  'PILL_TABLE', // tests/flight-pill-view.test.ts writes its table there
  'NIGHT_SHIFT_WORKERS', // vitest workers (scripts/workers.mjs)
];

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GATES = {
  full: [join(root, 'node_modules', '.bin', 'vitest'), ['run']],
  release: [process.execPath, [join(root, 'scripts', 'difficulty-release.mjs')]],
};

/** The gate environment: `env` without SUBSET_ENV, and the names it dropped. */
export function gateEnv(env) {
  const out = { ...env };
  const dropped = SUBSET_ENV.filter((name) => out[name] !== undefined);
  for (const name of dropped) delete out[name];
  return { env: out, dropped };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [gate, ...extra] = process.argv.slice(2);
  if (!Object.hasOwn(GATES, gate ?? '') || extra.length) {
    console.error(`gate-env: usage: node scripts/gate-env.mjs ${Object.keys(GATES).join('|')} (no other arguments: a gate walks everything;`
      + ' for a subset use npm run test:area -- <files>, npm run difficulty or npm run difficulty:subset)');
    process.exit(2);
  }
  const { env, dropped } = gateEnv(process.env);
  for (const name of dropped) console.error(`gate-env: ignoring ${name}=${process.env[name]}: a gate run checks every level, seed and case`);
  const [cmd, args] = GATES[gate];
  const child = spawn(cmd, args, { cwd: root, env, stdio: 'inherit' });
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => child.kill(sig));
  child.on('close', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
}
