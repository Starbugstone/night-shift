// Evidence journey for souvenir art (docs/GDD-9-trophy-room.md), run by .claude/skills/verify-night-shift/scripts/verify.mjs:
// every souvenir filed, then
// - `shelf-<lang>-<n>.png`: the trophy room's Souvenirs wing, one phone screen per scroll stop, and `shelves-<lang>.png`,
//   those screens side by side;
// - `card-<lang>-<item>.png`: the exhibit card of each CARDS item (`;` apart);
// - `badges-1x.png` / `badges-2x.png`: every souvenir on the hunt badge (the real badge painter and `huntIconSize`), on
//   map green and on night blue, and `slots-1x.png` / `slots-2x.png`: every souvenir at its trophy-slot size on the
//   slot's own colours. 1× is a 375 px phone (25/36 of the 540 px canvas); the art is rasterised at that size, as the
//   game does. `MARK` (`;` apart item ids) labels those cells in bold amber (maroon on the light rows).
// - `fallbacks-2x.png`: every souvenir's painted fallback (`MARK_FALLBACK` labels cells in amber);
// - with `PAIR_WITH=<dir of an earlier run>`: `pairs-1x.png` / `pairs-2x.png`, before → after for each MARK item.
// SHEET_LANG=en|fr (the sheets are drawn once, in English).
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const lang = process.env.SHEET_LANG === 'fr' ? 'fr' : 'en';
const list = (name) => (process.env[name] ?? '').split(';').map((s) => s.trim()).filter(Boolean);
const cards = list('CARDS');
const mark = list('MARK');
const slug = (s) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');

/** Runs in the page: draws one sheet and returns its PNG as a data URL. */
async function drawSheet({ kind, zoom, mark }) {
  const [{ trophyCatalog }, { paintHuntBadge, huntIconSize }, { HUNT_BADGE }, { fitArtSize }] = await Promise.all([
    import('/src/ui/trophy-data.ts'), import('/src/flight/views/hunt-marker.ts'), import('/src/flight/hunt.ts'),
    import('/src/ui/views/trophy-art.ts'),
  ]);
  const slots = trophyCatalog().flatMap((sec) => sec.slots);
  const images = await Promise.all(slots.map((s) => new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = '/art/' + s.artKey + '.svg';
  })));
  const k = zoom * 25 / 36; // logical px -> sheet px
  const COLS = 8;
  const cw = 132, ch = kind === 'badge' ? 150 : 146; // logical px per cell
  const rows = Math.ceil(slots.length / COLS);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(COLS * cw * k);
  canvas.height = Math.round(rows * ch * k);
  const g = canvas.getContext('2d');
  const pad = 6;
  const badge = document.createElement('canvas');
  badge.width = Math.ceil(((HUNT_BADGE.r + pad) * 2) * k);
  badge.height = Math.ceil(((HUNT_BADGE.r + pad) * 2 + 4) * k);
  const bg = badge.getContext('2d');
  bg.scale(k, k);
  paintHuntBadge(bg);
  slots.forEach((s, i) => {
    const col = i % COLS, row = Math.floor(i / COLS);
    const x = Math.round(col * cw * k), y = Math.round(row * ch * k);
    const w = Math.round(cw * k), h = Math.round(ch * k);
    const img = images[i];
    if (kind === 'badge') {
      // map green and night blue, row about: the two grounds a badge sits on most
      g.fillStyle = row % 2 ? '#8f9cc8' : '#2c4636';
      g.fillRect(x, y, w, h);
      const cx = x + w / 2, cy = y + (HUNT_BADGE.r + pad + 6) * k;
      g.drawImage(badge, Math.round(cx - (HUNT_BADGE.r + pad) * k), Math.round(cy - (HUNT_BADGE.r + pad) * k));
      const size = { w: 0, h: 0 };
      huntIconSize(s.artW, s.artH, size);
      if (img) g.drawImage(img, cx - size.w * k / 2, cy - size.h * k / 2, size.w * k, size.h * k);
    } else {
      g.fillStyle = '#0d0a26';
      g.fillRect(x, y, w, h);
      // the found slot of buildSlotCard: 148 × 120, the art fitted into 104 × 54 round (74, 42)
      const sx = x + Math.round((cw - 124) / 2 * k), sy = y + Math.round(6 * k);
      g.save();
      g.translate(sx, sy);
      g.scale(k, k);
      g.beginPath();
      g.roundRect(0, 0, 124, 88, 14);
      g.fillStyle = '#182446';
      g.fill();
      g.strokeStyle = 'rgba(124,255,203,0.48)';
      g.lineWidth = 2;
      g.stroke();
      const glow = g.createRadialGradient(62, 42, 0, 62, 42, 50);
      glow.addColorStop(0, 'rgba(124,255,203,0.18)');
      glow.addColorStop(1, 'rgba(124,255,203,0)');
      g.fillStyle = glow;
      g.fillRect(8, 6, 108, 72);
      g.restore();
      const fit = fitArtSize(s.artW, s.artH, 104, 54, 2.1);
      if (img) g.drawImage(img, sx + (62 - fit.w / 2) * k, sy + (42 - fit.h / 2) * k, fit.w * k, fit.h * k);
    }
    const marked = mark.includes(s.itemId);
    g.font = (marked ? '700 ' : '') + Math.round(10 * zoom) + 'px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const light = kind === 'badge' && row % 2 === 1;
    g.fillStyle = marked ? (light ? '#7a1238' : '#ffd36e') : light ? '#1b1433' : '#ffffff';
    const base = y + h - Math.round(15 * zoom);
    g.fillText(s.itemId.slice(0, 20), x + w / 2, base, w - 2);
    g.fillText(s.artW + '×' + s.artH + ' · #' + String(s.levelNum).padStart(2, '0'), x + w / 2, base + Math.round(11 * zoom), w - 2);
  });
  const cells = slots.map((s, i) => ({ id: s.itemId, key: s.artKey, x: Math.round((i % COLS) * cw * k), y: Math.round(Math.floor(i / COLS) * ch * k), w: Math.round(cw * k), h: Math.round(ch * k) }));
  return { png: canvas.toDataURL('image/png'), cells };
}

