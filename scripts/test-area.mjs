#!/usr/bin/env node
// `npm run test:area -- <test files or filters> [vitest options]`: the guards your change touches (the rows of
// docs/REGRESSIONS.md it names), while you work. Feedback, never the gate. It needs at least one filter (with none,
// vitest would run the whole suite outside the heavy lock), a filter that matches nothing fails
// (passWithNoTests: false), and a selection that includes a HEAVY file waits for the host's heavy lock (scripts/heavy.sh).
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HEAVY } from './heavy-tests.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const filters = args.filter((a) => !a.startsWith('-'));
if (!filters.length) {
  console.error('test:area: name the test files to run, e.g. npm run test:area -- tests/abduct-spawn.test.ts'
    + ' (the whole suite is npm run test:full; the fast tier is npm run test:fast)');
  process.exit(2);
}
// vitest keeps a file when its path contains a filter
const heavy = HEAVY.filter((file) => filters.some((f) => file.includes(f.replace(/^\.\//, ''))));
const vitest = join(root, 'node_modules', '.bin', 'vitest');
const [cmd, cmdArgs] = heavy.length
  ? ['bash', [join(root, 'scripts', 'heavy.sh'), vitest, 'run', ...args]]
  : [vitest, ['run', ...args]];
if (heavy.length) console.error(`test:area: ${heavy.length} heavy file(s) selected (${heavy.slice(0, 3).join(', ')}${heavy.length > 3 ? ', …' : ''}): taking the heavy lock`);
const child = spawn(cmd, cmdArgs, { cwd: root, stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => child.kill(sig));
child.on('close', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
