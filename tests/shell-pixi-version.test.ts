// REGRESSIONS E27: src/core/gfx/pixi-fixes.ts patches Pixi internals (initGpuText, the text cache's
// _activeTextures). Its feature checks fall back to doing nothing when a name changes, so a Pixi bump could silently
// bring the blank-text-after-app-switch bug back. Changing the version must fail here until someone re-checks them.
import { describe, expect, it } from 'vitest';

// node modules by name: the project has no node types (tests/difficulty/band-suite.ts does the same)
const nodeFs = 'node:fs';
const { readFileSync } = await import(/* @vite-ignore */ nodeFs) as { readFileSync(p: URL, enc: 'utf8'): string };

const PATCHED_FOR = '8.22.0';

describe('Pixi version the patches were checked against (E27)', () => {
  it('package.json pins pixi.js exactly', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { dependencies: Record<string, string> };
    expect(pkg.dependencies['pixi.js'], 'pin pixi.js to an exact version').toBe(PATCHED_FOR);
  });

  it('the installed pixi.js is the version the patches were checked against', () => {
    const file = new URL('../node_modules/pixi.js/package.json', import.meta.url);
    const installed = (JSON.parse(readFileSync(file, 'utf8')) as { version: string }).version;
    expect(installed, `pixi.js changed: re-check every patch in src/core/gfx/pixi-fixes.ts (E27), then update PATCHED_FOR`).toBe(PATCHED_FOR);
  });
});
