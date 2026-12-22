// The site's own files: the tab icon, the home-screen install and the picture a shared link shows (index.html).
import { describe, expect, it } from 'vitest';
import html from '../index.html?raw';
import manifestText from '../public/site/app.webmanifest?raw';

const files = Object.keys(import.meta.glob('../public/site/*')).map((path) => path.split('/').pop()!);
const PRODUCTION = 'https://nightshift.starbugstone.com/';

describe('site files', () => {
  it('every icon, manifest and preview the page names is in public/site', () => {
    const named = [...html.matchAll(/(?:href|content)="[^"]*\/site\/([^"]+)"/g)].map((m) => m[1]!);
    expect(named.length).toBeGreaterThanOrEqual(5);
    for (const name of named) expect(files, name).toContain(name);
  });

  it('the page’s own links are relative, so /preprod/ and the root both work; previews use the whole address', () => {
    for (const [tag] of html.matchAll(/<link [^>]+>/g)) expect(tag).toContain('href="./');
    expect(html).toContain(`property="og:image" content="${PRODUCTION}site/link-preview.jpg"`);
  });

  it('the install manifest opens the game upright, with icons that exist and one a launcher may mask', () => {
    const manifest = JSON.parse(manifestText) as { start_url: string; scope: string; display: string; orientation: string; icons: { src: string; purpose?: string }[] };
    expect(manifest).toMatchObject({ start_url: '../', scope: '../', display: 'standalone', orientation: 'portrait' });
    for (const { src } of manifest.icons) expect(files, src).toContain(src);
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  });
});
