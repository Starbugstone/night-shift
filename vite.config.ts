import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { testWorkers } from './scripts/workers.mjs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// Relative base so the build works on GitHub Pages under /night-shift/.
export default defineConfig({
  base: './',
  // node_modules is symlinked into every worktree; a cache there is shared by every checkout and the release
  // sweep's children, which rewrite each other's test order (review/dev-speed-joint.md T1). Keep it per checkout.
  cacheDir: '.cache/vite',
  // The title's build label reads this (src/core/version.ts).
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // A selection that matches nothing, or a file that registers no test, fails instead of passing empty.
    passWithNoTests: false,
    // NIGHT_SHIFT_WORKERS, else min(CPUs − 1, free RAM ÷ 0.5 GB): scripts/workers.mjs
    maxWorkers: testWorkers(),
  },
});
