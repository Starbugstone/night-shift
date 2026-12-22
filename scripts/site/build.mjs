#!/usr/bin/env node
// The site's own pictures, made from the game's art: public/site/ (icon.svg, the PNG icons, the link preview).
//   source ~/.local/share/claude-media-tools/env.sh && node scripts/site/build.mjs
// Run it again after changing Zib's portrait, the logo or the opening film's "incident" keyframe.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = `${root}public/site/`;
mkdirSync(out, { recursive: true });
const read = (path) => readFileSync(root + path);
const uri = (path, type) => `data:${type};base64,${read(path).toString('base64')}`;

// Zib on a night-sky tile. `inset` keeps a maskable icon's face inside the circle every launcher keeps.
const zib = read('public/art/ui/zib_portrait.svg').toString();
const viewBox = /viewBox="([^"]+)"/.exec(zib)[1];
const face = zib.replace(/^[^]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const tile = (radius, inset) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="sky" cy="42%"><stop offset="0" stop-color="#4a4a96"/><stop offset="1" stop-color="#171236"/></radialGradient><clipPath id="tile"><rect width="512" height="512" rx="${radius}"/></clipPath></defs><g clip-path="url(#tile)"><rect width="512" height="512" fill="url(#sky)"/><g fill="#e7f2ff"><circle cx="58" cy="90" r="6"/><circle cx="452" cy="60" r="5"/><circle cx="470" cy="300" r="6"/><circle cx="36" cy="330" r="5"/></g><svg x="${inset}" y="${inset}" width="${512 - inset * 2}" height="${512 - inset * 2}" viewBox="${viewBox}">${face}</svg></g></svg>\n`;
const icon = tile(112, 14);
writeFileSync(`${out}icon.svg`, icon);

const page = (body, css = '') => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: F; src: url(${uri('src/assets/font/fredoka-bold.woff2', 'font/woff2')}); }
html, body { margin: 0; overflow: hidden } svg { display: block; width: 100vw; height: 100vh } ${css}</style>${body}`;
const preview = page(`<img id="film" src="${uri('public/film/opening/incident.webp', 'image/webp')}"><div id="fade"></div>
<img id="logo" src="${uri('public/art/ui/logo.svg', 'image/svg+xml')}"><p>Abduct the sleepers.<br>Don’t wake them up.</p>`, `
body { background: #120d2b }
#film { position: absolute; right: 0; top: 0; width: 520px; height: 630px; object-fit: cover; object-position: 50% 18% }
#fade { position: absolute; right: 330px; top: 0; width: 200px; height: 630px; background: linear-gradient(90deg, #120d2b 5%, #120d2b00) }
#logo { position: absolute; left: 36px; top: 96px; width: 690px }
p { position: absolute; left: 76px; top: 400px; margin: 0; font: 46px/1.25 F; color: #f3ecff }`);

const browser = await chromium.launch();
for (const [name, w, h, html] of [
  ['icon-32.png', 32, 32, page(icon)],
  ['icon-192.png', 192, 192, page(icon)],
  ['icon-512.png', 512, 512, page(icon)],
  ['icon-maskable-512.png', 512, 512, page(tile(0, 70))],
  ['apple-touch-icon.png', 180, 180, page(tile(0, 14))],
  ['link-preview.jpg', 1200, 630, preview],
]) {
  const tab = await browser.newPage({ viewport: { width: w, height: h } });
  await tab.setContent(html);
  await tab.evaluate(async () => { await document.fonts.load('46px F'); await Promise.all([...document.images].map((i) => i.decode())); });
  await tab.screenshot({ path: out + name, omitBackground: true, ...(name.endsWith('.jpg') ? { type: 'jpeg', quality: 88 } : {}) });
  await tab.close();
}
await browser.close();
