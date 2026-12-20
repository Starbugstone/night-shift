import './pixi-headless';
import { expect, it } from 'vitest';
import { copyFlightState, newFlightState, stepFlight } from '../src/flight/deep-sim';
import { HazardField } from '../src/flight/hazards';
import { LOCK, SAUCER, steerSaucer } from '../src/flight/sim';
import { SaucerView } from '../src/flight/views/craft';
import { SaucerTrail } from '../src/flight/views/saucer-trail';
import { COSMETICS } from '../src/levels/cosmetics';
import { LEVEL3 } from '../src/levels/deep-levels';

const dt = 1 / 60;

it('ignores a thumb wobble and reproduces a deliberate brake in flight predictions', () => {
  const live = newFlightState(0);
  const prediction = newFlightState(0);
  live.s.vx = 70;
  for (const dx of [-8, -8, -8, -2, -8, -8, -8]) {
    const before = live.s.vx;
    steerSaucer(live.s, true, dx, 0, dt);
    expect(live.s.vx).toBeCloseTo(before * Math.exp(-SAUCER.brake * dt), 8);
  }
  copyFlightState(prediction, live);
  const before = live.s.vx;
  for (const s of [live.s, prediction.s]) steerSaucer(s, true, -8, 0, dt);
  expect(prediction.s).toEqual(live.s);
  expect(live.s.vx).toBeLessThan(before * Math.exp(-SAUCER.brake * dt));
  steerSaucer(live.s, false, 0, 0, dt);
  expect(live.s.trimTime).toBe(0);
});

it('a slight pull back checks the last drift, with no reversal, homing or change to release braking', () => {
  for (const hz of [30, 60, 120]) {
    const free = { x: 0, y: 0, vx: 70, vy: 0, stun: 0 };
    const trim = { ...free };
    for (let i = 0; i < hz / 2; i++) {
      steerSaucer(free, false, -8, 0, 1 / hz);
      steerSaucer(trim, true, -8, 0, 1 / hz);
    }
    expect(free.vx).toBeCloseTo(70 * Math.exp(-SAUCER.brake / 2));
    expect(trim.x).toBeLessThan(0.65 * free.x);
    expect(trim.vx).toBeGreaterThan(0);
    expect(trim.y).toBe(0);
  }
  for (const vx of [LOCK.maxSpeed, SAUCER.maxSpeed]) {
    const free = { x: 0, y: 0, vx, vy: 0, stun: 0 };
    const trim = { ...free };
    steerSaucer(free, false, 0, 0, dt);
    steerSaucer(trim, true, -8, 0, dt);
    expect(trim).toEqual(free);
  }
});

it('a glancing wire strike has a smaller normal kick at equal speed, with the same stun', () => {
  const field = new HazardField([{ type: 'wire', kind: 'power', ax: 100, bx: 500, ay: 200, by: 200 }]);
  function hit(vx: number, vy: number) {
    const st = newFlightState(0);
    Object.assign(st.s, { x: 250, y: 236, vx, vy });
    stepFlight(field, LEVEL3.map, st, false, 0, 0, dt, 1);
    expect(st.bump).toBe(0);
    expect(st.bumpNy).toBe(1);
    expect(st.s.vy).toBeGreaterThan(0);
    expect(st.s.stun).toBe(0.4);
    return st.bumpSpeed;
  }
  expect(hit(240, -70) / hit(0, -250)).toBeCloseTo(70 / 250);
});

it('the hull banks under acceleration, lights the leading rim on braking and settles in reduced motion', () => {
  const view = new SaucerView({ get: () => undefined });
  const body = view.root.getChildByLabel('saucer-body')!;
  const brake = view.root.getChildByLabel('saucer-brake')!;
  const s = { x: 0, y: 0, vx: 0, vy: 0, stun: 0 };
  for (let i = 0; i <= 12; i++) {
    s.vx = 25 * i;
    view.sync(s, i * dt, false, false, 0, 0, 0);
  }
  expect(body.rotation).toBeGreaterThan(0.08);
  expect(brake.visible).toBe(false);
  steerSaucer(s, false, 0, 0, dt);
  view.sync(s, 13 * dt, false, false, 0, 0, 0);
  expect(brake.visible).toBe(true);
  expect(brake.x).toBeGreaterThan(SAUCER.radius);
  s.stun = 0.4;
  const impact = { bumpNx: -1, bumpNy: 0, bumpSpeed: 300 };
  view.sync(s, 14 * dt, false, false, 0, 0, 0, 0, 0, impact);
  expect(body.x).toBeLessThan(0);
  expect(view.root.x).toBe(s.x);
  view.sync(s, 15 * dt, true, false, 0, 0, 0, 0, 0, impact);
  expect(Math.abs(body.x)).toBe(0);
  expect(body.rotation).toBe(0);
  expect(brake.visible).toBe(false);
  view.root.destroy({ children: true });
});

it('all trail looks retain the previous heading at the tail through turns, including in the Bay', () => {
  const trail = new SaucerTrail();
  for (const entry of COSMETICS) {
    if (entry.slot !== 'trail') continue;
    trail.wear(entry.id);
    // Stationary preview with a moving velocity vector. Fly east, then north for 0.2 s.
    const s = { x: 0, y: 0, vx: SAUCER.maxSpeed, vy: 0, stun: 0 };
    trail.sync(s, 1, 0, false);
    s.vx = 0;
    s.vy = -SAUCER.maxSpeed;
    for (let i = 0; i < 12; i++) trail.sync(s, 1, dt, false);
    const sets = trail.root.children.filter(c => c.visible);
    expect(sets).toHaveLength(1);
    const marks = sets[0]!.children;
    const head = marks[1]!, tail = marks.at(-2)!;
    expect(head.x).toBeCloseTo(0);
    expect(head.y).toBeGreaterThan(50);
    expect(tail.x).toBeLessThan(-45);
    expect(tail.alpha).toBeLessThan(head.alpha);
    trail.sync(s, 1, dt, true);
    expect(trail.root.visible).toBe(false);
  }
  trail.root.destroy({ children: true });
});
