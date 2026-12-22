// The flight simulation of every level (docs/ENGINE-MERGE.md F6): saucer, hazards, suspicion fuse, lock-on on
// several targets, camera. DOM-free; the scene renders it and the autopilot / tests drive it.
import type { AidId, PointerState, Vec2 } from '../contracts';
import { VIEW_H, VIEW_W } from '../contracts';
import { RoamingApe, troopTallies } from './roam';
import { MapCollectible } from './collectible';
import type { DeepMap } from '../levels/types';
import type { SegHit } from './geometry';
import { BUMP_STUN, HazardField } from './hazards';
import { newPhotoState } from './photographer'; // L7 cruise code
import {
  FLIGHT_HUD,
  LOCK,
  LockOn,
  RING_R,
  SAUCER,
  SUSPICION,
  ringUnder,
  saucerSpeed,
  steerSaucer,
  suspicionMultiplier,
  type Saucer,
} from './sim';

/** Seconds of invisibility after (re)spawning at a checkpoint. */
export const SAFE_WINDOW = 1.6;
const OFF_MAP = -1e6;

/** Everything that changes frame to frame; copied for look-ahead rollouts. */
export interface FlightState {
  t: number;
  s: Saucer;
  sus: number;
  cool: number;
  porchArm: Float64Array;
  porchLit: Float64Array;
  /** L6 clinic code: hazard time each ambulance was last scrambled (-Infinity = never). */
  ambT: Float64Array;
  /** L7 cruise code: per photographer, the hazard time of its last half-press and the frame centre. */
  photo: Float64Array;
  rabbitStart: number;
  /** Detection ignored while > 0. */
  safe: number;
  bumpCd: number;
  // per-step outputs
  /** Hazard index detecting the saucer this step, or -1. */
  cause: number;
  /** Hazard index bumped this step (respecting the bump cooldown), or -1. */
  bump: number;
  /** Q8 (docs/ENGINE-MERGE.md): the unit normal of that bump, from the obstacle to the saucer (the sparks fly from the contact point). */
  bumpNx: number;
  bumpNy: number;
  /** Approach speed along the surface normal, before the collision reverses it. */
  bumpSpeed: number;
  /** Porch light that clicked on this step, or -1. */
  click: number;
}

export function newFlightState(porches: number, ambulances = 0, photographers = 0): FlightState {
  return {
    t: 0,
    s: { x: 0, y: 0, vx: 0, vy: 0, stun: 0, trimTime: 0 },
    sus: 0,
    cool: 0,
    porchArm: new Float64Array(porches),
    porchLit: new Float64Array(porches),
    ambT: new Float64Array(ambulances).fill(-Infinity),
    rabbitStart: -Infinity,
    photo: newPhotoState(photographers),
    safe: 0,
    bumpCd: 0,
    cause: -1,
    bump: -1,
    bumpNx: 0,
    bumpNy: 0,
    bumpSpeed: 0,
    click: -1,
  };
}

export function copyFlightState(dst: FlightState, src: FlightState): void {
  dst.t = src.t;
  dst.rabbitStart = src.rabbitStart;
  dst.s.x = src.s.x;
  dst.s.y = src.s.y;
  dst.s.vx = src.s.vx;
  dst.s.vy = src.s.vy;
  dst.s.stun = src.s.stun;
  dst.s.trimTime = src.s.trimTime;
  dst.sus = src.sus;
  dst.cool = src.cool;
  dst.porchArm.set(src.porchArm);
  dst.porchLit.set(src.porchLit);
  if (dst.ambT.length === src.ambT.length) dst.ambT.set(src.ambT);
  if (dst.photo.length === src.photo.length) dst.photo.set(src.photo);
  dst.safe = src.safe;
  dst.bumpCd = src.bumpCd;
  dst.cause = src.cause;
  dst.bump = src.bump;
  dst.bumpNx = src.bumpNx;
  dst.bumpNy = src.bumpNy;
  dst.bumpSpeed = src.bumpSpeed;
  dst.click = src.click;
}

const scratchHit: SegHit = { nx: 0, ny: 0, depth: 0 };

/**
 * One physics step. `fdx, fdy` = finger offset from the saucer (world px). Shared by the live sim
 * and the autopilot's rollouts, so predictions match play exactly.
 */
