import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PRELOAD_ART } from './src/art-manifest';
import { defineConfig } from 'vitest/config';
import { testWorkers } from './scripts/workers.mjs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const artModule = 'virtual:night-shift-art';
const artId = '\0' + artModule;

function svgSource(key: string): string {
  try {
    return readFileSync(new URL(`./public/art/${key}.svg`, import.meta.url), 'utf8');
  } catch (cause) {
    throw new Error(`Cannot read artwork "${key}". Check public/art/${key}.svg and PRELOAD_ART.`, { cause });
  }
}

// Relative base so the build works on GitHub Pages under /night-shift/.
export default defineConfig({
  base: './',
  // Preload one versioned pack alongside the game. Code changes can reuse the cached illustrations.
  build: {
    rollupOptions: {
      output: { manualChunks: id => id === artId ? 'night-shift-art' : undefined },
    },
  },
  plugins: [{
    name: 'night-shift-art',
    transformIndexHtml(html) {
      // One small inline saucer appears before the scripts download, in either language.
      return html.replace('<!-- launch-saucer -->', () => svgSource('flight/saucer_top'));
    },
    resolveId(id) {
      if (id === artModule) return artId;
    },
    load(id) {
      if (id !== artId) return;
      const art = Object.fromEntries(PRELOAD_ART.map(key => {
        this.addWatchFile(fileURLToPath(new URL(`./public/art/${key}.svg`, import.meta.url)));
        return [key, svgSource(key)];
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
