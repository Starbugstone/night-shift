import { workOrderNumber } from '../src/levels/levels';
// The SPOTTED card waits for a tap instead of closing on a timer; the sunrise clock charges only
// the first SPOT_HOLD seconds of it, the same penalty as when the card closed by itself.
import { describe, expect, it, vi } from 'vitest';
import type { GameContext } from '../src/contracts';
import { readSeconds } from '../src/core/read-time';
import { DeepFlightScene, SPOT_HOLD } from '../src/flight/deep-scene';
import { tr } from '../src/i18n';
import { LEVEL9 } from '../src/levels/deep-1955';
import { LEVEL3 } from '../src/levels/deep-levels';
import { LEVELS } from '../src/levels/levels';
import { DeepRun, SUNRISE_WARN } from '../src/levels/run';

const DT = 1 / 60;
function context(): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets: { get: () => undefined }, audio: { sfx() {} }, upgrades: new Set(),
    reducedMotion: true, firstPlay: false, time: 0,
  };
}
function tap(ctx: GameContext, update: () => void): void {
  Object.assign(ctx.pointer, { down: true, pressed: true });
  update();
  Object.assign(ctx.pointer, { down: false, pressed: false, released: true });
  update();
  ctx.pointer.released = false;
}

describe('SPOTTED card', () => {
  it('waits for a tap on a deep shift and charges the clock only for the hold', () => {
    const ctx = context();
    const run = new DeepRun(LEVEL3, workOrderNumber(LEVEL3.id) - 1);
    const scene = new DeepFlightScene({ run, level: LEVEL3, ctx, onLocked: vi.fn(), onSunrise: vi.fn(), onQuit: vi.fn() });
    scene.update(DT);
    scene.sim.phase = 'spotted';
    scene.update(DT);
    expect(scene.state).toBe('spotted');
    const before = run.elapsed;
    for (let i = 0; i < 10 * 60; i++) scene.update(DT);
    expect(scene.state).toBe('spotted');
    expect(run.elapsed - before).toBeCloseTo(SPOT_HOLD, 1);
    tap(ctx, () => scene.update(DT));
    expect(scene.state).toBe('fly');
  });

  it('waits for a tap on a training shift too, which flies the one engine (F6)', () => {
    const ctx = context();
    const level = LEVELS[0]!;
    const run = new DeepRun(level, 0);
    const scene = new DeepFlightScene({ run, level, ctx, onLocked: vi.fn(), onSunrise: vi.fn(), onQuit: vi.fn() });
    scene.update(DT);
    scene.sim.phase = 'spotted';
    scene.update(DT);
    for (let i = 0; i < 10 * 60; i++) scene.update(DT);
    expect(scene.state).toBe('spotted');
    expect(run.spotted).toBe(1);
    tap(ctx, () => scene.update(DT));
    expect(scene.state).toBe('fly');
    // back at the launch, the checkpoint of a one-target shift
    expect(scene.sim.saucer).toMatchObject(level.map.start);
  });
});

it.each([
  [LEVEL3.id, LEVEL3, 'dawn'],
  [LEVEL9.id, LEVEL9, 'stormClosing'],
] as const)('announces the %s deadline only when the clock crosses the warning', (_id, level, key) => {
  const base = context();
  const speak = vi.fn();
  const sfx = vi.fn();
  const ctx = { ...base, audio: { speak, sfx } };
  const run = new DeepRun(level, LEVELS.findIndex(l => l.id === level.id));
  const start = () => new DeepFlightScene({ run, level, ctx, onLocked: vi.fn(), onSunrise: vi.fn(), onQuit: vi.fn() });
  const warnings = () => sfx.mock.calls.filter(([name, volume]) => name === 'sunrise' && volume === 0.6);

  const flight = start();
  run.elapsed = run.budget - SUNRISE_WARN - DT / 2;
  run.collectible?.timeCar?.advance(run.elapsed);
  flight.update(DT);
  expect(tr().humor.deepZib[key]).toContain(flight.zibText);
  expect(flight.zibT).toBe(readSeconds(flight.zibText));
  flight.update(DT);
  expect(warnings()).toHaveLength(1);
  run.elapsed = run.budget - 5;
  start().update(DT);
  expect(warnings()).toHaveLength(1);
  expect(speak).not.toHaveBeenCalled();
});