export function stepFlight(
  field: HazardField,
  m: DeepMap,
  st: FlightState,
  down: boolean,
  fdx: number,
  fdy: number,
  dt: number,
  mult: number,
): void {
  st.t += dt;
  field.ambT = st.ambT;
  field.photo = st.photo;
  field.sample(st.t);
  const s = st.s;
  steerSaucer(s, down, fdx, fdy, dt, field.scramble(s.x, s.y));

  const R = SAUCER.radius;
  if (s.x < R) ((s.x = R), (s.vx = Math.abs(s.vx) * 0.3));
  if (s.x > m.w - R) ((s.x = m.w - R), (s.vx = -Math.abs(s.vx) * 0.3));
  if (s.y < R) ((s.y = R), (s.vy = Math.abs(s.vy) * 0.3));
  if (s.y > m.h - R) ((s.y = m.h - R), (s.vy = -Math.abs(s.vy) * 0.3));

  st.bumpCd = Math.max(0, st.bumpCd - dt);
  st.bump = -1;
  const vx = s.vx, vy = s.vy;
  const hit = field.collide(s, scratchHit);
  if (hit >= 0 && st.bumpCd <= 0) {
    st.bump = hit;
    st.bumpNx = scratchHit.nx;
    st.bumpNy = scratchHit.ny;
    st.bumpSpeed = Math.max(0, -vx * st.bumpNx - vy * st.bumpNy);
    st.bumpCd = 0.4;
    s.stun = field.defs[hit]!.type === 'wire' ? 0.4 : BUMP_STUN;
  }

  st.click = field.stepPorches(s.x, s.y, dt, st.porchArm, st.porchLit);
  field.stepAmbulances(s.x, s.y, st.t);
  field.stepPhotographers(s.x, s.y, saucerSpeed(s), st.t);
  if (field.rabbitIndex >= 0) st.rabbitStart = field.stepRabbit(st.rabbitStart, s.x, s.y, saucerSpeed(s));
  if (st.safe > 0) {
    st.safe = Math.max(0, st.safe - dt);
    st.cause = -1;
  } else st.cause = field.detect(s.x, s.y, st.porchLit);
  stepFuse(st, st.cause >= 0, mult, dt);
}

/**
 * The suspicion fuse (`SUSPICION`): while a detector sees the saucer it fills at `rate × mult` per second (1 s from
 * empty to SPOTTED, longer with an aid); out of sight it holds for `grace` s, then drains at `decay` per second.
 */
export function stepFuse(f: { sus: number; cool: number }, exposed: boolean, mult: number, dt: number): void {
  if (exposed) {
    f.sus += SUSPICION.rate * mult * dt;
    f.cool = SUSPICION.grace;
  } else if (f.cool > 0) f.cool -= dt;
  else f.sus -= SUSPICION.decay * dt;
  f.sus = f.sus < 0 ? 0 : f.sus > 1 ? 1 : f.sus;
}

export interface RingRef {
  target: number;
  entry: number;
  ape?: RoamingApe;
}

export type DeepFlightPhase = 'fly' | 'spotted' | 'locking';

/** Screen rows where the saucer is clear of the HUD's name chips and minimap above, and of Zib's speech card below. */
export const SAUCER_CLEAR = { top: 300, bottom: 740 } as const;

/**
 * How far the camera may travel up and down. It stops at the map's edges, except where the shift starts too close to
 * one: there it looks past the edge until the saucer is clear of the HUD (REGRESSIONS F24). The ground is painted
 * that much further (`GroundView`); the saucer still stays on the map.
 */
export function cameraRange(map: { h: number; start: { y: number } }): { top: number; bottom: number } {
  return {
    top: Math.min(0, map.start.y - SAUCER_CLEAR.top),
    bottom: Math.max(map.h - VIEW_H, map.start.y - SAUCER_CLEAR.bottom),
  };
}

