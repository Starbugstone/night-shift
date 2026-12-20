#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const [portArg, runId, target, option] = process.argv.slice(2);
const port = Number(portArg);
const fromOrders = option === '--from-orders';
if (!Number.isInteger(port) || port < 1024 || port > 65535 ||
    !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(runId ?? '') || !target ||
    (option !== undefined && !fromOrders)) {
  console.error('Usage: verify.mjs PORT RUN_ID doctor|ROOM_ID|./journey.mjs [--from-orders]');
  process.exit(2);
}
process.chdir(root);
const evidenceRoot = resolve('review/night-shift-verify');
const evidence = resolve(evidenceRoot, runId);
await mkdir(evidenceRoot, { recursive: true });
await mkdir(evidence);
const runtime = await mkdtemp(resolve(evidenceRoot, '.runtime-'));
process.env.TMPDIR = runtime;

let server;
let browser;
let interrupted;
const errors = [];
const trace = [];
const provenance = {
  revision: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  checkout: root,
  port,
  target,
  fromOrders,
  viewport: { width: 375, height: 690 },
  // DPR 1 by default: at 2, software GL stalls on every pointer move on this host. DSF=2 for crisp captures.
  deviceScaleFactor: Number(process.env.DSF || 1),
  // DRAW=1 renders every stepped frame; by default only evidence frames are drawn (capture redraws).
  drawEveryFrame: process.env.DRAW === '1',
  // A cold dev server compiles every module on the first load: give it time on a busy host.
  loadSeconds: Number(process.env.LOAD_SECONDS || 90),
  framesPerSecond: 60,
};
const base = 'http://127.0.0.1:' + port;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
// Read the live key from the game so this runner cannot fall behind a save migration again.
const saveSource = await readFile(resolve('src/levels/save.ts'), 'utf8');
const saveKey = saveSource.match(/export const SAVE_KEY = '([^']+)'/)?.[1];
assert(saveKey, 'SAVE_KEY not found in src/levels/save.ts');
// A page under /preprod/ (or the preprod host) keeps its own save key (src/core/storage.ts isPreprodSite).
const storageSource = await readFile(resolve('src/core/storage.ts'), 'utf8');
const preprodSaveKey = storageSource.match(/export const PREPROD_SAVE_KEY = '([^']+)'/)?.[1];
assert(preprodSaveKey, 'PREPROD_SAVE_KEY not found in src/core/storage.ts');
provenance.saveKey = saveKey;
provenance.preprodSaveKey = preprodSaveKey;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    interrupted = signal;
    void browser?.close().catch(() => {});
  });
}

function virtualClock() {
  let now = 0;
  let nextId = 0;
  let callbacks = new Map();
  performance.now = () => now;
  window.requestAnimationFrame = (callback) => {
    callbacks.set(++nextId, callback);
    return nextId;
  };
  window.cancelAnimationFrame = (id) => callbacks.delete(id);
  window.__verifyStep = (frames) => {
    for (let frame = 0; frame < frames; frame++) {
      now += 1000 / 60;
      const pending = callbacks;
      callbacks = new Map();
      for (const callback of pending.values()) callback(now);
    }
    return now;
  };
}

