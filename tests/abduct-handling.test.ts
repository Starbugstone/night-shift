import './pixi-headless';
import { expect, it } from 'vitest';
import type { GameContext } from '../src/contracts';
import { HumanArt } from '../src/abduct/draw';
import { MASS_KG, responseFor } from '../src/abduct/inertia';
import { Joint, Ragdoll, STEP } from '../src/abduct/ragdoll';
import { ROOMS } from '../src/abduct/rooms';
import { CHAIR_POSE, type Human } from '../src/abduct/rooms/layout';
import { AbductSimulation } from '../src/abduct/simulation';
import { en } from '../src/i18n/en';
import { fr } from '../src/i18n/fr';

it('uses the Specimen Archive load for each body independently of the language', () => {
  for (const id of Object.keys(MASS_KG) as Human[]) {
    for (const lang of [en, fr]) {
      const match = /(\d+)\s*kg/.exec(lang.trophies.specimens.entries[id].weight);
      expect(Number(match?.[1]), id).toBe(MASS_KG[id]);
    }
    expect(responseFor(id)).toBeGreaterThanOrEqual(0.8);
    expect(responseFor(id)).toBeLessThanOrEqual(1.15);
  }
});

function suspended(id: Human) {
  const b = new Ragdoll({ ...CHAIR_POSE, neckX: 270, neckY: 420 }, [], false, undefined, responseFor(id));
  for (let i = 0; i < 2 / STEP; i++) b.step();
  return b;
}

it('heavier specimens start a twist more slowly but reach the same angle', () => {
  const light = suspended('sal');
  const heavy = suspended('doyle');
  for (const b of [light, heavy]) {
    b.rotate(1);
    for (let i = 0; i < 0.25 / STEP; i++) b.step();
  }
  expect(light.tilt - heavy.tilt).toBeGreaterThan(0.04);
  for (const b of [light, heavy]) {
    for (let i = 0; i < 3 / STEP; i++) b.step();
    expect(Math.abs(b.tilt - b.turn)).toBeLessThan(0.15);
    expect(b.maxBoneError()).toBeLessThan(3);
  }
});

it.each([30, 60, 120])('keeps the beam parked and settles a quick lift without a bonk at %i Hz', hz => {
  const sim = new AbductSimulation(ROOMS.farm_chimney, new Set(), { sfx() {} }, () => 0.5);
  const b = sim.body;
  for (let i = 0; i < hz * 2; i++) sim.update(1 / hz);
  const target = b.beamY - 235;
  for (let i = 0; i < Math.round(hz * 37 / 60); i++) {
    sim.pointAt(b.beamX, target, 1 / hz);
    sim.update(1 / hz);
  }
  const parked = b.beamY;
  const release = b.chestY;
  // His feet can still be planted on the bed. The free arm swings out as the torso rises.
  const wrist = b.x[Joint.NearHand]! - b.chestX;
  for (let i = 0; i < hz / 2; i++) sim.update(1 / hz);
  expect(b.beamY).toBe(parked);
  expect(release - b.chestY).toBeLessThan(52);
  expect(Math.abs(b.chestY - parked)).toBeLessThan(16);
  expect(Math.abs(b.x[Joint.NearHand]! - b.chestX - wrist)).toBeGreaterThan(15);
  expect(sim.wake.bonks).toBe(0);
});

it.each([59, 90, 144])('holding on the beam brakes like release through fractional steps at %i Hz', hz => {
  function stop(held: boolean) {
    const sim = new AbductSimulation(ROOMS.farm_chimney, new Set(), { sfx() {} }, () => 0.5);
    const b = sim.body;
    const dt = 1 / hz;
    for (let i = 0; i < hz * 2; i++) sim.update(dt);
    const target = b.beamY - 235;
    for (let i = 0; i < Math.round(hz * 0.6); i++) {
      sim.pointAt(b.beamX, target, dt);
      sim.update(dt);
    }
    const y = b.chestY;
    for (let i = 0; i < hz / 2; i++) {
      if (held) sim.pointAt(b.beamX, b.beamY, dt);
      sim.update(dt);
    }
    expect(y - b.chestY).toBeLessThan(52);
    return b.y;
  }
  expect(stop(true)).toEqual(stop(false));
});

it('a reversing torso receives no extra force even during a sustained fast lift', () => {
  const a = suspended('doyle');
  const b = suspended('doyle');
  for (let i = 0; i < 30; i++) {
    for (const body of [a, b]) {
      body.beamX += 260 * STEP;
      body.trackPull(260 * STEP, 0, STEP);
      body.step(i * STEP * 2);
    }
  }
  for (const body of [a, b]) {
    body.beamX += 260 * STEP;
    body.kick(Joint.Neck, -400, 0);
    body.kick(Joint.Pelvis, -400, 0);
  }
  a.trackPull(260 * STEP, 0, STEP);
  b.trackPull(0, 0, STEP);
  a.step(0.5);
  b.step(0.5);
  expect(a.x).toEqual(b.x);
  expect(a.y).toEqual(b.y);
});

it('a sustained fast drag after take-off keeps the timed crossing trajectory', () => {
  const a = suspended('sal');
  const b = suspended('sal');
  for (let i = 0; i < 100; i++) {
    a.beamX += 260 * STEP;
    b.beamX = a.beamX;
    a.trackPull(260 * STEP, 0, STEP);
    a.step();
    b.step();
    expect(a.x).toEqual(b.x);
    expect(a.y).toEqual(b.y);
  }
});

it('the loose flap reacts to travel, respects reduced motion and never moves the skeleton', () => {
  const ctx = { assets: { get: () => undefined }, time: 0, reducedMotion: false } as unknown as GameContext;
  const art = new HumanArt('doyle', ctx);
  const b = suspended('doyle');
  const flap = art.root.getChildByLabel('loose-detail', true)!;
  const rest = flap.rotation;
  art.sync(b, false, 0);
  b.beamX += 130;
  for (let f = 0; f < 20; f++) {
    b.step(); b.step();
    ctx.time += 1 / 60;
    art.sync(b, false, 0);
  }
  expect(Math.abs(flap.rotation - rest)).toBeGreaterThan(0.15);
  const pose = b.x.slice();
  ctx.reducedMotion = true;
  art.sync(b, false, 0);
  expect(flap.rotation).toBe(rest);
  expect(b.x).toEqual(pose);
  art.root.destroy({ children: true });
});