/** The live deep-level flight: state + camera + lock-on + finger handling. */
export class DeepFlightSim {
  readonly field: HazardField;
  readonly st: FlightState;
  readonly lock = new LockOn();
  /** All entry rings, two per target, in target order. Delivered targets' rings move off-map. */
  readonly rings: Vec2[] = [];
  readonly ringRef: RingRef[] = [];
  readonly delivered: boolean[];
  readonly mult: number;
  private readonly hasApes: boolean;
  phase: DeepFlightPhase = 'fly';
  camX = 0;
  camY = 0;
  private readonly range: { top: number; bottom: number };
  /** Ring locked onto (index into rings), when phase = 'locking'. */
  lockedRing = -1;
  /** Hazard that filled the meter. */
  spottedBy = -1;
  /** Set on the step lock-on completed. */
  justLocked = false;
  justCollected = false;
  /**
   * Set on the step a roaming ape is caught (its ring index, else -1). Apes are town pickups: caught
   * the moment the hover lock fills, like every map pickup, with no lock pause (docs/REGRESSIONS.md F18).
   */
  justCaught = -1;
  /** Where the last ape was caught (for the catch burst). */
  readonly caughtAt: Vec2 = { x: 0, y: 0 };
  /** Saucer was in a ring (for Zib) */
  inRing = -1;

  constructor(
    readonly map: DeepMap,
    upgrades: ReadonlySet<AidId>,
    t0 = 0,
    readonly troops = troopTallies(map.targets),
    readonly collectible = map.collectible ? new MapCollectible(map.collectible) : null,
  ) {
    this.delivered = map.targets.map(() => false);
    this.field = new HazardField(map.hazards);
    this.st = newFlightState(this.field.porchCount, this.field.ambCount, this.field.photoCount);
    this.field.ambT = this.st.ambT;
    this.field.photo = this.st.photo;
    this.range = cameraRange(map);
    this.mult = suspicionMultiplier(upgrades) / (map.fuseSec ?? 1);
    map.targets.forEach((tg, ti) => {
      tg.entries.forEach((e, ei) => {
        this.rings.push({ x: e.x, y: e.y });
        this.ringRef.push({ target: ti, entry: ei });
      });
      tg.troop?.trails.forEach((trail, entry) => {
        const ape = new RoamingApe(trail.home, trail.lookout, entry * 3 + ti, t0);
        this.rings.push({ x: ape.x, y: ape.y });
        this.ringRef.push({ target: ti, entry, ape });
      });
    });
    this.hasApes = this.troops.some(Boolean);
    if (this.hasApes) this.stepApes(0);
    this.st.t = t0;
    this.field.sample(t0);
    this.collectible?.timeCar?.advance(t0);
    this.place(map.start.x, map.start.y, 0);
  }

  get saucer(): Saucer {
    return this.st.s;
  }

  get suspicion(): number {
    return this.st.sus;
  }

  /** Hazard time (shared with the sunrise clock by the runner). */
  get t(): number {
    return this.st.t;
  }

  /** Put the saucer at (x,y), stopped, with a safe window. */
  place(x: number, y: number, safe = SAFE_WINDOW): void {
    const s = this.st.s;
    s.x = x;
    s.y = y;
    s.vx = s.vy = s.stun = s.trimTime = 0;
    this.st.sus = 0;
    this.st.cool = 0;
    this.st.safe = safe;
    this.st.porchArm.fill(0);
    this.st.rabbitStart = -Infinity;
    this.lock.reset();
    this.collectible?.resetHover();
    this.phase = 'fly';
    this.inRing = this.lockedRing = -1;
    this.spottedBy = -1;
    this.snapCamera();
  }

  markDelivered(target: number): void {
    this.delivered[target] = true;
    for (let i = 0; i < this.rings.length; i++) {
      if (this.ringRef[i]!.target === target) {
        this.rings[i]!.x = OFF_MAP;
        this.rings[i]!.y = OFF_MAP;
      }
    }
  }

  private stepApes(dt: number): void {
    for (let i = 0; i < this.ringRef.length; i++) {
      const { ape, target, entry } = this.ringRef[i]!;
      if (!ape) continue;
      const tally = this.troops[target]!;
      const ring = this.rings[i]!;
      if (tally.full || tally.caught.has(entry)) {
        ring.x = ring.y = OFF_MAP;
      } else {
        if (dt > 0) ape.step(this.t, dt, this.saucer);
        ring.x = ape.x;
        ring.y = ape.y;
      }
    }
  }

