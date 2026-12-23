// Flight simulation pieces: saucer steering, the suspicion constants, lock-on and the hazard pulses.
// DOM-free so it can be unit tested.
import type { Vec2 } from '../contracts';

export interface Saucer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds of lost control after bumping a power line. */
  stun: number;
  /** Time deliberately countersteering, starting inside the dead zone. */
  trimTime?: number;
}

export const SAUCER = {
  radius: 44,
  accel: 1500,
  maxSpeed: 430,
  /** Light drag while steering, for inertia. */
  drag: 1.1,
  /** Strong drag after release: brakes into a hover. */
  brake: 4.2,
  /** Extra damping for catching the saucer under a held thumb at parking speed. */
  trimBrake: 7,
  /** Finger this close to the saucer = no thrust. */
  deadzone: 16,
  /** Finger this far away = full thrust. */
  fullAt: 170,
};

/**
 * Accelerate toward (dx,dy) — the finger's offset from the saucer — or brake.
 * `steerRot` rotates the thrust (neon scramble).
 */
export function steerSaucer(s: Saucer, down: boolean, dx: number, dy: number, dt: number, steerRot = 0): void {
  const d = Math.hypot(dx, dy);
  // Start only inside the dead zone, directly against travel. A held thumb can
  // drift up to another 14 px behind the hull as it stops from parking speed.
  const held = s.trimTime ?? 0;
  let counter = false;
  if (down && s.stun <= 0 && d >= SAUCER.deadzone * 0.4 && d <= SAUCER.deadzone + (held > 0 ? 14 : 0)) {
    const speed = saucerSpeed(s);
    const along = dx * s.vx + dy * s.vy;
    const thrust = steerRot === 0 ? along : along * Math.cos(steerRot) + (dx * s.vy - dy * s.vx) * Math.sin(steerRot);
    counter = speed < LOCK.maxSpeed && thrust < -0.9 * d * speed;
  }
  s.trimTime = counter ? held + dt : 0;
  if (down && s.stun <= 0 && d > SAUCER.deadzone && !counter) {
    const k = Math.min(1, (d - SAUCER.deadzone) / SAUCER.fullAt);
    let ux = dx / d;
    let uy = dy / d;
    if (steerRot !== 0) {
      const c = Math.cos(steerRot);
      const sn = Math.sin(steerRot);
      const rx = ux * c - uy * sn;
      uy = ux * sn + uy * c;
      ux = rx;
    }
    s.vx += ux * SAUCER.accel * k * dt;
    s.vy += uy * SAUCER.accel * k * dt;
    const f = Math.exp(-SAUCER.drag * dt);
    s.vx *= f;
    s.vy *= f;
  } else {
    // At parking speed a thumb just behind the centre can check the last bit of
    // drift without reversing thrust. Lifting the thumb always gives the usual coast.
    let brake = s.stun > 0 ? 1.5 : SAUCER.brake;
    if (s.trimTime > 0.06) {
      const trim = Math.min(1, Math.max(0, 2 * (1 - saucerSpeed(s) / LOCK.maxSpeed)));
      brake += SAUCER.trimBrake * trim;
    }
    const f = Math.exp(-brake * dt);
    s.vx *= f;
    s.vy *= f;
  }
  const sp = Math.hypot(s.vx, s.vy);
  if (sp > SAUCER.maxSpeed) {
    // after a dash the excess bleeds off quickly instead of snapping
    const cap = Math.max(SAUCER.maxSpeed, sp * Math.exp(-6 * dt));
    s.vx *= cap / sp;
    s.vy *= cap / sp;
  }
  if (s.stun > 0) s.stun = Math.max(0, s.stun - dt);
  s.x += s.vx * dt;
  s.y += s.vy * dt;
}

/**
 * Power lines collide as a capsule around the straight pole-to-pole segment. The two drawn
 * wires sit `wireGap` either side of that segment with a gentle `sag`, so the drawing never
 * strays more than `maxWireOffset()` px from what you actually hit.
 */
export const POWER_LINE = {
  /** Fraction of SAUCER.radius used for the hit capsule. */
  hitFrac: 0.8,
  /** Quadratic control-point drop at mid-span (the curve itself drops half this). */
  sag: 4,
  /** Each wire's offset from the collision segment. */
  wireGap: 4,
  /** Drawn pole radius. */
  poleR: 11,
};

/** Largest distance between a drawn wire and its collision segment. */
export function maxWireOffset(): number {
  return POWER_LINE.wireGap + POWER_LINE.sag / 2;
}

/**
 * Screen-space layout of flight HUD pieces that sit over the play field (logical px), so the
 * spawn point can be checked against them.
 */