function controls(page) {
  let now = 0;
  let priorPages = 0;
  let cursor;
  let x, y;
  const observe = (read) => page.evaluate(read);
  const record = (action, values = {}) => trace.push({ ms: Math.round(priorPages + now), action, ...values });
  const step = async (frames = 1) => {
    now = await page.evaluate((count) => window.__verifyStep(count), frames);
  };
  const scene = () => observe(() => window.__nightShift?.scene);
  const stored = () => page.evaluate(async ([key, preprodKey]) => {
    const { isPreprodSite } = await import('/src/core/storage.ts');
    return JSON.parse(localStorage.getItem(isPreprodSite(location) ? preprodKey : key));
  }, [saveKey, preprodSaveKey]);
  const save = () => observe(() => window.__nightShift.save);
  const capture = async (name) => {
    assert.match(name, /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/);
    // the game canvas is WebGL and may not have drawn since the last step (drawing is off between
    // evidence frames): redraw, then read it in the same task
    const data = await observe(() => { window.__nightShift.redraw(); return window.__nightShift.capture(); });
    assert.match(data, /^data:image\/png;base64,/);
    await writeFile(resolve(evidence, name + '.png'), Buffer.from(data.split(',')[1], 'base64'));
    record('capture', { name, scene: await scene() });
  };
  const expectScene = async (expected, settleFrames = 30) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await scene() === expected) {
        // a transition swallows taps until it ends, and entering a scene can hold the cover closed
        // while its view uploads to the GPU, so wait for the transition itself, then settle
        for (let n = 0; n < 240 && await observe(() => window.__nightShift.transitioning); n++) await step(1);
        await step(settleFrames);
        assert.equal(await scene(), expected);
        return;
      }
      await step(4);
    }
    assert.equal(await scene(), expected);
  };
  /** Wait until the scene is one of `names`, let its transition settle, and return its name. */
  const nextScene = async (names, maxFrames = 900, settleFrames = 30) => {
    for (let frames = 0; frames <= maxFrames; frames += 4) {
      const actual = await scene();
      if (names.includes(actual)) {
        await expectScene(actual, settleFrames);
        return actual;
      }
      await step(4);
    }
    await capture('unexpected-entry');
    assert.fail('Expected one of ' + names.join(', ') + '; scene is ' + await scene());
  };
  const open = async (path = '/', expected = 'title') => {
    assert.equal(new URL(path, base).origin, base, 'Use the verification origin');
    record('open', { path, expected });
    priorPages += now;
    now = 0;
    const response = await page.goto(new URL(path, base).href, { timeout: provenance.loadSeconds * 1000 });
    assert.equal(response?.status(), 200, 'Vite response');
    const canvas = page.locator('#game');
    await canvas.waitFor({ timeout: provenance.loadSeconds * 1000 });
    const box = await canvas.boundingBox({ timeout: provenance.loadSeconds * 1000 });
    const scale = Math.min(box.width / 540, box.height / 960);
    cursor = {
      scale,
      x: box.x + (box.width - 540 * scale) / 2,
      y: box.y + (box.height - 960 * scale) / 2,
    };
    const deadline = Date.now() + provenance.loadSeconds * 1000;
    while (Date.now() < deadline) {
      // The loading scene gives up after 8 s of game time without decode progress and views pick their sprites
      // when built. Stepping the virtual clock ahead of real decoding would capture temporary fallbacks.
      // Hold the clock while the art is still decoding (`LoadingScene.assets`), then step.
      const decoding = await observe(() => {
        const { scene: name, active } = window.__nightShift ?? {};
        return name === 'loading' && active?.assets?.done === false;
      });
      if (!decoding) await step(4);
      const actual = await scene();
      if (actual && actual !== 'loading') {
        if (!provenance.drawEveryFrame) await observe(() => { window.__nightShift.drawing = false; });
        // wait out the transition (and any cover hold while the new view uploads), then settle
        for (let n = 0; n < 240 && await observe(() => window.__nightShift.transitioning); n++) await step(1);
        await step(30);
        record('opened', { path, scene: await scene() });
        if (await scene() !== expected) await capture('unexpected-entry');
        assert.equal(await scene(), expected, path + ' entry');
        return;
      }
      await wait(30);
    }
    throw new Error('Game did not finish loading at ' + path + '. Scene: ' + await scene());
  };
  const move = async (lx, ly, frames = 1) => {
    await page.mouse.move(cursor.x + lx * cursor.scale, cursor.y + ly * cursor.scale);
    x = lx;
    y = ly;
    record('pointermove', { x, y });
    if (frames) await step(frames);
  };
  const down = async (lx, ly) => {
    await move(lx, ly, 0);
    await page.mouse.down();
    record('pointerdown', { x, y });
    await step();
  };
  const up = async () => {
    await page.mouse.up();
    record('pointerup', { x, y });
    await step();
  };
  const tap = async (lx, ly) => {
    await down(lx, ly);
    await up();
  };
  const drag = async (x1, y1, x2, y2, frames = 24) => {
    await down(x1, y1);
    for (let i = 1; i <= frames; i++) {
      await move(x1 + (x2 - x1) * i / frames, y1 + (y2 - y1) * i / frames);
    }
    await up();
  };
  /**
   * Navigate inside the loaded page (`__nightShift.goto(scene, arg)`), e.g. goto('flight', 12) or
   * goto('abduct', 'nora_kitchen'). Under load a second page.goto can time out; this cannot.
   */
  const goto = async (name, arg, expected = name) => {
    record('goto', { scene: name, arg });
    await page.evaluate(([n, a]) => window.__nightShift.goto(n, a), [name, arg]);
    await expectScene(expected);
  };
  return { page, observe, record, step, scene, stored, save, capture, expectScene, nextScene, open, goto, move, down, up, tap, drag };
}

