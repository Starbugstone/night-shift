import type { FlightAutopilotIntent, Vec2 } from '../../src/contracts';
import { DeepFlightSim } from '../../src/flight/deep-sim';
import { LOCK, SAUCER } from '../../src/flight/sim';
import { TIME_CAR } from '../../src/flight/time-car';
import { TimeCarPilot } from '../../src/flight/time-car-pilot';
import type { DeepLevelDef } from '../../src/levels/types';
import { BEELINE_DELAYS } from './beeline';
import { humanSteering, PROFILES, type HumanProfile } from './human';

const DT = 1 / 60;
export interface CarAttempt {
  contact: boolean;
  qualifyingSec: number;
  peak: number;
  caughtAt?: number;
  firstDetector?: number;
  miss?: 'spotted' | 'no intercept' | 'speed mismatch' | 'partial lock';
}

export class CarFirst {
  readonly attempt: CarAttempt = { contact: false, qualifyingSec: 0, peak: 0 };
  private readonly plan: TimeCarPilot;
  private interrupted = false;
  private readonly hand: ReturnType<typeof humanSteering>;

  constructor(private readonly sim: DeepFlightSim, profile: HumanProfile, seed: number) {
    this.plan = new TimeCarPilot(sim);
    this.hand = humanSteering(profile, seed);
  }

  get active(): boolean {
    return !this.interrupted && !!this.sim.collectible?.timeCar?.visible;
  }

  steer(): FlightAutopilotIntent {
    const { saucer: s, camX, camY, t } = this.sim;
    return this.hand(this.plan.intent(), t, s.x - camX, s.y - camY, this.plan.mode);
  }

  record(): void {
    const sim = this.sim;
    const car = sim.collectible!.timeCar!;
    if (sim.justCollected) this.attempt.caughtAt = sim.t;
    if (sim.st.cause >= 0) this.attempt.firstDetector ??= sim.st.cause;
    if (sim.spottedBy >= 0) this.interrupted = true;
    if (car.phase === 'open' || sim.justCollected) {
      const { saucer } = sim;
      if (Math.hypot(saucer.x - car.position.x, saucer.y - car.position.y) <= TIME_CAR.radius * LOCK.insideFrac) {
        this.attempt.contact = true;
        if (car.matching) this.attempt.qualifyingSec += DT;
      }
      this.attempt.peak = Math.max(this.attempt.peak, car.progress);
    }
  }

  result(): CarAttempt {
    const a = this.attempt;
    if (a.caughtAt === undefined) {
      a.miss = this.interrupted ? 'spotted' : !a.contact ? 'no intercept'
        : a.peak > 0 ? 'partial lock' : 'speed mismatch';
    }
    return a;
  }
}

const direct = (sim: DeepFlightSim, target: Vec2, hover = false): FlightAutopilotIntent => {
  const { saucer: s, camX, camY } = sim;
  const dx = target.x - s.x;
  const dy = target.y - s.y;
  const d = Math.hypot(dx, dy);
  const lead = Math.min(SAUCER.deadzone + SAUCER.fullAt, d * 1.4);
  return {
    down: !hover || d > 14 || Math.hypot(s.vx, s.vy) > 65,
    x: s.x - camX + dx * lead / Math.max(1, d) - s.vx * (d < 130 ? 0.35 : 0.1),
    y: s.y - camY + dy * lead / Math.max(1, d) - s.vy * (d < 130 ? 0.35 : 0.1),
  };
};

/** A clumsy thumb: slower to see, softer on the stick and shakier than the casual model. */
export const CLUMSY: HumanProfile = { ...PROFILES.casual, name: 'clumsy', jitter: 11, drift: 32 };

/**
 * A chase by eye (user, 2026-12-23: "I'm finding it very hard to pick up the delorian"). `CarFirst` flies a plan that
 * knows the car's coming acceleration, so it called the old 40 px/s match fair. This hand waits at `wait`, then follows
 * the car it saw `lag` seconds ago, carried on at the speed it had then. `gain` is how firmly it corrects.
 */
export function chaseByEye(level: DeepLevelDef, profile: HumanProfile, seed: number, lag: number, gain: number, wait: Readonly<Vec2>): boolean {
  const sim = new DeepFlightSim(level.map, new Set(), TIME_CAR.launch - 1);
  sim.place(wait.x, wait.y, 0);
  const car = sim.collectible!.timeCar!;
  const hand = humanSteering({ ...profile, reaction: 0 }, seed); // the reaction is `lag`
  const seen: { x: number; y: number; v: number }[] = [];
  while (car.visible && sim.phase === 'fly') {
    seen.push({ x: car.position.x, y: car.position.y, v: car.speed });
    const then = seen[Math.max(0, seen.length - 1 - Math.round(lag / DT))]!;
    const s = sim.saucer;
    const go = car.elapsed > TIME_CAR.opens - 0.3 + lag;
    const goal = go ? { x: then.x + then.v * lag, y: then.y, v: then.v } : { ...wait, v: 0 };
    const ax = (goal.x - s.x) * gain * gain + (goal.v - s.vx) * 1.5 * gain + s.vx * SAUCER.drag;
    const ay = (goal.y - s.y) * gain * gain - s.vy * 1.5 * gain + s.vy * SAUCER.drag;
    const force = Math.hypot(ax, ay);
    const finger = (SAUCER.deadzone + SAUCER.fullAt * Math.min(1, force / SAUCER.accel)) / Math.max(1, force);
    const x = s.x - sim.camX;
    const y = s.y - sim.camY;
    const thumb = hand({ down: force > 35, x: x + ax * finger, y: y + ay * finger }, sim.t, x, y, 'chase');
    sim.update(DT, { ...thumb, pressed: false, released: false });
  }
  return car.phase === 'caught';
}

/**
 * Approaches with no plan. Diving at the parked car and parking in its path must always miss. Waiting at the launch and
 * chasing the car as it leaves may catch it: it still has to match the car's speed, and the car is an optional bonus
 * (user, 2026-12-23). The no-straight-line rule for the entry rings is a separate check.
 */
export const NAIVE_CAR_MISSES = ['direct', 'park on path'] as const;

export function naiveCarCatches(level: DeepLevelDef): { mode: string; delay: number; caught: boolean }[] {
  return BEELINE_DELAYS.flatMap(delay => (['direct', 'at launch', 'park on path'] as const).map(mode => {
    const sim = new DeepFlightSim(level.map, new Set(), delay);
    const car = sim.collectible!.timeCar!;
    while (car.visible && sim.phase === 'fly') {
      const intent = mode === 'at launch' && sim.t < TIME_CAR.launch
        ? { down: false, x: 270, y: 480 }
        : direct(sim, mode === 'park on path' ? { x: TIME_CAR.bay.x + 250, y: TIME_CAR.bay.y } : car.position, mode === 'park on path');
      sim.update(DT, { ...intent, pressed: false, released: false });
    }
    return { mode, delay, caught: car.phase === 'caught' };
  }));
}
