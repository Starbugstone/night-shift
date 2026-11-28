// Engine-merge parity, unit F1 (docs/ENGINE-MERGE.md): the hazards of the two training maps, written as hazard
// data, move as the tutorial flight's own vehicles, dogs and neon signs do.
//
// The oracle is the real `FlightScene`, idling at its launch for two minutes. Dogs, neon and the headlight sweep
// are pure functions of the hazard clock in both engines and must agree to 1e-9. The car cannot: the tutorial's
// `PathFollower` steps with the frame, loses up to one step each time it stops (at exactly 60 fps, a 1.6 s dwell
// lasts 97 frames, not 96: a float residue) and starts each turn one step early. `TurnTrack` is that motion with
// the step taken to zero, so the car is held to "never more than one frame per stop apart", and a follower
// stepped 64 times finer must close in by the same factor. F7 deletes this file with the tutorial flight.
import { describe, expect, it } from 'vitest';
import { ART } from '../src/art-manifest';
import { wrapAngle } from '../src/flight/geometry';
import { HazardField, Route, TurnTrack, type CarHazard, type DogHazard, type NeonHazard } from '../src/flight/hazards';
import { FlightScene } from '../src/flight/scene';
import { PathFollower, barkRadius, neonOn, neonScramble } from '../src/flight/sim';
import { DT, TRAINING, flightContext } from './training-flight-harness';

const SECONDS = 120;
const EXACT = 1e-9;

const turn = (a: number, b: number): number => Math.abs(wrapAngle(a - b));

function carsOf(field: HazardField): { def: CarHazard; index: number }[] {
  return field.defs.flatMap((def, index) => def.type === 'car' ? [{ def, index }] : []);
}

/** Stops the car has begun by time t: the opening wait, then one at each end it reaches. */
function stops(def: CarHazard, t: number): number {
  const run = new Route(def.path, false).total / def.speed;
  return 1 + Math.floor(t / (run + def.dwell));
}