// World-space tutorial approaches, shared with scripts/e2e-playthrough.cjs, with input on the virtual clock.
const approaches = Object.fromEntries(createRequire(import.meta.url)('../../../../scripts/tutorial-approaches.cjs')
  .map(({ room, ring, via }) => [room, { ring, via: via.map(({ x, y }) => [x, y]) }]));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

async function flyRing(game, roomId) {
  const { ring, via } = approaches[roomId];
  await game.expectScene('flight', 40);
  await game.capture(roomId + '-flight-start');
  const end = await game.page.evaluate((index) => {
    const { x, y } = window.__nightShift.active.sim.rings[index];
    return [x, y];
  }, ring);
  const waypoints = [...via, end];
  let index = 0;
  let held = false;
  let captured = false;
  let sightings = 0;
  let onCard = false;
  for (let command = 0; command < 1800; command++) {
    const flight = await game.observe(() => {
      const { scene, active } = window.__nightShift;
      if (scene !== 'flight') return null;
      const { x, y, vx, vy } = active.sim.saucer;
      return { x, y, vx, vy, camX: active.sim.camX, camY: active.sim.camY, state: active.state };
    });
    if (!flight) break;
    if (flight.state === 'spotted') {
      // The SPOTTED card waits for a fresh press after SPOT_SKIP (0.9 s); a held pointer never closes it.
      if (held) await game.up();
      held = false;
      index = 0;
      if (!onCard) {
        sightings++;
        game.record('spotted', { sightings, x: flight.x, y: flight.y });
        if (sightings === 1) await game.capture(roomId + '-flight-spotted');
      }
      onCard = true;
      await game.step(60);
      await game.tap(270, 520);
      await game.step(4);
      continue;
    }
    onCard = false;
    if (flight.state !== 'fly') {
      if (held) await game.up();
      held = false;
      if (flight.state === 'locking' && !captured) {
        await game.capture(roomId + '-flight-lock');
        captured = true;
      }
      await game.step(4);
      continue;
    }
    const [wx, wy] = waypoints[index];
    const dx = wx - flight.x;
    const dy = wy - flight.y;
    const distance = Math.hypot(dx, dy);
    const last = index === waypoints.length - 1;
    if (!last && distance < 50) {
      index++;
      continue;
    }
    if (last && distance < 22) {
      if (held) await game.up();
      held = false;
      await game.step(4);
      continue;
    }
    const lead = last ? Math.min(170, distance * 0.9) : 170;
    const brake = last ? 0.35 : 0.1;
    const x = clamp(flight.x - flight.camX + dx / distance * lead - flight.vx * brake, 5, 535);
    const y = clamp(flight.y - flight.camY + dy / distance * lead - flight.vy * brake, 130, 950);
    if (held) await game.move(x, y, 4);
    else {
      await game.down(x, y);
      await game.step(3);
      held = true;
    }
  }
  if (held) await game.up();
  await game.expectScene('abduct');
  assert(captured, 'The requested ring should lock on before abduction');
}

