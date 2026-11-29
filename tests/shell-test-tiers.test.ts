// review/dev-speed-joint.md S2, S6, T2b: the test tiers stay honest. A gate run (npm run test:full,
// npm run difficulty:release) clears every environment variable that narrows what the tests check, so every
// variable a test reads must be classified in scripts/gate-env.mjs; the fast tier leaves out only real files.
import { describe, expect, it } from 'vitest';
import { OUTPUT_ENV, SUBSET_ENV, gateEnv } from '../scripts/gate-env.mjs';
import { HEAVY } from '../scripts/heavy-tests.mjs';

const sources = import.meta.glob<string>(['./**/*.ts', '../src/**/*.ts'], { query: '?raw', import: 'default', eager: true });
const testFiles = new Set(Object.keys(import.meta.glob('./**/*.test.ts')).map((path) => `tests/${path.slice(2)}`));
const ENV_READ = /(?:process\??\.env\??|import\.meta\.env\??)\.([A-Za-z_][A-Za-z0-9_]*)/g;
/** Vite's own import.meta.env fields, and names that only appear inside quoted workflow text. */
const NOT_OVERRIDES: Record<string, string> = {
  BASE_URL: 'vite', DEV: 'vite', MODE: 'vite', PROD: 'vite', SSR: 'vite',
  RUN_ATTEMPT: 'pages.yml text quoted by tests/shell-pages-deploy.test.ts',
};

describe('gate environment', () => {
  it('every environment variable a test or the game reads is classified for gate runs', () => {
    const unclassified = new Set<string>();
    for (const [file, text] of Object.entries(sources)) {
      for (const m of text.matchAll(ENV_READ)) {
        const name = m[1]!;
        if (!SUBSET_ENV.includes(name) && !OUTPUT_ENV.includes(name) && !(name in NOT_OVERRIDES)) unclassified.add(`${name} (${file})`);
      }
    }
    expect([...unclassified], 'add each to SUBSET_ENV (a gate clears it) or OUTPUT_ENV in scripts/gate-env.mjs').toEqual([]);
  });

  it('a gate run drops every subset override and keeps the rest', () => {
    const env: Record<string, string | undefined> = { DIFFICULTY_OUT: 'out', PATH: '/bin' };
    for (const name of SUBSET_ENV) env[name] = '1';
    const gated = gateEnv(env);
    expect(gated.dropped).toEqual([...SUBSET_ENV]);
    for (const name of SUBSET_ENV) expect(gated.env[name], name).toBeUndefined();
    expect(gated.env).toEqual({ DIFFICULTY_OUT: 'out', PATH: '/bin' });
    expect(SUBSET_ENV).toEqual(expect.arrayContaining(['DIFFICULTY_LEVELS', 'DIFFICULTY_SEEDS']));
  });
});

describe('fast tier', () => {
  it('leaves out only test files that exist, each once', () => {
    expect(HEAVY.filter((file) => !testFiles.has(file))).toEqual([]);
    expect(new Set(HEAVY).size).toBe(HEAVY.length);
  });

  it('leaves out the six difficulty parts and keeps more files than it leaves out', () => {
    for (let i = 0; i < 6; i++) expect(HEAVY).toContain(`tests/levels-difficulty.p${i}.test.ts`);
    expect(HEAVY.length * 3).toBeLessThan(testFiles.size);
  });
});