/** Runs in the page: every souvenir's painted fallback (what shows when its SVG fails to load), on paper and on the slot's navy. */
async function drawFallbacks({ zoom, mark }) {
  const [{ trophyCatalog }, { paintTrophyFallback, fitArtSize }] = await Promise.all([
    import('/src/ui/trophy-data.ts'), import('/src/ui/views/trophy-art.ts'),
  ]);
  const slots = trophyCatalog().flatMap((sec) => sec.slots);
  const k = zoom * 25 / 36, COLS = 8, cw = 132, ch = 146;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(COLS * cw * k);
  canvas.height = Math.round(Math.ceil(slots.length / COLS) * ch * k);
  const g = canvas.getContext('2d');
  slots.forEach((s, i) => {
    const x = Math.round((i % COLS) * cw * k), y = Math.round(Math.floor(i / COLS) * ch * k);
    const w = Math.round(cw * k), h = Math.round(ch * k);
    g.fillStyle = '#F4EFE2';
    g.fillRect(x, y, w / 2, h);
    g.fillStyle = '#182446';
    g.fillRect(x + w / 2, y, w - w / 2, h);
    const fit = fitArtSize(s.artW, s.artH, 60, 54, 2.1);
    for (const cx of [x + w / 4, x + w * 3 / 4]) {
      g.save();
      g.translate(cx - fit.w * k / 2, y + (50 - fit.h / 2) * k);
      g.scale(k, k);
      paintTrophyFallback(g, s.artKey, fit.w, fit.h);
      g.restore();
    }
    const marked = mark.includes(s.itemId);
    g.font = (marked ? '700 ' : '') + Math.round(10 * zoom) + 'px sans-serif';
    g.textAlign = 'center';
    g.fillStyle = marked ? '#ffd36e' : '#ffffff';
    g.fillRect(x, y + h - Math.round(28 * zoom), w, Math.round(28 * zoom));
    g.fillStyle = '#1b1433';
    g.fillRect(x + 1, y + h - Math.round(28 * zoom), w - 2, Math.round(28 * zoom) - 1);
    g.fillStyle = marked ? '#ffd36e' : '#ffffff';
    g.fillText(s.itemId.slice(0, 20), x + w / 2, y + h - Math.round(15 * zoom), w - 2);
    g.fillText(s.artKey.replace('room/', '').slice(0, 22), x + w / 2, y + h - Math.round(4 * zoom), w - 2);
  });
  return canvas.toDataURL('image/png');
}

/** Runs in the page: `shots` (data URLs) side by side, `cols` to a row. */
async function tile({ shots, cols }) {
  const images = await Promise.all(shots.map((src) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.src = src; })));
  const w = images[0].width, h = images[0].height, gap = 8;
  const rows = Math.ceil(images.length / cols);
  const canvas = document.createElement('canvas');
  canvas.width = cols * w + (cols - 1) * gap;
  canvas.height = rows * h + (rows - 1) * gap;
  const g = canvas.getContext('2d');
  g.fillStyle = '#1b1433';
  g.fillRect(0, 0, canvas.width, canvas.height);
  images.forEach((img, i) => g.drawImage(img, (i % cols) * (w + gap), Math.floor(i / cols) * (h + gap)));
  return canvas.toDataURL('image/png');
}

