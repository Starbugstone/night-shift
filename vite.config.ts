import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PRELOAD_ART } from './src/art-manifest';
import { defineConfig } from 'vitest/config';
import { testWorkers } from './scripts/workers.mjs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// Relative base so the build works on GitHub Pages under /night-shift/.
export default defineConfig({
  base: './',
  // Keep the illustrated cast and rooms in the same versioned download as the game. Hundreds
  // of individual, revalidated image requests could outlast the loading screen on a phone.
  plugins: [{
    name: 'night-shift-art',
    resolveId(id) {
      if (id === 'virtual:night-shift-art') return '\0' + id;
    },
    load(id) {
      if (id !== '\0virtual:night-shift-art') return;
      const art = Object.fromEntries(PRELOAD_ART.map(key => {
        const path = fileURLToPath(new URL(`./public/art/${key}.svg`, import.meta.url));
        this.addWatchFile(path);
        return [key, readFileSync(path, 'utf8')];
      }));
      return `export default ${JSON.stringify(art)}`;
    },
  }],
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