export const FLIGHT_HUD = {
  /** Tutorial pill centre y and height. */
  tutY: 770,
  tutH: 60,
  /** Zib's bubble never rises above this y (three wrapped lines). */
  zibTop: 836,
  /** Saucer sprite size. */
  saucer: 120,
  /** Camera keeps the saucer this far down the screen (fraction of VIEW_H). */
  camFrac: 0.58,
};

export function saucerSpeed(s: Saucer): number {
  return Math.hypot(s.vx, s.vy);
}

/**
 * v2 detection: the meter is a 1-second fuse. Any detector (cone, bark, searchlight, porch
 * light...) fills it at `rate` (1.0 s from empty to SPOTTED; 1.25 s with Hush Drive). Overlapping
 * detectors do not stack. After `grace` seconds out of every detector it drains at `decay`/s.
 */
export const SUSPICION = {
  rate: 1,
  decay: 1.5,
  /** Seconds after leaving a hazard before decay starts. */
  grace: 0.25,
};

/**
 * v0.2 helpers & bay: the Lower Town Detection helper makes the spotting fuse last `fuse` times as long. Detectors'
 * geometry, timing and tells never change; only the meter fills slower.
 */
export const LOW_DETECTION = { fuse: 1.5 } as const;

/**
 * How fast the fuse fills for the aids in play (v0.2 helpers & bay, src/levels/economy.ts): the shop economy's Hush
 * Drive stretches it from 1.0 s to 1.25 s (`hush_flight`); the Lower Town Detection helper makes it last
 * LOW_DETECTION.fuse times as long. Detectors never change.
 */
export function suspicionMultiplier(upgrades: { has(id: string): boolean }): number {
  return (upgrades.has('hush_flight') ? 0.8 : 1) / (upgrades.has('low_detection') ? LOW_DETECTION.fuse : 1);
}

/** Entry ring radius (drawn); lock-on needs the saucer centre within LOCK.insideFrac of it. */
export const RING_R = 60;

export const LOCK = {
  time: 1,
  maxSpeed: 110,
  /** Fraction of the ring radius the saucer centre must be within. */
  insideFrac: 0.8,
  /** Progress drains this many times faster than it fills. */
  drain: 2,
};

/** Returns the index of the ring the saucer is hovering in, or -1. */
export function ringUnder(
  x: number,
  y: number,
  speed: number,
  rings: readonly Vec2[],
  ringRadius: number,
): number {
  if (speed > LOCK.maxSpeed) return -1;
  const r = ringRadius * LOCK.insideFrac;
  for (let i = 0; i < rings.length; i++) {
    const p = rings[i]!;
    const dx = x - p.x;
    const dy = y - p.y;
    if (dx * dx + dy * dy <= r * r) return i;
  }
  return -1;
}

/** Hover in the same ring for LOCK.time seconds to lock on. */
export class LockOn {
  progress = 0;
  ring = -1;

  constructor(private readonly hold = LOCK.time, private readonly drain = LOCK.drain) {}

  /** Returns true on the frame lock-on completes. */
  update(dt: number, ringIndex: number): boolean {
    if (ringIndex >= 0) {
      if (ringIndex !== this.ring) {
        this.ring = ringIndex;
        this.progress = 0;
      }
      this.progress += dt;
      if (this.progress >= this.hold) {
        this.progress = this.hold;
        return true;
      }
    } else if (this.ring >= 0) {
      this.progress -= dt * this.drain;
      if (this.progress <= 0) {
        this.progress = 0;
        this.ring = -1;
      }
    }
    return false;
  }

  get fraction(): number {
    return this.progress / this.hold;
  }

  reset(): void {
    this.progress = 0;
    this.ring = -1;
  }
}

/** Dog bark radius: smooth pulse between rMin and rMax. */
export function barkRadius(t: number, rMin: number, rMax: number, period: number): number {
  const p = 0.5 - 0.5 * Math.cos((t / period) * Math.PI * 2);
  return rMin + (rMax - rMin) * p * p;
}

/** Neon flicker: mostly on, with stutters. */
export function neonOn(t: number): boolean {
  const cyc = t % 2.7;
  if (cyc > 2.2 && cyc < 2.35) return false;
  if (cyc > 2.42 && cyc < 2.5) return false;
  return Math.sin(t * 31) > -0.92;
}

/** Steering scramble angle while inside an active neon glow (radians). */
export function neonScramble(t: number): number {
  return 0.45 * Math.sin(t * 5.3) + 0.25 * Math.sin(t * 12.7 + 1.3);
}
