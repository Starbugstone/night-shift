#!/usr/bin/env node
// Context-loss check (docs/REGRESSIONS.md E24, E27).
//   node scripts/pixi/gl-restore.mjs BASE_URL [OUT_DIR]
// BASE_URL is a dev server or a `--mode e2e` build (the debug hook must exist). For each screen and
// each loss mode it captures a frame, loses the graphics, restores them and captures again with the
// game clock frozen, so the two frames must match. Exit 1 when a pair differs, a restore found stale
// text textures, the game kept running while the GPU was lost, or the page logged an error.
//
// Modes (MODES=gl,android,events,canvas2d to pick):
// - gl: WEBGL_lose_context lose → restore. What Pixi restores on its own, plus our text and snapshots.
// - android: what Android Chrome does to a backgrounded tab. The page is hidden, the WebGL context
//   is lost, every 2D canvas (art, painted textures, Pixi's text canvases) is blanked without an
//   event, then the context comes back and the page is shown again.
// - events: the WebGL context is lost and every 2D canvas is blanked and fires `contextlost` /
//   `contextrestored`, as Chrome does when it can tell the page; the page stays visible.
// - canvas2d: no WebGL loss. The page is hidden, every 2D canvas is blanked silently, and the page is shown again
//   (Android can clear canvases without losing the context; the return to visible repaints them).
// Screens (PAGES=name,... to pick): title, workorders, farm (flight 1: the farm map, on the one engine since F6),
// deep (flight 10, L8), spotted (L8's SPOTTED card and its photo), room (dave_roof),
// farmroom (farm_window: the single-screen room's beam FillGradient), report; and screens reached by real taps
// from the title, so every view on the way was built, uploaded by `renderer.prepare` and disposed first (E27: Pixi's
// prepare leaked text textures that came back blank after a loss): wo-nav (title → Work Orders → trophy room → back →
// Saucer Bay → back → Options → back), trophies-nav, memo-nav (L1's memo, its film skipped if any, back, the memo
// again) and report-nav (L1's report, delivered and saved → Next → its film skipped if any → L2's memo → back to Work
// Orders). TAP_LOG=1 prints each tap. Every screen and mode runs in a fresh browser context (its own storage), so each
// passes on its own (`PAGES=report-nav MODES=gl`).
// Each pair must match over the whole frame and, more strictly, over the header band (back button, title, top
// buttons), and a restore must find no text texture that outlived its Text (`staleTexts`, REGRESSIONS E27).
// 375×690 CSS px, DPR=1 by default (DPR=2 for crisp captures). Software GL unless GPUARGS is set.
// Playwright comes from the media tooling (source ~/.local/share/claude-media-tools/env.sh).
import { mkdirSync, writeFileSync } from 'node:fs';

const [base, out = 'review/gl-restore'] = process.argv.slice(2);
if (!base) {
  console.error('usage: gl-restore.mjs BASE_URL [OUT_DIR]');
  process.exit(2);
}
mkdirSync(out, { recursive: true });