async function pilotRoom(game, roomId, { keepReport = false } = {}) {
  const before = await game.save();
  const initial = await game.page.evaluate(async (id) => {
    const { ROOMS } = await import('/src/abduct/rooms/index.ts');
    const sim = window.__nightShift.active?.debug;
    return { matches: Boolean(sim && sim.room === ROOMS[id]), deep: Boolean(sim?.interior),
      backdrop: sim?.room.backdrop, rules: sim?.rules, beam: [sim?.body.beamX, sim?.body.beamY],
      camera: sim?.camera };
  }, roomId);
  assert(initial.matches, 'Active room must be ' + roomId);
  // The shift around the room: which target this room delivers, and what was delivered before it.
  const shift = await game.observe(() => {
    const r = window.__nightShift.run;
    return r && { current: r.current, delivered: [...r.delivered] };
  });
  assert(shift?.current?.roomId === roomId, 'The shift must be in room ' + roomId + ': ' + JSON.stringify(shift));
  const target = shift.current.target;
  assert.equal(shift.delivered[target], false, 'Target ' + target + ' must not be delivered before ' + roomId);
  game.record('room-start', { roomId, target, deliveredBefore: shift.delivered, ...initial });
  await game.capture(roomId + '-room-start');
  // The beam heads for a held pointer: press where the pilot wants it and keep the button down.
  const first = await game.observe(() => window.__nightShift.active.debug.autopilotFinger(3 / 60));
  let result;
  let captured = false;
  await game.down(first.x, first.y);
  for (let command = 0; command < 2400; command++) {
    const status = await game.observe(() => {
      const sim = window.__nightShift.active.debug;
      return { result: sim.result(), beam: [sim.body.beamX, sim.body.beamY], camera: sim.camera };
    });
    result = status.result;
    if (result.delivered || result.failReason || result.timeSec >= 100) break;
    const distance = Math.hypot(status.beam[0] - initial.beam[0], status.beam[1] - initial.beam[1]);
    if (!captured && distance >= 70) {
      game.record('room-mid-drag', status);
      await game.capture(roomId + '-room-mid-drag');
      captured = true;
    }
    const finger = await game.observe(() => window.__nightShift.active.debug.autopilotFinger(3 / 60));
    await game.move(Math.min(538, Math.max(2, finger.x)), Math.min(958, Math.max(2, finger.y)), 3);
  }
  await game.up();
  game.record('room-end', { result });
  await game.capture(roomId + '-room-end');
  // A delivery with specimens still to fetch flies on (no report); a failed room opens the room choice.
  const next = result?.delivered || result?.failReason ? await game.nextScene(['report', 'flight', 'choice'], 900, 30) : null;
  game.record('room-next', { next });
  if (next === 'flight') {
    await game.capture(roomId + '-back-to-flight');
    const run = await game.observe(() => {
      const r = window.__nightShift.run;
      return r && { phase: r.phase, current: r.current, delivered: [...r.delivered] };
    });
    game.record('room-delivered-flight-on', { run });
    assert(run && run.phase === 'flight' && run.current === null, 'Flight resumes between rooms: ' + JSON.stringify(run));
    assert.equal(run.delivered[target], true, 'This room newly delivers target ' + target);
    assert.deepEqual(run.delivered.map((d, i) => d && i !== target), shift.delivered, 'No other target changed');
    assert(run.delivered.some((d) => !d), 'Flight resumes only with specimens left');
    assert.equal((await game.save()).reports, before.reports, 'An intermediate delivery files no report');
    assert.equal((await game.stored())?.reports ?? 0, before.reports, 'No additional report reached storage');
  } else if (next === 'choice') {
    await game.capture(roomId + '-choice');
    game.record('room-failed', { result });
    assert.fail('The room ended on the room choice. Room result ' + JSON.stringify(result));
  }
  if (next === 'report') {
    // read the stamp first: a first delivery with a film after it rolls into `film` by itself
    const stamp = await game.observe(() => window.__nightShift.active.model?.delivered);
    game.record('report-stamp', { delivered: stamp });
    assert.equal(stamp, true, 'The report is stamped delivered');
    await game.step(180);
    await game.capture(roomId + '-report');
    const stored = await game.stored();
    assert.deepEqual(stored, await game.save(), 'Report write to localStorage');
    assert.equal(stored.reports, before.reports + 1, 'Exactly one report filed');
    assert.equal(shift.delivered.filter((d) => !d).length, 1, 'A report follows only the last undelivered target');
    game.record('report-saved', { stored });
    if (!keepReport) {
      // Drop the room fixture, keeping the path that selects preprod's separate save.
      await game.open(new URL(game.page.url()).pathname);
      const reloaded = await game.save();
      assert.deepEqual(reloaded, stored, 'Same-context reload restores saved progress');
      game.record('report-reloaded', { reloaded });
      await game.tap(270, 686);
      await game.expectScene('workorders');
      await game.capture(roomId + '-reloaded-orders');
    }
  }
  assert(next === 'report' || next === 'flight', 'Delivery must lead to a report or back to flight, not ' + next);
  assert.equal(result?.delivered, true, JSON.stringify(result));
  assert.equal(result?.woke, false, JSON.stringify(result));
  assert(captured, 'Capture the beam moving during the drag');
  return { result, next };
}