/** Runs in the page: before → after cells of the marked items, badge row over slot row. */
async function pairs({ sheets, ids, zoom }) {
  const load = (src) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.src = src; });
  const img = {};
  for (const [name, s] of Object.entries(sheets)) img[name] = await load(s.png);
  const cell = (name, id) => sheets[name].cells.find((c) => c.id === id);
  const sample = sheets.afterBadge.cells[0];
  const gap = Math.round(22 * zoom), padX = Math.round(10 * zoom), head = Math.round(18 * zoom);
  const pw = sample.w * 2 + gap, COLS = 4;
  const ph = head + sample.h + sheets.afterSlot.cells[0].h + Math.round(8 * zoom);
  const rows = Math.ceil(ids.length / COLS);
  const canvas = document.createElement('canvas');
  canvas.width = COLS * (pw + padX) + padX;
  canvas.height = rows * ph + padX;
  const g = canvas.getContext('2d');
  g.fillStyle = '#0d0a26';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.textAlign = 'center';
  ids.forEach((id, i) => {
    const x = padX + (i % COLS) * (pw + padX), y = Math.floor(i / COLS) * ph;
    g.fillStyle = '#ffd36e';
    g.font = '700 ' + Math.round(11 * zoom) + 'px sans-serif';
    g.fillText(id + '   before → after', x + pw / 2, y + head - Math.round(5 * zoom), pw);
    let top = y + head;
    for (const kind of ['Badge', 'Slot']) {
      const a = cell('after' + kind, id);
      const b = cell('before' + kind, id);
      if (b) g.drawImage(img['before' + kind], b.x, b.y, b.w, b.h, x, top, b.w, b.h);
      g.drawImage(img['after' + kind], a.x, a.y, a.w, a.h, x + a.w + gap, top, a.w, a.h);
      g.fillStyle = '#7CFFCB';
      g.font = '700 ' + Math.round(14 * zoom) + 'px sans-serif';
      g.fillText('→', x + a.w + gap / 2, top + a.h * 0.42);
      top += a.h;
    }
  });
  return canvas.toDataURL('image/png');
}

const png = (data) => Buffer.from(data.split(',')[1], 'base64');

export default async (game) => {
  await game.open('/?lang=' + lang, 'title');
  assert.equal(await game.observe(() => window.__nightShift.lang), lang);
  const ids = await game.page.evaluate(async () => {
    const { trophyCatalog } = await import('/src/ui/trophy-data.ts');
    const save = window.__nightShift.save;
    const out = [];
    for (const sec of trophyCatalog()) {
      for (const s of sec.slots) {
        save.trophies[s.itemId] = { count: 1, room: s.rooms[0], first: 0 };
        out.push(s.itemId);
      }
    }
    return out;
  });
  for (const id of [...cards, ...mark]) assert(ids.includes(id), 'no souvenir called ' + id);
  await game.goto('trophies', undefined, 'trophies');
  assert.equal(await game.observe(() => window.__nightShift.active.debug.foundCount), ids.length);

  // the shelves, a screen at a time (the list shows 744 px under its header; 720 keeps one row of overlap)
  const wings = await game.observe(() => window.__nightShift.active.debug.pageCount);
  const shots = [];
  for (let wing = 0, n = 0; wing < wings; wing++) {
    // what the wing bar's chevron does
    await game.page.evaluate((to) => { const scene = window.__nightShift.active; scene.pageIndex = to; scene.debug.scrollTo(0); }, wing);
    await game.step(3);
    const max = await game.observe(() => window.__nightShift.active.maxScroll);
    for (let y = 0; ; y += 720, n++) {
      await game.page.evaluate((to) => window.__nightShift.active.debug.scrollTo(to), y);
      await game.step(3);
      await game.capture('shelf-' + lang + '-' + n);
      shots.push('data:image/png;base64,' + (await readFile(resolve(game.evidence, 'shelf-' + lang + '-' + n + '.png'))).toString('base64'));
      if (y >= max) { n++; break; }
    }
  }
  await writeFile(resolve(game.evidence, 'shelves-' + lang + '.png'), png(await game.page.evaluate(tile, { shots, cols: Math.ceil(shots.length / 2) })));

  for (const id of cards) {
    assert(await game.page.evaluate((item) => window.__nightShift.active.debug.select(item), id), 'cannot open ' + id);
    await game.step(40);
    await game.capture('card-' + lang + '-' + slug(id));
    await game.page.evaluate(() => window.__nightShift.active.debug.close());
    await game.step(20);
  }

  if (lang !== 'en') return;
  const before = process.env.PAIR_WITH;
  await writeFile(resolve(game.evidence, 'fallbacks-2x.png'), png(await game.page.evaluate(drawFallbacks, { zoom: 2, mark: list('MARK_FALLBACK') })));
  for (const zoom of [1, 2]) {
    const sheets = {};
    for (const kind of ['badge', 'slot']) {
      const sheet = await game.page.evaluate(drawSheet, { kind, zoom, mark });
      const name = kind + 's-' + zoom + 'x';
      await writeFile(resolve(game.evidence, name + '.png'), png(sheet.png));
      await writeFile(resolve(game.evidence, name + '.json'), JSON.stringify(sheet.cells));
      sheets['after' + (kind === 'badge' ? 'Badge' : 'Slot')] = sheet;
      if (before) {
        sheets['before' + (kind === 'badge' ? 'Badge' : 'Slot')] = {
          png: 'data:image/png;base64,' + (await readFile(resolve(before, name + '.png'))).toString('base64'),
          cells: JSON.parse(await readFile(resolve(before, name + '.json'), 'utf8')),
        };
      }
    }
    if (before) await writeFile(resolve(game.evidence, 'pairs-' + zoom + 'x.png'), png(await game.page.evaluate(pairs, { sheets, ids: mark, zoom })));
  }
  game.record('observation', { lang, souvenirs: ids.length, shelves: shots.length, cards, mark });
};
