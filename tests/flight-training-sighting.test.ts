// Engine merge, unit F3 (docs/ENGINE-MERGE.md, Q2 and Q3): a sighting on a training shift, on the one engine.
//
// Q2: the deep respawn. The saucer comes back at the launch (the checkpoint of a one-target shift) under the
// spawn shield; the world and the shift clock keep running, and the card charges at most SPOT_HOLD of it.
// Q3: the deep photo card, with the cause's own witness, caption and excuse (a neighbour at the wheel: `driver`).
// The Still asleep star does not care about sightings (Q1): only the room decides it.
import { afterEach, describe, expect, it } from 'vitest';
import { DeepFlightScene, SPOT_HOLD, SPOT_SKIP } from '../src/flight/deep-scene';
import { SAFE_WINDOW } from '../src/flight/deep-sim';
import { LANGS, setLang, table, tr } from '../src/i18n';
import { LEVELS } from '../src/levels/levels';
import { computeStars } from '../src/levels/progress';
import { DeepRun } from '../src/levels/run';
import type { TutorialLevelDef } from '../src/levels/types';
import { DT, TRAINING, beelineHand, flightContext, flyDeep, press, routeTo, waypointHand } from './training-flight-harness';

afterEach(() => setLang('en'));

function sceneOf(level: TutorialLevelDef): { scene: DeepFlightScene; run: DeepRun; ctx: ReturnType<typeof flightContext> } {
  const ctx = flightContext();
  const run = new DeepRun(level.shift, LEVELS.indexOf(level));
  const scene = new DeepFlightScene({ ctx, level: level.shift, run, onLocked() {}, onSunrise() {}, onQuit() {} });
  return { scene, run, ctx };
}

/** Park the saucer in front of hazard `index` with no shield and wait for the card. */
function caughtBy(level: TutorialLevelDef, index: number): ReturnType<typeof sceneOf> {
  const made = sceneOf(level);
  const { scene, ctx } = made;
  const { sim } = scene;
  const def = sim.field.defs[index]!;
  press(ctx.pointer);
  for (let f = 0; f < 600 && scene.state === 'fly'; f++) {
    // stay in its sight: 100 px down a car's headlights, or beside a dog
    if (def.type === 'car') {
      const car = sim.field.cars[index]![0]!;
      sim.saucer.x = car.ox + Math.cos(car.cone) * 100;
      sim.saucer.y = car.oy + Math.sin(car.cone) * 100;
    } else if (def.type === 'dog') {
      sim.saucer.x = def.x + 20;
      sim.saucer.y = def.y;
    }
    sim.saucer.vx = sim.saucer.vy = 0;
    sim.st.safe = 0;
    ctx.time += DT;
    scene.update(DT);
  }
  return made;
}

describe.each(TRAINING)('$id: a sighting on the one engine', (level) => {
  const detectors = level.shift.map.hazards.flatMap((h, index) => h.type === 'car' || h.type === 'dog' ? [{ index, type: h.type }] : []);

  it('has a car and a dog that can see the saucer', () => {
    expect(detectors.map(d => d.type).sort()).toEqual(['car', 'dog']);
  });

  it.each(detectors)('the $type fills the card with its own cause, in every language', ({ index, type }) => {
    for (const lang of LANGS) {
      setLang(lang);
      const { scene, run } = caughtBy(level, index);
      expect(scene.state).toBe('spotted');
      const cause = type === 'car' ? 'driver' : 'dog';
      expect(scene.spotCause).toBe(cause);
      expect(run.spotted).toBe(1);
      const humor = table(lang).humor;
      expect(humor.spotCaptions[cause]).toContain(scene.caption);
      expect(humor.spotZib[cause]).toContain(scene.spotLine);
      expect((humor.spotShouts as Record<string, readonly string[]>)[cause]).toContain(scene.shout);
      expect(tr().flight.photo.labels[cause].trim()).not.toBe('');
    }
  });

  it('waits for a tap, then respawns at the launch under the spawn shield with the world still running', () => {
    const { scene, run, ctx } = caughtBy(level, detectors[0]!.index);
    const { sim } = scene;
    const seenAt = run.elapsed;
    // the card charges the clock for SPOT_HOLD at most, however long the player reads
    press(ctx.pointer);
    for (let f = 0; f < 5 * 60; f++) scene.update(DT);
    expect(scene.state).toBe('spotted');
    expect(run.elapsed - seenAt).toBeCloseTo(SPOT_HOLD, 1);
    expect(SPOT_SKIP).toBeLessThan(SPOT_HOLD);
    press(ctx.pointer, { down: true, x: 270, y: 480 });
    scene.update(DT);
    expect(scene.state).toBe('fly');
    const start = level.shift.map.start;
    expect(sim.saucer.x).toBe(start.x);
    expect(sim.saucer.y).toBe(start.y);
    expect(run.checkpoint).toEqual(start);
    expect(sim.suspicion).toBe(0);
    expect(sim.st.safe).toBeCloseTo(SAFE_WINDOW, 1);
    // one clock for the hazards and the shift: no car goes back to the start of its route
    expect(sim.t).toBeCloseTo(run.elapsed, 6);
    expect(run.elapsed).toBeGreaterThan(seenAt);
    expect(run.spotted).toBe(1);
  });

  it('lets the same shift go on to a delivery, and leaves Still asleep to the room', () => {
    const entry = level.map.entries[0]!;
    // one straight hold is caught; the next try takes the safe way round
    let tries = 0;
    const safe = waypointHand(routeTo(entry));
    const reckless = beelineHand(entry);
    let wasFar = false;
    const flight = flyDeep(level, (c) => {
      const home = Math.hypot(c.x - level.shift.map.start.x, c.y - level.shift.map.start.y) < 1;
      if (home && wasFar) tries++;
      wasFar = !home;
      return tries === 0 ? reckless(c) : safe.intent(c);
    }, { limitSec: 60 });
    expect(flight.run.spotted).toBe(1);
    expect(flight.room).toBe(entry.roomId);
    flight.run.finishAbduct({
      delivered: true, aborted: false, timeSec: 10, bonks: 0, snores: 0, woke: false, dignity: 100, itemsStolen: [], wakePeak: 0,
    } as unknown as Parameters<DeepRun['finishAbduct']>[0]);
    const stars = computeStars(level, flight.run.summary());
    expect(stars[0]).toBe(true);
    expect(stars[1], 'Still asleep after a sighting').toBe(true);
  });
});