try {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
  server = await createServer({
    root,
    cacheDir: resolve(runtime, 'vite'),
    server: { host: '127.0.0.1', port, strictPort: true, watch: null },
    // Scan only the game page for dependencies: by default Vite crawls every *.html under the root, including the
    // stale builds and capture pages under review/, which can stall the first load past the canvas wait.
    optimizeDeps: { entries: ['index.html'] },
  });
  await server.listen();
  assert.deepEqual(server.httpServer.address(), { address: '127.0.0.1', family: 'IPv4', port });
  if (interrupted) throw new Error('Interrupted by ' + interrupted);
  // The game renders with WebGL (Pixi). Software GL is the default (it works anywhere, and the
  // virtual clock makes the run deterministic); GPUARGS switches to a real GPU.
  browser = await chromium.launch({
    args: (process.env.GPUARGS || '--use-angle=swiftshader --enable-unsafe-swiftshader').split(' ').filter(Boolean),
    handleSIGINT: false,
    handleSIGTERM: false,
  });
  if (interrupted) throw new Error('Interrupted by ' + interrupted);
  provenance.chromium = browser.version();
  const context = await browser.newContext({ viewport: provenance.viewport, deviceScaleFactor: provenance.deviceScaleFactor });
  await context.addInitScript(virtualClock);
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

  const game = {
    ...controls(page),
    evidence,
    flyRing: (id) => flyRing(game, id),
    pilotRoom: (id, options) => pilotRoom(game, id, options),
  };
  await game.open();
  assert.match(await page.title(), /Night Shift/);
  assert.equal(await game.stored(), null, 'Doctor requires a fresh browser context');
  assert.deepEqual(errors, [], 'Doctor browser errors');
  provenance.art = await game.observe(() => {
    const assets = window.__nightShift.active?.shell?.assets;
    return assets ? { loaded: assets.loaded, total: assets.total } : null;
  });
  provenance.economy = await game.observe(() => window.__nightShift.economy);
  const art = provenance.art ? provenance.art.loaded + '/' + provenance.art.total : 'unknown';
  assert(provenance.art?.total > 0 && provenance.art.loaded === provenance.art.total,
    'Doctor requires all manifest artwork to load, got ' + art);
  console.log('Doctor passed:', base, provenance.revision.slice(0, 8), 'title ready, empty', saveKey,
    'art', art, 'economy', provenance.economy);

  if (target.endsWith('.mjs')) {
    const { default: journey } = await import(pathToFileURL(resolve(target)));
    await journey(game);
  } else if (target !== 'doctor') {
    if (fromOrders) {
      assert(Object.hasOwn(approaches, target), 'This build has four tutorial flight entries');
      // A fresh save has only Farmer Doyle open; Larry needs Doyle delivered first (use a journey).
      assert(target.startsWith('farm_'), '--from-orders starts from an empty save, where only Farmer Doyle is open');
      await game.tap(270, 686);
      await game.expectScene('workorders');
      await game.tap(270, 364);
      // a fresh save plays the intro film before Farmer Doyle's first memo: Skip it
      await game.expectScene('film');
      await game.tap(454, 53);
      await game.expectScene('memo');
      await game.tap(270, 894);
      await game.flyRing(target);
    } else {
      await game.open('/?room=' + encodeURIComponent(target), 'abduct');
    }
    await game.pilotRoom(target);
  }

  assert.deepEqual(errors, [], 'Browser errors');
  if (interrupted) throw new Error('Interrupted by ' + interrupted);
  recordOutcome('passed');
} catch (error) {
  recordOutcome('failed', String(error));
  console.error(error);
  process.exitCode = interrupted === 'SIGINT' ? 130 : interrupted === 'SIGTERM' ? 143 : 1;
} finally {
  const cleanup = await Promise.allSettled([browser?.close(), server?.close()]);
  try {
    await rm(runtime, { recursive: true });
    cleanup.forEach((result) => {
      if (result.status === 'rejected') {
        console.error(result.reason);
        process.exitCode = 1;
      }
    });
  } finally {
    await writeFile(resolve(evidence, 'trace.json'), JSON.stringify({ provenance, errors, cleanup, trace }, null, 2) + '\n');
    console.log('Evidence:', evidence);
  }
}

function recordOutcome(status, error) {
  trace.push({ action: 'outcome', status, error });
}