  /** Catch the ape of ring `ring` and fly on, without clearing the fuse or granting a spawn shield. */
  private catchApe(ring: number): void {
    const ref = this.ringRef[ring]!;
    const tally = this.troops[ref.target]!;
    this.caughtAt.x = this.rings[ring]!.x;
    this.caughtAt.y = this.rings[ring]!.y;
    tally.catch(ref.entry);
    if (tally.full) this.markDelivered(ref.target);
    this.stepApes(0);
    this.lock.reset();
    this.inRing = -1;
    this.justCaught = ring;
  }

  nearestApe(target: number): Vec2 | undefined {
    let nearest: Vec2 | undefined;
    let best = Infinity;
    for (let i = 0; i < this.ringRef.length; i++) {
      const ref = this.ringRef[i]!;
      const p = this.rings[i]!;
      if (!ref.ape || ref.target !== target || p.x < 0) continue;
      const d = (p.x - this.saucer.x) ** 2 + (p.y - this.saucer.y) ** 2;
      if (d < best) { best = d; nearest = p; }
    }
    return nearest;
  }

  /** A fixed entrance or the current position of a roaming witness. */
  ringPos(target: number, entry: number): Vec2 {
    const e = this.map.targets[target]!.entries[entry] ?? this.ringRef.find(r => r.target === target && r.entry === entry)?.ape;
    if (!e) throw new RangeError('Unknown flight target or entry');
    return { x: e.x, y: e.y };
  }

  private get cameraAnchorX(): number {
    // L9's westward approach gets a little extra space on the left of the portrait frame.
    return this.map.theme === 'storm55' ? VIEW_W * 0.56 : VIEW_W / 2;
  }

  snapCamera(): void {
    const s = this.st.s;
    this.camX = clampN(s.x - this.cameraAnchorX, 0, this.map.w - VIEW_W);
    this.camY = clampN(s.y - VIEW_H * FLIGHT_HUD.camFrac, this.range.top, this.range.bottom);
  }

  private followCamera(dt: number): void {
    const s = this.st.s;
    const tx = clampN(s.x - this.cameraAnchorX + s.vx * 0.3, 0, this.map.w - VIEW_W);
    const ty = clampN(s.y - VIEW_H * FLIGHT_HUD.camFrac + s.vy * 0.3, this.range.top, this.range.bottom);
    const k = 1 - Math.exp(-5 * dt);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
  }

  /** Advance one frame. `pointer` is in logical screen coords; `pointerFree` = not on a HUD button. */
  update(dt: number, pointer: PointerState, pointerFree = true): void {
    this.justLocked = false;
    this.justCollected = false;
    this.justCaught = -1;
    if (this.phase === 'spotted') {
      // the world keeps moving behind the photo-flash freeze (the clock is running)
      this.st.t += dt;
      this.field.sample(this.st.t);
      this.collectible?.timeCar?.advance(this.st.t);
      return;
    }
    if (this.phase === 'locking') {
      this.st.t += dt;
      this.field.sample(this.st.t);
      this.collectible?.timeCar?.advance(this.st.t);
      const ring = this.rings[this.lockedRing]!;
      const k = 1 - Math.exp(-8 * dt);
      const s = this.st.s;
      s.x += (ring.x - s.x) * k;
      s.y += (ring.y - s.y) * k;
      this.followCamera(dt);
      return;
    }
    const s = this.st.s;
    const down = pointer.down && pointerFree;
    const sx = s.x - this.camX;
    const sy = s.y - this.camY;
    stepFlight(this.field, this.map, this.st, down, pointer.x - sx, pointer.y - sy, dt, this.mult);
    this.collectible?.timeCar?.advance(this.st.t);
    if (this.st.sus >= 1) {
      this.collectible?.resetHover();
      this.phase = 'spotted';
      this.spottedBy = this.st.cause;
      return;
    }
    if (this.hasApes) this.stepApes(dt);
    const speed = saucerSpeed(s);
    const idx = ringUnder(s.x, s.y, speed, this.rings, RING_R);
    this.inRing = idx;
    this.justCollected = this.collectible?.update(dt, s, speed, idx) ?? false;
    if (this.lock.update(dt, idx)) {
      if (this.ringRef[idx]!.ape) this.catchApe(idx);
      else {
        this.phase = 'locking';
        this.lockedRing = idx;
        this.justLocked = true;
      }
    }
    this.followCamera(dt);
  }
}

function clampN(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export { LOCK, RING_R };
