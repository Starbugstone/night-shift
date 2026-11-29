// The fast tier (`npm run test:fast`, review/dev-speed-joint.md S6): every test file except the HEAVY ones
// (scripts/heavy-tests.mjs), for the edit-test loop. Never the gate: `npm run test:full` runs everything.
// A file missing from HEAVY runs here, so the list fails safe.
import { configDefaults, defineConfig, mergeConfig } from 'vitest/config';
import base from './vite.config';
import { HEAVY } from './scripts/heavy-tests.mjs';

export default mergeConfig(base, defineConfig({ test: { exclude: [...configDefaults.exclude, ...HEAVY] } }));
