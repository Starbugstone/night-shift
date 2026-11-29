// Engine merge, units F1 and F6 (docs/ENGINE-MERGE.md): the hazards of the two training maps are hazard data in the
// one engine's `HazardField`.
//
// Until F7 the oracle was the real `FlightScene`; F7 deleted it. tests/flight-tutorial-parity.test.ts now holds every
// car, dog and neon sign to the tutorial flight's recorded golden (every 0.25 s for 60 s). What stays here: the dogs
// and neon signs are the tutorial flight's own pure functions of the hazard clock (`barkRadius`, `neonOn`,
// `neonScramble`), the cars are `TurnTrack`s (a pure function of time, with the heading `turnLead` ahead of the route),
// the wires are the same segments, and every detector names its SPOTTED card.
import { describe, expect, it } from 'vitest';
import { wrapAngle } from '../src/flight/geometry';
import { HazardField, Route, TurnTrack, type CarHazard, type DogHazard, type NeonHazard } from '../src/flight/hazards';
import { barkRadius, neonOn, neonScramble } from '../src/flight/sim';
import { TRAINING, trainingParts } from './training-flight-harness';

const SECONDS = 120;
const EXACT = 1e-9;

const turn = (a: number, b: number): number => Math.abs(wrapAngle(a - b));

function carsOf(field: HazardField): { def: CarHazard; index: number }[] {
  return field.defs.flatMap((def, index) => def.type === 'car' ? [{ def, index }] : []);
}

describe.each(TRAINING)('$id hazards as hazard data', (level) => {
  const hazards = level.map.hazards;

  it('turns each car on its TurnTrack, the heading turnLead ahead of the route', () => {
    const field = new HazardField(hazards);
    const cars = carsOf(field);
    expect(cars.length).toBeGreaterThan(0);
    for (const { def, index } of cars) {
      expect(def.turnRate, 'a training car turns at a capped rate').toBeDefined();
      const track = new TurnTrack(new Route(def.path, def.loop), def.speed, def.dwell, def.turnRate!);
      const at = { x: 0, y: 0 };
      let moved = 0;
      for (let n = 1; n <= SECONDS * 60; n++) {
        field.sample(n / 60);
        const car = field.cars[index]![0]!;
        track.place(n / 60, at);
        expect(Math.hypot(car.x - at.x, car.y - at.y), `frame ${n}: position`).toBeLessThan(EXACT);
        expect(turn(car.heading, track.heading(n / 60 + (def.turnLead ?? 0))), `frame ${n}: heading`).toBeLessThan(EXACT);
        moved = Math.max(moved, Math.hypot(car.x - def.path[0]!.x, car.y - def.path[0]!.y));
      }
      expect(moved).toBeGreaterThan(500);
    }
  });

  it('pulses each dog and flickers each neon sign as the tutorial flight did, on one clock', () => {
    const field = new HazardField(hazards);
    const dogs = field.defs.flatMap((def, index) => def.type === 'dog' ? [{ def: def as DogHazard, index }] : []);
    const neons = field.defs.flatMap((def, index) => def.type === 'neon' ? [{ def: def as NeonHazard, index }] : []);
    expect(dogs.length).toBeGreaterThan(0);
    let off = 0;
    for (let n = 1; n <= SECONDS * 60; n++) {
      const t = n / 60;
      field.sample(t);
      for (const { def, index } of dogs) {
        expect(Math.abs(field.a[index]! - barkRadius(t, def.rMin, def.rMax, def.period)), `frame ${n}: bark radius`).toBeLessThan(EXACT);
      }
      for (const { index } of neons) {
        // the tutorial flight flickered every sign on one clock, with no offset
        expect(field.on[index] === 1, `frame ${n}: neon lit`).toBe(neonOn(t));
        expect(Math.abs(field.a[index]! - neonScramble(t)), `frame ${n}: scramble`).toBeLessThan(EXACT);
        if (!field.on[index]) off++;
      }
    }
    if (neons.length) expect(off, 'the sign never stuttered: the comparison saw nothing').toBeGreaterThan(0);
  });

  it('gives the saucer the same wires to bump into', () => {
    const wires = hazards.flatMap(h => h.type === 'wire' ? [{ ax: h.ax, ay: h.ay, bx: h.bx, by: h.by }] : []);
    expect(wires).toEqual(trainingParts(level.map).powerLines);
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
