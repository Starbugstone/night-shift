// Evidence journey for the trophy hunt marker (REGRESSIONS F19), run by .claude/skills/verify-night-shift/scripts/verify.mjs:
// trophy room -> "Go get it" -> memo -> flight, the saucer parked beside the marked spot, for each HUNTS entry (; apart).
// HUNTS="item:<itemId>|town:<pickupId>[@dx,dy][!rm][#strip]". dx,dy: saucer offset from the spot; !rm: reduced motion;
// #strip: eight more frames 0.15 s apart (the sparkle cycle).
import assert from 'node:assert/strict';

const hunts = (process.env.HUNTS ?? 'item:prize marrow@120,-150#strip').split(';').map((spec) => {
  const m = spec.match(/^(item|town):([^@!#]+)(?:@(-?\d+),(-?\d+))?(!rm)?(#strip)?$/);
  assert(m, 'bad hunt spec ' + spec);
  return { kind: m[1], id: m[2], dx: Number(m[3] ?? 130), dy: Number(m[4] ?? -150), rm: !!m[5], strip: !!m[6] };
});

export default async (game) => {
  await game.open('/?unlock=1', 'title');
  for (const hunt of hunts) {
    const name = (hunt.kind + '-' + hunt.id).replace(/[^a-z0-9]+/gi, '-') + (hunt.rm ? '-rm' : '');
    await game.goto('trophies', undefined, 'trophies');
    const button = await game.page.evaluate(({ kind, id }) => {
      const scene = window.__nightShift.active;
      const room = kind === 'item' ? 'souvenirs' : 'town';
      if (scene.activeRoom !== room) scene.activeRoom = room;
      const stops = scene.nav[room];
      const index = stops.findIndex((stop) => (kind === 'item' ? stop.sel.item.slot.itemId : stop.sel.item.slot.id) === id);
      if (index < 0) return null;
      scene.openStop(index, true);
      const b = scene.huntBtn;
      return { x: b.x + b.w / 2, y: b.y + b.h / 2, visible: b.visible, launch: scene.huntLaunch };
    }, hunt);
    assert(button?.visible, 'no hunt button for ' + hunt.id);
    await game.step(30);
    // the modal lays its buttons out when it draws: capture (which redraws) before reading the button
    await game.capture(name + '-0-trophy');
    const at = await game.observe(() => { const b = window.__nightShift.active.huntBtn; return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; });
    await game.tap(at.x, at.y);
    await game.expectScene('memo', 40);
    await game.tap(270, 894);
    await game.expectScene('flight', 30);
    if (hunt.rm) await game.page.evaluate(() => { window.__nightShift.active.ctx.reducedMotion = true; });
    await game.step(hunt.rm ? 2 : 0);
    await game.capture(name + '-1-launch');
    const spot = await game.page.evaluate(({ dx, dy }) => {
      const scene = window.__nightShift.active;
      const p = scene.huntPosition;
      if (!p) return null;
      const x = p.x + dx, y = p.y + dy;
      if (scene.sim) {
        scene.sim.place(x, y);
        scene.sim.camX = Math.max(0, Math.min(scene.level.map.w - 540, x - 270));
        scene.sim.camY = Math.max(0, Math.min(scene.level.map.h - 960, y - 960 * 0.5));
      } else {
        Object.assign(scene.saucer, { x, y, vx: 0, vy: 0 });
        scene.camX = Math.max(0, Math.min(scene.level.map.w - 540, x - 270));
        scene.camY = Math.max(0, Math.min(scene.level.map.h - 960, y - 960 * 0.5));
      }
      return { x: p.x, y: p.y, mark: scene.huntMark ?? null };
    }, hunt);
    assert(spot, 'no hunt position for ' + hunt.id);
    game.record('observation', { hunt, spot });
    const calm = () => game.page.evaluate(() => {
      const scene = window.__nightShift.active;
      if (scene.sim) { scene.sim.st.sus = 0; scene.sim.st.safe = 3; } else scene.sus.value = 0;
    });
    await calm();
    await game.step(150);
    await calm();
    await game.capture(name + '-2-at-ring');
    if (hunt.strip) {
      for (let i = 0; i < 8; i++) {
        await calm();
        await game.step(9);
        await game.capture(name + '-3-strip-' + i);
      }
    }
  }
};