describe.each(TRAINING)('$id hazards as hazard data', (level) => {
  const hazards = level.shift.map.hazards;

  it('has the tutorial flight idle safely at its launch for the whole comparison', () => {
    const scene = new FlightScene({ ctx: flightContext(), level, spotted: 0, onLocked() {}, onQuit() {} });
    for (let n = 0; n < SECONDS * 60; n++) scene.update(DT);
    expect(scene.state).toBe('fly');
    expect(scene.hazT).toBeCloseTo(SECONDS, 6);
  });

  it('drives each car along the same route, never more than one frame per stop from the tutorial vehicle', () => {
    const scene = new FlightScene({ ctx: flightContext(), level, spotted: 0, onLocked() {}, onQuit() {} });
    const field = new HazardField(hazards);
    const cars = carsOf(field);
    expect(cars.length).toBe(level.map.vehicles.length);
    expect(cars.length).toBeGreaterThan(0);
    let moved = 0;
    for (let n = 1; n <= SECONDS * 60; n++) {
      scene.update(DT);
      field.sample(n / 60);
      for (const [k, { def, index }] of cars.entries()) {
        const old = scene.vehicles[k]!;
        const car = field.cars[index]![0]!;
        const slip = stops(def, n / 60);
        const apart = Math.hypot(old.path.x - car.x, old.path.y - car.y);
        moved = Math.max(moved, Math.hypot(old.path.x - def.path[0]!.x, old.path.y - def.path[0]!.y));
        expect(apart, `frame ${n}: position`).toBeLessThanOrEqual(def.speed * DT * slip + 1e-6);
        expect(turn(old.path.heading, car.heading), `frame ${n}: heading`).toBeLessThanOrEqual(def.turnRate! * DT * (slip + 1) + 1e-6);
        // the headlights: the same sweep about the heading, from the same point ahead of the centre
        expect(turn(old.coneAngle - old.path.heading, car.cone - car.heading), `frame ${n}: sweep`).toBeLessThan(EXACT);
        const nose = (ART[def.key]?.h ?? 150) * 0.45;
        expect(Math.hypot(car.ox - car.x, car.oy - car.y), `frame ${n}: nose`).toBeCloseTo(nose, 9);
        expect(Math.hypot(old.ox - old.path.x, old.oy - old.path.y), `frame ${n}: tutorial nose`).toBeCloseTo(nose, 9);
      }
    }
    // the comparison saw the cars drive: two cars parked at the start would pass every line above
    expect(moved).toBeGreaterThan(500);
  });

  it('is the tutorial follower with its step taken to zero', () => {
    const field = new HazardField(hazards);
    const SUB = 64;
    for (const { def, index } of carsOf(field)) {
      const follower = new PathFollower(def.path, def.speed, def.dwell, def.turnRate);
      follower.update(0); // as FlightScene.reset does: the car begins by waiting at the start of its route
      let moved = 0;
      for (let n = 1; n <= SECONDS * 60; n++) {
        for (let k = 0; k < SUB; k++) follower.update(DT / SUB);
        field.sample(n / 60);
        const car = field.cars[index]![0]!;
        const slip = stops(def, n / 60);
        moved = Math.max(moved, Math.hypot(car.x - def.path[0]!.x, car.y - def.path[0]!.y));
        expect(Math.hypot(follower.x - car.x, follower.y - car.y), `frame ${n}: position`).toBeLessThanOrEqual(def.speed * DT / SUB * slip + 1e-6);
        expect(turn(follower.heading, car.heading), `frame ${n}: heading`).toBeLessThanOrEqual(def.turnRate! * DT / SUB * (slip + 1) + 1e-6);
      }
      expect(moved).toBeGreaterThan(500);
    }
  });

  it('pulses each dog and flickers each neon sign exactly as the tutorial flight does', () => {
    const scene = new FlightScene({ ctx: flightContext(), level, spotted: 0, onLocked() {}, onQuit() {} });
    const field = new HazardField(hazards);
    const dogs = field.defs.flatMap((def, index) => def.type === 'dog' ? [{ def: def as DogHazard, index }] : []);
    const neons = field.defs.flatMap((def, index) => def.type === 'neon' ? [{ def: def as NeonHazard, index }] : []);
    expect(dogs.length).toBe(level.map.dogs.length);
    expect(neons.length).toBe(level.map.neons.length);
    let off = 0;
    for (let n = 1; n <= SECONDS * 60; n++) {
      scene.update(DT);
      field.sample(n / 60);
      for (const [k, { index }] of dogs.entries()) {
        const d = level.map.dogs[k]!;
        expect(Math.abs(field.a[index]! - barkRadius(scene.hazT, d.rMin, d.rMax, d.period)), `frame ${n}: bark radius`).toBeLessThan(EXACT);
      }
      for (const { index } of neons) {
        // the tutorial flight flickers every sign on one clock, with no offset
        expect(field.on[index] === 1, `frame ${n}: neon lit`).toBe(neonOn(n / 60));
        expect(Math.abs(field.a[index]! - neonScramble(scene.hazT)), `frame ${n}: scramble`).toBeLessThan(EXACT);
        if (!field.on[index]) off++;
      }
    }
    if (neons.length) expect(off, 'the sign never stuttered: the comparison saw nothing').toBeGreaterThan(0);
  });

  it('gives the saucer the same wires to bump into', () => {
    const wires = hazards.flatMap(h => h.type === 'wire' ? [{ ax: h.ax, ay: h.ay, bx: h.bx, by: h.by }] : []);
    expect(wires).toEqual(level.map.powerLines);
    for (const h of hazards) if (h.type === 'wire') expect(h.kind).toBe('power');
  });

  it('names every detector for the SPOTTED card', () => {
    const field = new HazardField(hazards);
    for (const { index } of carsOf(field)) expect(field.spotCause(index)).toBe('driver');
    field.defs.forEach((def, index) => { if (def.type === 'dog') expect(field.spotCause(index)).toBe('dog'); });
  });
});