const SCREENS = {
  title: { path: '/', scene: 'title' },
  workorders: { path: '/?unlock=1', scene: 'workorders', goto: ['workorders'] },
  farm: { path: '/?flight=1', scene: 'flight' },
  deep: { path: '/?flight=10', scene: 'flight' },
  // the SPOTTED card's photo is a generateTexture snapshot: only its restorer can make it again
  spotted: { path: '/?flight=10', scene: 'flight', spot: true },
  room: { path: '/?room=dave_roof', scene: 'abduct' },
  farmroom: { path: '/?room=farm_window', scene: 'abduct' },
  report: { path: '/', scene: 'report', goto: ['report', 10] },
  'wo-nav': { path: '/?unlock=1', scene: 'workorders', taps: [['start', 'workorders'], ['trophies', 'trophies'], ['back', 'workorders'], ['upgrades', 'bay'], ['back', 'workorders'], ['options', 'options'], ['back', 'workorders']] },
  'trophies-nav': { path: '/?unlock=1', scene: 'trophies', taps: [['start', 'workorders'], ['trophies', 'trophies']] },
  // L1's card may open the season's opening film first: skip it
  'memo-nav': { path: '/?unlock=1', scene: 'memo', taps: [['start', 'workorders'], ['card:0', null], ['skip?', 'memo'], ['back', 'workorders'], ['card:0', null], ['skip?', 'memo']] },
  // a real L1 delivery (persisted), so Next reaches L2's memo on a fresh save: run standalone, the demo report saved
  // nothing and L2 stayed locked (council round 8, Sol F2)
  'report-nav': { path: '/', scene: 'workorders', goto: ['report', { level: 1, persist: true }], taps: [['next', null], ['skip?', 'memo'], ['back', 'workorders']] },
};
const pages = (process.env.PAGES || Object.keys(SCREENS).join(',')).split(',');
const modes = (process.env.MODES || 'gl,android,events,canvas2d').split(',');
/** A pixel differs when a channel moves more than this; a pair fails above MAX_DIFF of its pixels. */
const CHANNEL = 40;
const MAX_DIFF = Number(process.env.MAX_DIFF || 0.0005);
/** The header band (top share of the frame: back button, title, top buttons) fails above this share of its pixels. */
const HEADER = 0.24;
const MAX_HEADER_DIFF = Number(process.env.MAX_HEADER_DIFF || 0.0002);
/** A busy host can take minutes to load a page (LOAD_SECONDS). */
const LOAD_MS = Number(process.env.LOAD_SECONDS || 180) * 1000;

// Virtual clock (as the verify skill's runner): frames only advance when the script steps them.
function virtualClock() {
  let now = 0;
  let nextId = 0;
  let callbacks = new Map();
  performance.now = () => now;
  window.requestAnimationFrame = (cb) => {
    callbacks.set(++nextId, cb);
    return nextId;
  };
  window.cancelAnimationFrame = (id) => callbacks.delete(id);
  window.__step = (frames) => {
    for (let f = 0; f < frames; f++) {
      now += 1000 / 60;
      const pending = callbacks;
      callbacks = new Map();
      for (const cb of pending.values()) cb(now);
    }
  };
}