describe('TurnTrack', () => {
  const square = [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 300 }, { x: 0, y: 300 }];

  it('waits at the start of a there-and-back route, facing down it, before it first drives', () => {
    const track = new TurnTrack(new Route([{ x: 0, y: 0 }, { x: 600, y: 0 }], false), 100, 2, 2.6);
    const at = { x: 0, y: 0 };
    track.place(1.9, at);
    expect(at.x).toBe(0);
    expect(track.heading(1.9)).toBe(0);
    track.place(3, at);
    expect(at.x).toBeCloseTo(100, 9);
    // at the far end (t = 8) it turns round at 2.6 rad/s: half a second in, 1.3 rad
    track.place(8.5, at);
    expect(at.x).toBe(600);
    expect(Math.abs(track.heading(8.5))).toBeCloseTo(1.3, 9);
    expect(Math.abs(track.heading(8 + Math.PI / 2.6 + 0.01))).toBeCloseTo(Math.PI, 9);
  });

  it('keeps turning as it drives off when the dwell is shorter than half a turn', () => {
    const track = new TurnTrack(new Route([{ x: 0, y: 0 }, { x: 600, y: 0 }], false), 100, 1, 2.6);
    const at = { x: 0, y: 0 };
    // arrives at t = 7, leaves at t = 8 having turned 2.6 rad of π
    track.place(8.1, at);
    expect(at.x).toBeCloseTo(590, 9);
    expect(Math.abs(track.heading(8.1))).toBeCloseTo(2.6 * 1.1, 9);
    expect(Math.abs(track.heading(8.3))).toBeCloseTo(Math.PI, 9);
  });

  it('repeats every lap after the first', () => {
    const track = new TurnTrack(new Route([{ x: 0, y: 0 }, { x: 600, y: 0 }, { x: 600, y: 200 }], false), 100, 1, 2.6);
    const a = { x: 0, y: 0 };
    const b = { x: 0, y: 0 };
    for (let t = 0; t < track.period; t += 0.05) {
      track.place(track.period + t, a);
      track.place(3 * track.period + t, b);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(EXACT);
      expect(turn(track.heading(track.period + t), track.heading(3 * track.period + t))).toBeLessThan(EXACT);
    }
  });

  it('never turns faster than its rate, on a route there and back or round a loop', () => {
    for (const loop of [false, true]) {
      const track = new TurnTrack(new Route(square, loop), 120, 0.4, 2.6);
      let prev = track.heading(0);
      let turned = 0;
      for (let n = 1; n <= 60 * 60; n++) {
        const h = track.heading(n / 60);
        expect(turn(h, prev), `${loop ? 'loop' : 'there and back'} frame ${n}`).toBeLessThanOrEqual(2.6 / 60 + 1e-9);
        turned += turn(h, prev);
        prev = h;
      }
      expect(turned).toBeGreaterThan(Math.PI);
    }
  });

  it('is read by the field for a car with a turn rate, in place of the corner blend', () => {
    const car: CarHazard = {
      type: 'car', key: 'flight/sedan_top', role: 'patrol', path: square, loop: true, speed: 120, dwell: 0, phase: 90,
      coneRange: 200, coneHalf: 0.3, sweepAmp: 0, sweepRate: 0, barR: 0, turnRate: 2.6,
    };
    const field = new HazardField([car]);
    const track = new TurnTrack(new Route(square, true), 120, 0, 2.6);
    const at = { x: 0, y: 0 };
    for (let n = 0; n < 600; n++) {
      field.sample(n / 60);
      track.place(90 / 120 + n / 60, at);
      expect(field.cars[0]![0]!.x).toBe(at.x);
      expect(field.cars[0]![0]!.y).toBe(at.y);
      expect(field.cars[0]![0]!.heading).toBe(track.heading(90 / 120 + n / 60));
    }
  });
});