// Every 2D canvas the page makes, so a loss can blank them all (Chrome gives the page no handle).
function trackCanvases() {
  const all = new Set();
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = getContext.call(this, type, ...rest);
    if (ctx && type === '2d') all.add(this);
    return ctx;
  };
  window.__wipe2d = (fire) => {
    for (const c of all) {
      const g = getContext.call(c, '2d');
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      g.restore();
      if (fire) c.dispatchEvent(new Event('contextlost'));
    }
    return all.size;
  };
  window.__restore2d = () => {
    for (const c of all) c.dispatchEvent(new Event('contextrestored'));
  };
  let hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
  window.__setHidden = (h) => {
    hidden = h;
    document.dispatchEvent(new Event('visibilitychange'));
  };
}

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  args: (process.env.GPUARGS || '--use-angle=swiftshader --enable-unsafe-swiftshader').split(' ').filter(Boolean),
});
const errors = [];
/** The page of the scenario running now. Each scenario (screen × mode) gets its own context, so its own storage. */
let page;
let context;
async function freshPage() {
  await context?.close();
  context = await browser.newContext({ viewport: { width: 375, height: 690 }, deviceScaleFactor: Number(process.env.DPR || 1) });
  await context.addInitScript(virtualClock);
  await context.addInitScript(trackCanvases);
  page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 300)}`);
  });
}

const step = (n) => page.evaluate((k) => window.__step(k), n);
const capture = () => page.evaluate(() => {
  window.__nightShift.redraw();
  return window.__nightShift.capture();
});
async function settle(scene) {
  for (let i = 0; i < 400; i++) {
    const s = await page.evaluate(() => ({ scene: window.__nightShift?.scene, busy: window.__nightShift?.transitioning }));
    if (s.scene === scene && !s.busy) break;
    await step(4);
  }
  await step(45);
  const now = await page.evaluate(() => window.__nightShift.scene);
  if (now !== scene) throw new Error(`expected scene ${scene}, got ${now}`);
}
/**
 * Tap a button of the live scene through real pointer input: a field name (`back`, `start`...), `card:N` for Work
 * Orders' Nth card, or `name?` to tap it for as long as the scene shows that button (a film's `skip`, once per film).
 * `to`: the scene expected after it (null: whatever comes).
 */
async function tapStep([name, to]) {
  if (name.endsWith('?')) {
    for (let i = 0; i < 6 && (await tapOnce(name.slice(0, -1), true)); i++) await waitTransition();
    if (to) await settle(to);
    return;
  }
  await tapOnce(name, false);
  if (to) await settle(to);
  else await waitTransition();
}

async function waitTransition() {
  for (let i = 0; i < 200 && (await page.evaluate(() => window.__nightShift.transitioning)); i++) await step(4);
  await step(45);
}

/** Tap one button; false when it is optional and the scene has none. */
async function tapOnce(field, optional) {
  const at = await page.evaluate((f) => {
    const s = window.__nightShift.active;
    const card = /^card:(\d+)$/.exec(f);
    if (card) {
      // Work Orders cards (src/ui/workorders.ts): the list starts at LIST_TOP 262, cards are CARD_H 204 tall, GAP 20 apart
      const i = Number(card[1]);
      return { x: 270, y: 262 - (s.scroll || 0) + i * 224 + 102 };
    }
    const b = s && s[f];
    if (!b || typeof b.x !== 'number' || b.visible === false) return null;
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }, field);
  if (!at) {
    if (optional) return false;
    throw new Error(`no button ${field} on ${await page.evaluate(() => window.__nightShift.scene)}`);
  }
  // buttons wake up after their scene's opening beat
  await step(40);
  const box = await page.evaluate(() => {
    const r = document.querySelector('canvas#game').getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  const scale = Math.min(box.w / 540, box.h / 960);
  const px = box.x + (box.w - 540 * scale) / 2 + at.x * scale;
  const py = box.y + (box.h - 960 * scale) / 2 + at.y * scale;
  await page.mouse.move(px, py);
  await step(2);
  await page.mouse.down();
  await step(3);
  await page.mouse.up();
  await step(3);
  if (process.env.TAP_LOG) console.log(`  tap ${field} at (${at.x}, ${at.y}) on ${await page.evaluate(() => window.__nightShift.scene)}`);
  return true;
}

/** Lose the WebGL context; returns how many frames the game ran during 6 stepped frames. */
async function loseGl() {
  await page.evaluate(() => {
    const c = document.querySelector('canvas#game');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    window.__lose = gl.getExtension('WEBGL_lose_context');
    window.__gl = gl;
    window.__lose.loseContext();
  });
  await page.waitForFunction(() => window.__gl.isContextLost());
  const before = await page.evaluate(() => window.__nightShift.frameAt);
  await step(6);
  return (await page.evaluate(() => window.__nightShift.frameAt)) - before;
}
async function restoreGl() {
  await page.evaluate(() => window.__lose.restoreContext());
  await page.waitForFunction(() => !window.__gl.isContextLost());
  // let the restored event reach Pixi and the host
  await page.waitForTimeout(100);
}
/** Share of pixels that differ between two PNG data URLs (compared in the page), over the top `band` of the frame. */
const diff = (a, b, band = 1) => page.evaluate(async ([x, y, ch, top]) => {
  const load = (src) => new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = src;
  });
  const [ia, ib] = await Promise.all([load(x), load(y)]);
  const c = document.createElement('canvas');
  c.width = ia.width;
  c.height = Math.max(1, Math.round(ia.height * top));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(ia, 0, 0);
  const da = g.getImageData(0, 0, c.width, c.height).data;
  g.clearRect(0, 0, c.width, c.height);
  g.drawImage(ib, 0, 0);
  const db = g.getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < da.length; i += 4) {
    if (Math.abs(da[i] - db[i]) > ch || Math.abs(da[i + 1] - db[i + 1]) > ch || Math.abs(da[i + 2] - db[i + 2]) > ch) n++;
  }
  return n / (da.length / 4);
}, [a, b, CHANNEL, band]);

const results = [];
let failed = false;
for (const name of pages) {
  const screen = SCREENS[name];
  if (!screen) throw new Error(`unknown screen ${name}`);
  for (const mode of modes) {
    // isolated storage: no scenario leans on a save an earlier one left (an earlier ?unlock=1 opened every level)
    await freshPage();
    await page.goto(base + screen.path);
    // the clock only moves when stepped: step until the art has loaded and the loading scene left
    for (let t = Date.now(); ; ) {
      const ready = await page.evaluate(() => {
        if (!window.__step) return false;
        window.__step(4);
        return Boolean(window.__nightShift && window.__nightShift.scene !== 'loading');
      });
      if (ready) break;
      if (Date.now() - t > LOAD_MS) throw new Error(`${name}: still loading after ${LOAD_MS / 1000} s`);
      await page.waitForTimeout(50);
    }
    await page.evaluate(() => {
      window.__nightShift.drawing = false;
    });
    if (screen.goto) await page.evaluate((g) => window.__nightShift.goto(...g), screen.goto);
    if (screen.taps) {
      if (screen.goto) await settle(screen.goto[0]);
      for (const t of screen.taps) await tapStep(t);
    }
    await settle(screen.scene);
    if (screen.spot) {
      await page.evaluate(() => {
        window.__nightShift.active.sim.phase = 'spotted';
      });
      await step(90);
    }
    const before = await capture();
    let ranWhileLost = 0;
    if (mode === 'gl') {
      ranWhileLost = await loseGl();
      await restoreGl();
    } else if (mode === 'android') {
      await page.evaluate(() => window.__setHidden(true));
      ranWhileLost = await loseGl();
      await page.evaluate(() => window.__wipe2d(false));
      await restoreGl();
      await page.evaluate(() => window.__setHidden(false));
    } else if (mode === 'events') {
      ranWhileLost = await loseGl();
      await page.evaluate(() => window.__wipe2d(true));
      await restoreGl();
      await page.evaluate(() => window.__restore2d());
    } else if (mode === 'canvas2d') {
      await page.evaluate(() => {
        window.__setHidden(true);
        window.__wipe2d(false);
        window.__setHidden(false);
      });
    } else throw new Error(`unknown mode ${mode}`);
    const after = await capture();
    const share = await diff(before, after);
    const header = await diff(before, after, HEADER);
    const restores = await page.evaluate(() => window.__nightShift.gfxRestores ?? null);
    const staleTexts = await page.evaluate(() => window.__nightShift.gfxLastRestore?.staleTexts ?? null);
    const ok = share <= MAX_DIFF && header <= MAX_HEADER_DIFF && !staleTexts && ranWhileLost === 0 && (await page.evaluate(() => window.__nightShift.scene)) === screen.scene;
    if (!ok) failed = true;
    writeFileSync(`${out}/${name}-${mode}-before.png`, Buffer.from(before.split(',')[1], 'base64'));
    writeFileSync(`${out}/${name}-${mode}-after.png`, Buffer.from(after.split(',')[1], 'base64'));
    results.push({ screen: name, mode, diff: Number(share.toFixed(5)), header: Number(header.toFixed(5)), staleTexts, ranWhileLost, restores, ok });
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(12)} ${mode.padEnd(8)} diff ${(share * 100).toFixed(3)}%  header ${(header * 100).toFixed(3)}%  stale texts ${staleTexts}  frames run while lost ${ranWhileLost}  restores ${restores}`);
  }
}
writeFileSync(`${out}/results.json`, JSON.stringify({ base, results, errors }, null, 2) + '\n');
console.log(errors.length ? errors.join('\n') : 'no page errors');
await context?.close();
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
