// Deep-level flight hazards: data definitions and a DOM-free runtime.
//
// Every hazard is a pure function of the hazard clock `t` and, for the triggered ones (porch lights,
// ambulances, photographers, the L10 rabbit), a trigger state kept in the flight state, so the same
// field can be sampled at future times (the autopilot looks ahead this way) and the drawn shape
// is always the hit shape: render code reads the positions/angles sampled here.
import { COW, CLOP, RABBIT, cycleTime, rabbitStart, inRabbitRun, type GrailHazard } from './grail';
import { cameraHeading } from './recital';
import type { Vec2 } from '../contracts';
import { burstPhase, type CameraBurst } from './invasion1953';
import { circleSegment, pointInCircle, pointInCone, wrapAngle, type SegHit } from './geometry';
import { POWER_LINE, SAUCER, barkRadius, neonOn, neonScramble, type Saucer } from './sim';
// L5 pier code: the lighthouse beam
import { beamAngle, lighthouseCovers, type LighthouseHazard } from './lighthouse';
// L6 clinic code: the ambulance scramble
import { AmbPhase, ambulancePose, triggerAmbulances, type AmbulanceHazard, type AmbulancePose } from './ambulance';
import { HUM_WARNING, humPhase, inHumBelt, type HumSlab } from './monolith';
// L7 cruise code: the deck photographer and the deck stewards
import { STEWARD_REACH, inFrame, newPhotoState, stewardPose, stewardSees, triggerPhotographers, PHOTO, type PhotographerHazard, type StewardHazard, type StewardPose } from './photographer';

export type CarKey = 'flight/police_top' | 'flight/sedan_top' | 'flight/taxi_top' | 'flight/pickup_top' | 'flight/van_top'
  // L5 pier code: the harbour patrol boat drives a water path
  | 'flight/patrol_boat_top'
  // v4 L9 1955
  | 'flight/police55_top'
  // v4 openings: 1953 evacuation traffic
  | 'flight/sedan55_top' | 'flight/wagon55_top';

/** A car on a route: police cruiser (light bar), patrol car or plain car. */
export interface CarHazard {
  type: 'car';
  key: CarKey;
  /** 'driver' (one engine, docs/ENGINE-MERGE.md F1): a neighbour's car, no siren and no light bar; its own SPOTTED card. */
  role: 'police' | 'patrol' | 'driver';
  path: Vec2[];
  /** Closed loop (last point joins the first) or back-and-forth. */
  loop: boolean;
  speed: number;
  /** Ping-pong only: seconds turning round at each end (the headlights sweep). */
  dwell: number;
  /** Start offset along the route, px. */
  phase: number;
  coneRange: number;
  coneHalf: number;
  sweepAmp: number;
  sweepRate: number;
  /** Rotating light-bar detection radius around the car; 0 = none. */
  barR: number;
  /**
   * One engine (F1): the car turns at no more than this many rad/s, at corners and when it turns round at an end
   * (the headlights swing as it does, and may still be swinging as it drives off). A there-and-back car with a turn
   * rate first waits `dwell` at the start of its route, then drives (`TurnTrack`). Omitted: the car drives off at
   * once, corners blend over 60 px and it turns exactly half a turn over `dwell`.
   */
  turnRate?: number;
  /**
   * One engine (F6): seconds the heading of a `turnRate` car runs ahead of its route: it starts each turn this much
   * before it reaches the corner or the end. Default 0.
   */
  turnLead?: number;
  /** One engine (F1): the car's length in px. Its headlights start 0.45 of it ahead of the centre. Default 150. */
  noseLen?: number;
}

/** A stream of cars along a road lane, evenly spaced, each with headlights. */
export interface TrafficHazard {
  type: 'traffic';
  dir: 'h' | 'v';
  /** Lane centre line (y for 'h', x for 'v'). */
  at: number;
  from: number;
  to: number;
  /** +1 = towards `to`. */
  sign: 1 | -1;
  speed: number;
  gap: number;
  /** v4 openings: L9's Saturday-night cruisers (their own SPOTTED card). */
  cruise?: boolean;
  offset: number;
  coneRange: number;
  coneHalf: number;
  keys: readonly CarKey[];
}

/** Motion-sensor porch light: arms after PORCH.arm s inside `trigger`, then lights radius `r` for PORCH.lit s. */
export interface PorchHazard {
  type: 'porch';
  x: number;
  y: number;
  trigger: number;
  r: number;
  /** 'wall' (default): a lamp on a house wall. 'post': a yard light on its own garden post. */
  mount?: 'wall' | 'post';
}

/** Insomniac at a window (Mrs. Pruitt): a narrow binocular cone that sweeps and snaps between angles. */
export interface WatcherHazard {
  type: 'watcher';
  name: string;
  x: number;
  y: number;
  range: number;
  half: number;
  /** Base angles visited in turn, radians. */
  angles: readonly number[];
  /** Seconds at each base angle before snapping to the next. */
  hold: number;
  sweepAmp: number;
  sweepRate: number;
  skin?: 'cafe55' | 'spotter53'; // v4 openings: spotter53 = 1953 sky-watch volunteer
}

export interface DogHazard {
  type: 'dog';
  x: number;
  y: number;
  rMin: number;
  rMax: number;
  period: number;
  phase: number;
  /** One engine (F2): a dog asleep in its yard: a floating "z", and "woof?" as its ring peaks. Default false. */
  dozing?: boolean;
  /** One engine (F6): seconds between barks while its ring holds the saucer. Default `BARK_EVERY`. */
  barkEvery?: number;
  /** One engine (F6): it barks the moment its ring catches the saucer, even within `barkEvery` of its last bark. */
  barkOnEntry?: boolean;
}

/** Seconds between a dog's barks while its ring holds the saucer. */
export const BARK_EVERY = 0.9;

/** Bats or pigeons flying a closed loop. Solid: they bump the saucer. */
export interface FlockHazard {
  type: 'flock';
  kind: 'bat' | 'pigeon' | 'gull';
  path: Vec2[];
  speed: number;
  r: number;
  phase: number;
}

/** A solid line hazard's segment in world px (`HazardField.solidLine`). */
export interface SolidLine { ax: number; ay: number; bx: number; by: number; half: number }

/** Power line or tram wire: a solid segment. */
export interface WireHazard {
  type: 'wire';
  /** bunting (L5): pier flags on a line, solid like a power line. */
  kind: 'power' | 'tram' | 'bunting';
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

/** Police helicopter on an elliptical loop; its searchlight spot circles around it. */
export interface HeliHazard {
  type: 'heli';
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** Seconds per lap. Negative = anticlockwise. */
  period: number;
  phase: number;
  spotR: number;
  spotDist: number;
  /** Searchlight sweep, rad/s. */
  spotRate: number;
}

/** Rooftop security camera: a sweeping cone. */
export interface CameraHazard {
  type: 'camera';
  x: number;
  y: number;
  range: number;
  half: number;
  base: number;
  amp: number;
  rate: number;
  phase: number;
  /** 'roof' (default): on a building's roof edge. 'pole': a street CCTV pole in a plaza. 'radar': the L7 ship's mast. */
  mount?: 'roof' | 'pole' | 'radar';
  /** L7 cruise code: turn steadily at this many rad/s from `base` instead of sweeping (a radar). */
  spin?: number;
  /** v4 L9 1955: era fixture at the cone origin. */
  skin?: 'marshal55_torch' | 'dance_spot55' | 'worklamp55' | 'grail_sentry_top' | 'reciter2199_top' | 'invasion_projector_top' | 'invasion_sick_tripod_top';
  /** v4 1953: fixed camera gated by an amber warning and timed exposure. */
  burst?: CameraBurst;
}

/** Neon sign / billboard: inside the glow, steering is scrambled while it is lit. */
export interface NeonHazard {
  type: 'neon';
  x: number;
  y: number;
  r: number;
  text: string;
  billboard: boolean;
  /** One engine (F1): flicker clock offset in seconds, so two signs stutter out of step. Default `x × 0.001`. */
  flicker?: number;
  /** One engine (F2): a small shop sign, each letter lit by itself, instead of the roadside board. Default false. */
  letters?: boolean;
}

/**
 * Construction crane: the boom rotates about the tower and is solid, from the counterweight tail
 * behind the pivot (CRANE_TAIL x len) to the tip.
 */
export interface CraneHazard {
  type: 'crane';
  x: number;
  y: number;
  len: number;
  /** rad/s */
  rate: number;
  a0: number;
  /** Boom thickness (drawn and hit). */
  width: number;
}

/** Insomniac office window: lights a pool in front of it on a cycle, flickering first. */
export interface WindowHazard {
  type: 'window';
  /** Window position (on the roof edge) and light pool centre. */
  wx: number;
  wy: number;
  x: number;
  y: number;
  r: number;
  period: number;
  /** Seconds lit per period. */
  on: number;
  phase: number;
}

/** Jokes, no gameplay: a lawn sprinkler, or Gary's own tripwire across his drive. */
export interface GagHazard {
  type: 'gag';
  /** Jokes only: Zib comments when you fly close. A crop circle is drawn by its field (a ground prop). */
  kind: 'sprinkler' | 'tripwire' | 'cropcircle';
  x: number;
  y: number;
  bx: number;
  by: number;
}

export type HazardDef =
  | GrailHazard
  | CarHazard
  | TrafficHazard
  | PorchHazard
  | WatcherHazard
  | DogHazard
  | FlockHazard
  | WireHazard
  | HeliHazard
  | CameraHazard
  | NeonHazard
  | CraneHazard
  | WindowHazard
  | GagHazard
  // L5 pier code
  | LighthouseHazard
  // L6 clinic code
  | AmbulanceHazard
  // v4 L8
  | HumSlab
  // L7 cruise code
  | PhotographerHazard
  | StewardHazard;

export type HazardType = HazardDef['type'];

export const PORCH = {
  /** Seconds in range before the light clicks on. */
  arm: 0.4,
  /** Seconds it stays lit. */
  lit: 3,
};

/** Watcher tell: the binoculars glint this long before snapping to the next angle. */
export const WATCHER_TELL = 0.45;
/** Office windows flicker this long before they light up. */
export const WINDOW_TELL = 0.6;
/** Flocks and crane bumps stun for this long. */
export const BUMP_STUN = 0.35;

/** A polyline with cumulative lengths, for O(segments) lookups without allocation. */
export class Route {
  readonly cum: Float64Array;
  readonly total: number;
  readonly n: number;

  constructor(
    readonly pts: readonly Vec2[],
    readonly loop: boolean,
  ) {
    const segs = loop ? pts.length : pts.length - 1;
    this.n = segs;
    this.cum = new Float64Array(segs + 1);
    for (let i = 0; i < segs; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      this.cum[i + 1] = this.cum[i]! + Math.hypot(b.x - a.x, b.y - a.y);
    }
    this.total = this.cum[segs]!;
  }

  private seg(s: number): number {
    let i = 0;
    while (i < this.n - 1 && s > this.cum[i + 1]!) i++;
    return i;
  }

  segHeading(i: number): number {
    const a = this.pts[i]!;
    const b = this.pts[(i + 1) % this.pts.length]!;
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  /** Position at arc length s (clamped / wrapped) into out; returns the segment heading, blended over `blend` px at corners. */
  at(s: number, out: { x: number; y: number }, blend = 0): number {
    if (this.total <= 0) {
      out.x = this.pts[0]?.x ?? 0;
      out.y = this.pts[0]?.y ?? 0;
      return -Math.PI / 2;
    }
    if (this.loop) s = ((s % this.total) + this.total) % this.total;
    else s = s < 0 ? 0 : s > this.total ? this.total : s;
    const i = this.seg(s);
    const l = this.cum[i + 1]! - this.cum[i]!;
    const k = l > 0 ? (s - this.cum[i]!) / l : 0;
    const a = this.pts[i]!;
    const b = this.pts[(i + 1) % this.pts.length]!;
    out.x = a.x + (b.x - a.x) * k;
    out.y = a.y + (b.y - a.y) * k;
    let h = this.segHeading(i);
    if (blend > 0) {
      const toEnd = this.cum[i + 1]! - s;
      const fromStart = s - this.cum[i]!;
      if (toEnd < blend && (this.loop || i < this.n - 1)) {
        const hn = this.segHeading((i + 1) % this.n);
        h = wrapAngle(h + wrapAngle(hn - h) * (0.5 - toEnd / (2 * blend)));
      } else if (fromStart < blend && (this.loop || i > 0)) {
        const hp = this.segHeading((i - 1 + this.n) % this.n);
        h = wrapAngle(hp + wrapAngle(h - hp) * (0.5 + fromStart / (2 * blend)));
      }
    }
    return h;
  }
}

/** Reasons the saucer can be detected (for Zib's lines and the spotted caption). */
export const SPOT_CAUSES = [
  'police', 'patrol', 'traffic', 'porch', 'watcher', 'dog', 'heli', 'camera', 'window',
  // L5 pier code
  'lighthouse',
  // L6 clinic code
  'ambulance',
  // L7 cruise code
  'photographer', 'steward',
  // v4 L8
  'hum',
  // v4 L9 1955
  'poetry', 'dozer',
  'eraLight', 'eraWatcher', 'eraPolice',
  'grailSentry', 'cow', 'clop', 'rabbit',
  // v4 1953
  'projector1953', 'sneeze1953',
  // v4 openings: 1953 evacuees (traffic and torch crowds)
  'evacuees1953',
  // v4 openings: the 1953 sky-watch volunteer on the church tower
  'spotter1953',
  // v4 openings: L9's Saturday-night cruisers on the cross street
  'cruisers1955',
  // engine merge (F1): a neighbour's car (the farm pickup, the laundry van)
  'driver',
] as const;
export type SpotCause = (typeof SPOT_CAUSES)[number];

/** Things that bump the saucer. */
export type BumpCause = 'wire' | 'tram' | 'bat' | 'pigeon' | 'crane' | 'cow'
  // L5 pier code
  | 'gull';

const CAR_LEN = 150;
/**
 * Traffic cars are drawn (and light from) this scale of the 80x150 sprite, so two opposing lanes
 * TRAFFIC_LANE px either side of a 120 px road's centre pass with a gap and stay on the asphalt.
 */
export const TRAFFIC_SCALE = 0.68;
/** Lane centres sit this far either side of a two-way road's centre line. */
export const TRAFFIC_LANE = 32;
/** The crane boom sprite pivots 60 px into its 520 px length, drawn so the tip is at `len`: the
 *  counterweight tail behind the pivot is this fraction of `len`. */
export const CRANE_TAIL = 60 / 460;
const CORNER_BLEND = 60;

/**
 * One engine (docs/ENGINE-MERGE.md F1): a car that turns at a capped rate (`CarHazard.turnRate`), as a pure function
 * of the time along its route. A there-and-back car waits `dwell` at the start of its route (already facing down
 * it), drives out, waits `dwell` at the far end, drives back, and so on; a loop just drives. It follows a target
 * heading (the segment it is on, reversed on the way back) that changes at each corner and each end, and turns
 * towards it at `rate`. A turn may still be going when the next one starts, so `heading` replays the changes of the
 * current lap from the heading the lap started with. No allocation after the constructor.
 */
export class TurnTrack {
  /** Seconds per lap: both dwells and both runs, or once round a loop. */
  readonly period: number;
  private readonly run: number;
  /** Lap time of each change of target heading, ascending, and the heading asked for from then on. */
  private readonly when: Float64Array;
  private readonly want: Float64Array;
  /** Heading at the start of the first lap (facing down the route) and of every later one (as the last lap left it). */
  private readonly cold: number;
  private readonly warm: number;

  constructor(private readonly route: Route, private readonly speed: number, private readonly dwell: number, private readonly rate: number) {
    const n = route.n;
    const run = this.run = route.total / speed;
    const when: number[] = [];
    const want: number[] = [];
    if (route.loop) {
      this.period = run;
      for (let i = 1; i < n; i++) {
        when.push(route.cum[i]! / speed);
        want.push(route.segHeading(i));
      }
    } else {
      this.period = 2 * (run + dwell);
      for (let i = 1; i < n; i++) {
        when.push(dwell + route.cum[i]! / speed);
        want.push(route.segHeading(i));
      }
      // the far end: it turns round while it waits, and goes on turning as it drives back if `dwell` was short
      when.push(dwell + run);
      want.push(wrapAngle(route.segHeading(n - 1) + Math.PI));
      for (let i = n - 1; i >= 1; i--) {
        when.push(2 * dwell + run + (route.total - route.cum[i]!) / speed);
        want.push(wrapAngle(route.segHeading(i - 1) + Math.PI));
      }
    }
    this.when = Float64Array.from(when);
    this.want = Float64Array.from(want);
    this.cold = n > 0 ? route.segHeading(0) : -Math.PI / 2;
    // a lap ends as the last one did once any stretch was long enough to finish a turn: a few laps settle every route
    let warm = this.cold;
    for (let lap = 0; lap < 4; lap++) warm = this.replay(warm, this.period);
    this.warm = warm;
  }

  /** Where the car is at route time `time` (s), into `out`. */
  place(time: number, out: { x: number; y: number }): void {
    const { route, run, dwell, speed } = this;
    if (route.loop) {
      route.at(speed * time, out);
      return;
    }
    const tau = ((time % this.period) + this.period) % this.period;
    route.at(tau < dwell ? 0 : tau < dwell + run ? (tau - dwell) * speed : tau < 2 * dwell + run ? route.total : route.total - (tau - 2 * dwell - run) * speed, out);
  }

  /** Which way the car faces at route time `time` (s). */
  heading(time: number): number {
    const lap = Math.floor(time / this.period);
    return this.replay(lap <= 0 ? this.cold : this.warm, time - lap * this.period);
  }

  private replay(from: number, tau: number): number {
    let h = from;
    // each lap starts by turning onto the first segment: the car has just come back to the start, or round the loop
    let target = this.cold;
    let last = 0;
    for (let i = 0; i < this.when.length && this.when[i]! <= tau; i++) {
      h = this.toward(h, target, this.when[i]! - last);
      target = this.want[i]!;
      last = this.when[i]!;
    }
    return this.toward(h, target, tau - last);
  }

  private toward(h: number, target: number, sec: number): number {
    const diff = wrapAngle(target - h);
    const step = this.rate * sec;
    return Math.abs(diff) <= step ? target : wrapAngle(h + Math.sign(diff) * step);
  }
}

export interface CarRT {
  x: number;
  y: number;
  heading: number;
  ox: number;
  oy: number;
  cone: number;
  /** Visible on its lane (traffic only). */
  live: boolean;
  key: CarKey;
}

function newCar(key: CarKey): CarRT {
  return { x: 0, y: 0, heading: 0, ox: 0, oy: 0, cone: 0, live: true, key };
}

/**
 * Runtime for one map's hazards. `sample(t)` positions everything for hazard time t; queries
 * then read those positions. Trigger state (porch lights, ambulances, photographers, the rabbit)
 * lives outside, in the flight state, so it can be copied for look-ahead.
 */
export class HazardField {
  readonly rabbitIndex: number;
  readonly defs: readonly HazardDef[];
  /** Per-hazard sampled pose: x, y, angle (meaning depends on type). */
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly a: Float64Array;
  /** Second point (helicopter spot, crane tip, watcher next angle in `b`). */
  readonly x2: Float64Array;
  readonly y2: Float64Array;
  readonly b: Float64Array;
  /** Per-hazard flag: detector currently live (lit window, neon on, traffic visible...). */
  readonly on: Uint8Array;
  /** Per-hazard: tell phase active (watcher about to snap, window about to light). */
  readonly tell: Uint8Array;
  /** Cars for 'car' (one) and 'traffic' (several) hazards, indexed by hazard. */
  readonly cars: CarRT[][];
  readonly routes: (Route | null)[];
  /** One engine (F1): hazard i's turn track when it is a car with a `turnRate`, else null. */
  private readonly turns: (TurnTrack | null)[] = [];
  /** Number of porch lights; porch hazard i -> porch slot porchSlot[i]. */
  readonly porchCount: number;
  readonly porchSlot: Int16Array;
  // L6 clinic code: ambulance hazard i -> slot ambSlot[i] in `ambT` (hazard time of its last
  // trigger, -Infinity = never). stepFlight points `ambT` at the flight state's array.
  readonly ambCount: number;
  readonly ambSlot: Int16Array;
  ambT: Float64Array;
  private readonly amb: AmbulancePose = { x: 0, y: 0, heading: 0, ox: 0, oy: 0, phase: 0 };
  // L7 cruise code: photographer hazard i -> slot photoSlot[i] in `photo` (trigger time, frame x, y,
  // PHOTO.stride per slot). stepFlight points `photo` at the flight state's array.
  readonly photoCount: number;
  readonly photoSlot: Int16Array;
  photo: Float64Array;
  private readonly steward: StewardPose = { x: 0, y: 0, heading: 0, torch: 0 };
  t = 0;
  private readonly tmp = { x: 0, y: 0 };
  private readonly hit: SegHit = { nx: 0, ny: 0, depth: 0 };

  constructor(defs: readonly HazardDef[]) {
    this.defs = defs;
    this.rabbitIndex = defs.findIndex(d => d.type === 'rabbit');
    const n = defs.length;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    this.a = new Float64Array(n);
    this.x2 = new Float64Array(n);
    this.y2 = new Float64Array(n);
    this.b = new Float64Array(n);
    this.on = new Uint8Array(n);
    this.tell = new Uint8Array(n);
    this.cars = [];
    this.routes = [];
    this.porchSlot = new Int16Array(n).fill(-1);
    this.ambSlot = new Int16Array(n).fill(-1);
    this.photoSlot = new Int16Array(n).fill(-1);
    let photo = 0;
    let porch = 0;
    let amb = 0;
    for (let i = 0; i < n; i++) {
      const d = defs[i]!;
      let cars: CarRT[] = [];
      let route: Route | null = null;
      let turn: TurnTrack | null = null;
      if (d.type === 'car') {
        cars = [newCar(d.key)];
        route = new Route(d.path, d.loop);
        if (d.turnRate !== undefined) turn = new TurnTrack(route, d.speed, d.dwell, d.turnRate);
      } else if (d.type === 'traffic') {
        const len = Math.abs(d.to - d.from) + CAR_LEN * 2;
        const count = Math.max(1, Math.ceil(len / d.gap));
        for (let k = 0; k < count; k++) cars.push(newCar(d.keys[k % d.keys.length]!));
      } else if (d.type === 'flock') {
        route = new Route(d.path, true);
      } else if (d.type === 'porch') {
        this.porchSlot[i] = porch++;
      } else if (d.type === 'ambulance') {
        route = new Route(d.path, false);
        this.ambSlot[i] = amb++;
      } else if (d.type === 'photographer') {
        this.photoSlot[i] = photo++; // L7 cruise code
      } else if (d.type === 'steward' || d.type === 'squire') {
        route = new Route(d.path, false); // L7 cruise code
      }
      this.cars.push(cars);
      this.routes.push(route);
      this.turns.push(turn);
    }
    this.porchCount = porch;
    this.ambCount = amb;
    this.ambT = new Float64Array(amb).fill(-Infinity);
    this.photoCount = photo;
    this.photo = newPhotoState(photo);
    this.sample(0);
  }

  /** Position every hazard for time t. Allocation-free. */
  sample(t: number): void {
    this.t = t;
    const defs = this.defs;
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i]!;
      this.on[i] = 1;
      this.tell[i] = 0;
      switch (d.type) {
        case 'car': {
          const car = this.cars[i]![0]!;
          const r = this.routes[i]!;
          const turn = this.turns[i];
          let h: number;
          if (turn) {
            // one engine (F1): a car with a turn rate keeps its own time along the route
            const time = d.phase / d.speed + t;
            turn.place(time, this.tmp);
            h = turn.heading(time + (d.turnLead ?? 0));
          } else if (d.loop) {
            h = r.at(d.phase + d.speed * t, this.tmp, CORNER_BLEND);
          } else {
            // ping-pong with a dwell (turning round) at each end
            const run = r.total / d.speed;
            const period = 2 * (run + d.dwell);
            let tau = (((d.phase / d.speed + t) % period) + period) % period;
            if (tau < run) h = r.at(tau * d.speed, this.tmp, CORNER_BLEND);
            else if ((tau -= run) < d.dwell) {
              const h0 = r.at(r.total, this.tmp);
              h = wrapAngle(h0 + Math.PI * (tau / d.dwell));
            } else if ((tau -= d.dwell) < run) {
              h = wrapAngle(r.at(r.total - tau * d.speed, this.tmp, CORNER_BLEND) + Math.PI);
            } else {
              tau -= run;
              const h0 = wrapAngle(r.at(0, this.tmp) + Math.PI);
              h = wrapAngle(h0 + Math.PI * (tau / d.dwell));
            }
          }
          car.x = this.tmp.x;
          car.y = this.tmp.y;
          car.heading = h;
          const len = d.noseLen ?? CAR_LEN;
          car.ox = car.x + Math.cos(h) * len * 0.45;
          car.oy = car.y + Math.sin(h) * len * 0.45;
          car.cone = h + d.sweepAmp * Math.sin(t * d.sweepRate + d.phase * 0.01);
          this.x[i] = car.x;
          this.y[i] = car.y;
          this.a[i] = t * 9; // light-bar spin (decor)
          break;
        }
        case 'traffic': {
          const cars = this.cars[i]!;
          const span = cars.length * d.gap;
          const lo = Math.min(d.from, d.to);
          const hi = Math.max(d.from, d.to);
          const h = d.dir === 'h' ? (d.sign > 0 ? 0 : Math.PI) : d.sign > 0 ? Math.PI / 2 : -Math.PI / 2;
          for (let k = 0; k < cars.length; k++) {
            const car = cars[k]!;
            const s = ((((d.offset + k * d.gap + d.speed * t) % span) + span) % span) - CAR_LEN;
            const along = d.sign > 0 ? lo + s : hi - s;
            car.live = along > lo - CAR_LEN && along < hi + CAR_LEN;
            if (d.dir === 'h') {
              car.x = along;
              car.y = d.at;
            } else {
              car.x = d.at;
              car.y = along;
            }
            car.heading = h;
            car.cone = h;
            car.ox = car.x + Math.cos(h) * CAR_LEN * TRAFFIC_SCALE * 0.45;
            car.oy = car.y + Math.sin(h) * CAR_LEN * TRAFFIC_SCALE * 0.45;
          }
          break;
        }
        case 'hum': {
          const phase = humPhase(d, t);
          this.x[i] = d.x;
          this.y[i] = d.y;
          this.on[i] = phase < d.sounding ? 1 : 0;
          this.tell[i] = phase >= d.period - HUM_WARNING ? 1 : 0;
          break;
        }
        case 'watcher': {
          const n = d.angles.length;
          const k = Math.floor(t / d.hold);
          const base = d.angles[((k % n) + n) % n]!;
          const next = d.angles[(((k + 1) % n) + n) % n]!;
          this.x[i] = d.x;
          this.y[i] = d.y;
          this.a[i] = base + d.sweepAmp * Math.sin(t * d.sweepRate);
          this.b[i] = next + d.sweepAmp * Math.sin(t * d.sweepRate);
          this.tell[i] = t - k * d.hold > d.hold - WATCHER_TELL ? 1 : 0;
          break;
        }
        case 'dog':
          this.x[i] = d.x;
          this.y[i] = d.y;
          this.a[i] = barkRadius(t + d.phase, d.rMin, d.rMax, d.period);
          break;
        case 'flock': {
          const r = this.routes[i]!;
          this.a[i] = r.at(d.phase + d.speed * t, this.tmp);
          this.x[i] = this.tmp.x;
          this.y[i] = this.tmp.y;
          break;
        }
        case 'heli': {
          const th = (Math.PI * 2 * t) / d.period + d.phase;
          const hx = d.cx + d.rx * Math.cos(th);
          const hy = d.cy + d.ry * Math.sin(th);
          this.x[i] = hx;
          this.y[i] = hy;
          // heading = direction of travel
          const sg = d.period > 0 ? 1 : -1;
          this.a[i] = Math.atan2(d.ry * Math.cos(th) * sg, -d.rx * Math.sin(th) * sg);
          const sa = d.spotRate * t + d.phase;
          this.x2[i] = hx + Math.cos(sa) * d.spotDist;
          this.y2[i] = hy + Math.sin(sa) * d.spotDist;
          break;
        }
        case 'camera':
          this.x[i] = d.x;
          this.y[i] = d.y;
          this.a[i] = cameraHeading(d, t);
          if (d.burst) {
            const phase = burstPhase(d.burst, t);
            this.on[i] = phase === 'live' ? 1 : 0;
            this.tell[i] = phase === 'warn' ? 1 : 0;
          }
          break;
        // L5 pier code: a = the beam's centre angle
        case 'lighthouse':
          this.x[i] = d.x;
          this.y[i] = d.y;
          this.a[i] = beamAngle(d, t);
          break;
        // L7 cruise code: a = which way the photographer faces (at the frame while shooting);
        // b = seconds since the last half-press. Stewards: x, y, a = torch, x2, y2 = torch origin.
        case 'photographer': {
          const k = this.photoSlot[i]! * PHOTO.stride;
          const tau = t - this.photo[k]!;
          this.x[i] = d.x;
          this.y[i] = d.y;
          this.b[i] = tau;
          this.a[i] = tau >= 0 && tau < PHOTO.iris + PHOTO.expose ? Math.atan2(this.photo[k + 2]! - d.y, this.photo[k + 1]! - d.x) : d.facing + 0.5 * Math.sin(t * 0.7 + d.x);
          break;
        }
        case 'cow': {
          const age = cycleTime(t - d.offset, COW.cycle);
          this.x[i] = d.x;
          this.y[i] = d.y;
          this.b[i] = age;
          this.a[i] = COW.radius;
          this.tell[i] = Number(age < COW.warning);
          this.on[i] = Number(age >= COW.warning && age < COW.warning + COW.impact);
          break;
        }
        case 'squire': {
          stewardPose(d, this.routes[i]!, t, this.steward, this.tmp);
          this.x[i] = this.steward.x;
          this.y[i] = this.steward.y;
          this.b[i] = this.steward.heading;
          const age = cycleTime(t, CLOP.period);
          this.tell[i] = Number(age >= CLOP.period - CLOP.warning);
          this.on[i] = Number(age < CLOP.pulse);
          this.a[i] = Math.min(1, age / CLOP.pulse) * CLOP.radius;
          break;
        }
        case 'rabbit':
          this.x[i] = d.x;
          this.y[i] = d.y;
          this.a[i] = RABBIT.radius;
          this.on[i] = 0;
          break;
        case 'steward': {
          stewardPose(d, this.routes[i]!, t, this.steward, this.tmp);
          this.x[i] = this.steward.x;
          this.y[i] = this.steward.y;
          this.a[i] = this.steward.torch;
          this.b[i] = this.steward.heading;
          this.x2[i] = this.steward.x + Math.cos(this.steward.torch) * STEWARD_REACH;
          this.y2[i] = this.steward.y + Math.sin(this.steward.torch) * STEWARD_REACH;
          break;
        }
        case 'neon':
          this.x[i] = d.x;
          this.y[i] = d.y;
          this.on[i] = neonOn(t + (d.flicker ?? d.x * 0.001)) ? 1 : 0;
          this.a[i] = neonScramble(t);
          break;
        case 'crane': {
          const ang = d.a0 + d.rate * t;
          this.x[i] = d.x;
          this.y[i] = d.y;
          this.a[i] = ang;
          this.x2[i] = d.x + Math.cos(ang) * d.len;
          this.y2[i] = d.y + Math.sin(ang) * d.len;
          break;
        }
        case 'window': {
          const tau = (((t + d.phase) % d.period) + d.period) % d.period;
          const litFrom = d.period - d.on;
          this.on[i] = tau >= litFrom ? 1 : 0;
          this.tell[i] = tau >= litFrom - WINDOW_TELL && tau < litFrom ? 1 : 0;
          this.x[i] = d.x;
          this.y[i] = d.y;
          break;
        }
        case 'ambulance': {
          // x, y = body, a = heading, x2, y2 = headlight origin, b = seconds since its trigger
          const tau = t - this.ambT[this.ambSlot[i]!]!;
          const ph = ambulancePose(d, this.routes[i]!, tau, this.amb);
          this.x[i] = this.amb.x;
          this.y[i] = this.amb.y;
          this.a[i] = this.amb.heading;
          this.x2[i] = this.amb.ox;
          this.y2[i] = this.amb.oy;
          this.b[i] = tau;
          this.on[i] = ph === AmbPhase.Driving ? 1 : 0;
          this.tell[i] = ph === AmbPhase.Tell ? 1 : 0;
          break;
        }
        case 'porch':
        case 'wire':
        case 'gag':
          this.x[i] = d.type === 'wire' ? d.ax : d.x;
          this.y[i] = d.type === 'wire' ? d.ay : d.y;
          break;
      }
    }
  }

  /**
   * Index of the first hazard whose detector covers (x,y) right now, or -1.
   * `porchLit[slot] > 0` = that porch light is on.
   */
  detect(x: number, y: number, porchLit: Float64Array): number {
    const defs = this.defs;
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i]!;
      switch (d.type) {
        case 'car': {
          const c = this.cars[i]![0]!;
          if (d.barR > 0 && pointInCircle(x, y, c.x, c.y, d.barR)) return i;
          if (pointInCone(x, y, c.ox, c.oy, c.cone, d.coneHalf, d.coneRange)) return i;
          break;
        }
        case 'traffic': {
          // quick reject: far from the lane
          const across = d.dir === 'h' ? Math.abs(y - d.at) : Math.abs(x - d.at);
          if (across > d.coneRange) break;
          const cars = this.cars[i]!;
          for (let k = 0; k < cars.length; k++) {
            const c = cars[k]!;
            if (c.live && pointInCone(x, y, c.ox, c.oy, c.cone, d.coneHalf, d.coneRange)) return i;
          }
          break;
        }
        case 'porch':
          if (porchLit[this.porchSlot[i]!]! > 0 && pointInCircle(x, y, d.x, d.y, d.r)) return i;
          break;
        case 'hum':
          if (this.on[i] && inHumBelt(d, x, y)) return i;
          break;
        case 'watcher':
          if (pointInCone(x, y, d.x, d.y, this.a[i]!, d.half, d.range)) return i;
          break;
        case 'rabbit':
          if (this.on[i] && inRabbitRun(d.x, d.y, x, y)) return i;
          break;
        case 'cow':
        case 'squire':
          if (this.on[i] && pointInCircle(x, y, this.x[i]!, this.y[i]!, this.a[i]!)) return i;
          break;
        case 'dog':
          if (pointInCircle(x, y, d.x, d.y, this.a[i]!)) return i;
          break;
        case 'heli':
          if (pointInCircle(x, y, this.x2[i]!, this.y2[i]!, d.spotR)) return i;
          break;
        case 'camera':
          if (this.on[i] && pointInCone(x, y, d.x, d.y, this.a[i]!, d.half, d.range)) return i;
          break;
        case 'window':
          if (this.on[i] && pointInCircle(x, y, d.x, d.y, d.r)) return i;
          break;
        case 'ambulance':
          if (this.on[i] && (pointInCircle(x, y, this.x[i]!, this.y[i]!, d.beaconR) || pointInCone(x, y, this.x2[i]!, this.y2[i]!, this.a[i]!, d.coneHalf, d.coneRange))) return i;
          break;
        // L5 pier code
        case 'lighthouse':
          if (lighthouseCovers(d, this.a[i]!, x, y)) return i;
          break;
        // L7 cruise code
        case 'photographer':
          if (inFrame(d, this.photo, this.photoSlot[i]! * PHOTO.stride, this.t, x, y)) return i;
          break;
        case 'steward':
          if (stewardSees(d, x, y, this.x[i]!, this.y[i]!, this.a[i]!)) return i;
          break;
        default:
          break;
      }
    }
    return -1;
  }

  stepRabbit(start: number, x: number, y: number, speed: number): number {
    const i = this.rabbitIndex;
    if (i < 0) return start;
    const next = rabbitStart(start, this.t, speed <= RABBIT.speed && pointInCircle(x, y, this.x[i]!, this.y[i]!, RABBIT.radius));
    const age = this.t - next;
    this.tell[i] = Number(age < RABBIT.arm);
    this.on[i] = Number(age >= RABBIT.arm && age < RABBIT.arm + RABBIT.lunge);
    this.b[i] = age;
    return next;
  }

  /** L6: scramble ambulances whose bay the saucer at (x, y) is near, at hazard time t. Returns the first index scrambled, or -1. */
  stepAmbulances(x: number, y: number, t: number): number {
    return this.ambCount > 0 ? triggerAmbulances(this.defs, this.routes, this.ambSlot, this.ambT, x, y, t) : -1;
  }

  /** L7: half-press every idle photographer with a slow saucer at (x, y) in range, at hazard time t. Returns the first, or -1. */
  stepPhotographers(x: number, y: number, speed: number, t: number): number {
    return this.photoCount > 0 ? triggerPhotographers(this.defs, this.photoSlot, this.photo, x, y, speed, t) : -1;
  }

  /** Total steering scramble from lit neon zones at (x,y), radians. */
  scramble(x: number, y: number): number {
    let rot = 0;
    for (let i = 0; i < this.defs.length; i++) {
      const d = this.defs[i]!;
      if (d.type === 'neon' && this.on[i] && pointInCircle(x, y, d.x, d.y, d.r)) rot += this.a[i]!;
    }
    return rot;
  }

  /** Advance porch lights for a saucer at (x,y). */
  stepPorches(x: number, y: number, dt: number, arm: Float64Array, lit: Float64Array): number {
    let clicked = -1;
    for (let i = 0; i < this.defs.length; i++) {
      const d = this.defs[i]!;
      if (d.type !== 'porch') continue;
      const s = this.porchSlot[i]!;
      if (lit[s]! > 0) lit[s] = Math.max(0, lit[s]! - dt);
      if (pointInCircle(x, y, d.x, d.y, d.trigger)) {
        arm[s] = arm[s]! + dt;
        if (arm[s]! >= PORCH.arm) {
          if (lit[s]! <= 0) clicked = i;
          lit[s] = PORCH.lit;
        }
      } else arm[s] = 0;
    }
    return clicked;
  }

  /**
   * Hazard i's solid line now, in world px, when it is one: a power or tram wire, bunting or a survey
   * cable, or a crane boom (tail to tip). `half` is half its solid width. The route pills keep off these
   * (src/flight/views/clear-of.ts lineObstacles; v0.2 council round 2, Opus F2).
   */
  solidLine(i: number, out: SolidLine): boolean {
    const d = this.defs[i]!;
    if (d.type === 'wire') {
      out.ax = d.ax; out.ay = d.ay; out.bx = d.bx; out.by = d.by; out.half = 0;
      return true;
    }
    if (d.type === 'crane') {
      const tail = d.len * CRANE_TAIL;
      const a = this.a[i]!;
      out.ax = d.x - Math.cos(a) * tail; out.ay = d.y - Math.sin(a) * tail;
      out.bx = this.x2[i]!; out.by = this.y2[i]!; out.half = d.width / 2;
      return true;
    }
    return false;
  }

  /**
   * Push the saucer out of solid hazards (wires, crane boom, flocks). Returns the index of the
   * first hazard touched, or -1. Writes the push normal into `out`.
   */
  collide(s: Saucer, out: SegHit): number {
    const R = SAUCER.radius;
    const hit = this.hit;
    let first = -1;
    for (let i = 0; i < this.defs.length; i++) {
      const d = this.defs[i]!;
      let touched = false;
      if (d.type === 'wire') {
        touched = circleSegment(s.x, s.y, R * POWER_LINE.hitFrac, d.ax, d.ay, d.bx, d.by, hit);
      } else if (d.type === 'crane') {
        const tail = d.len * CRANE_TAIL;
        const a = this.a[i]!;
        touched = circleSegment(s.x, s.y, R * POWER_LINE.hitFrac + d.width / 2, d.x - Math.cos(a) * tail, d.y - Math.sin(a) * tail, this.x2[i]!, this.y2[i]!, hit);
      } else if (d.type === 'flock' || (d.type === 'cow' && this.on[i])) {
        const dx = s.x - this.x[i]!;
        const dy = s.y - this.y[i]!;
        const rr = (d.type === 'cow' ? COW.body : d.r) + R * 0.7;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr) {
          const dd = Math.sqrt(d2) || 1;
          hit.nx = d2 === 0 ? 1 : dx / dd;
          hit.ny = dy / dd;
          hit.depth = rr - dd;
          touched = true;
        }
      }
      if (!touched) continue;
      s.x += hit.nx * hit.depth;
      s.y += hit.ny * hit.depth;
      const vn = s.vx * hit.nx + s.vy * hit.ny;
      if (vn < 0) {
        s.vx -= 1.7 * vn * hit.nx;
        s.vy -= 1.7 * vn * hit.ny;
      }
      if (d.type !== 'wire') {
        // moving things shove you
        s.vx += hit.nx * 160;
        s.vy += hit.ny * 160;
      }
      if (first < 0) {
        first = i;
        out.nx = hit.nx;
        out.ny = hit.ny;
        out.depth = hit.depth;
      }
    }
    return first;
  }

  /**
   * True when hazard i is a dog whose bark ring holds (x, y). It has the saucer too, even when another detector
   * saw it first (`detect` names only one), so it barks and its ring goes red (docs/REGRESSIONS.md F20).
   */
  barks(i: number, x: number, y: number): boolean {
    const d = this.defs[i]!;
    return d.type === 'dog' && pointInCircle(x, y, d.x, d.y, this.a[i]!);
  }

  /** The first dog whose bark ring holds (x, y), or -1. */
  barkingDog(x: number, y: number): number {
    for (let i = 0; i < this.defs.length; i++) if (this.barks(i, x, y)) return i;
    return -1;
  }

  /** What kind of thing hazard i is, for detection captions. */
  spotCause(i: number): SpotCause {
    const d = this.defs[i]!;
    switch (d.type) {
      case 'car':
        return d.key === 'flight/police55_top' ? 'eraPolice' : d.role;
      case 'traffic':
        if (d.cruise) return 'cruisers1955'; // v4 openings
        return d.keys[0]?.endsWith('55_top') ? 'evacuees1953' : 'traffic'; // v4 openings
      case 'porch':
        return 'porch';
      case 'hum': return 'hum';
      case 'watcher':
        return d.skin === 'spotter53' ? 'spotter1953' : d.skin ? 'eraWatcher' : 'watcher'; // v4 openings
      case 'dog':
        return 'dog';
      case 'heli':
        return 'heli';
      case 'camera':
        if (d.skin === 'invasion_projector_top') return 'projector1953';
        if (d.skin === 'invasion_sick_tripod_top') return 'sneeze1953';
        return d.skin === 'grail_sentry_top' ? 'grailSentry' : d.skin === 'reciter2199_top' ? 'poetry' : d.skin ? 'eraLight' : 'camera';
      case 'squire': return 'clop';
      case 'cow':
      case 'rabbit': return d.type;
      case 'ambulance':
        return 'ambulance';
      // L5 pier code
      case 'lighthouse':
        return 'lighthouse';
      // L7 cruise code
      case 'photographer':
        return 'photographer';
      case 'steward':
        return d.skin === 'invasion' ? 'evacuees1953' : d.skin ? 'dozer' : 'steward'; // v4 openings
      default:
        return 'window';
    }
  }

  bumpCause(i: number): BumpCause {
    const d = this.defs[i]!;
    if (d.type === 'wire') return d.kind === 'tram' ? 'tram' : 'wire';
    if (d.type === 'cow') return 'cow';
    if (d.type === 'flock') return d.kind;
    return 'crane';
  }

  /** Rough bounding radius of hazard i around its sampled position, for culling. */
  reach(i: number): number {
    const d = this.defs[i]!;
    switch (d.type) {
      case 'hum': return d.outer;
      case 'car':
        return Math.max(d.coneRange + (d.noseLen ?? CAR_LEN), d.barR);
      case 'watcher':
      case 'camera':
        return d.range;
      case 'dog':
        return d.rMax;
      case 'heli':
        return d.spotDist + d.spotR + 120;
      case 'crane':
        return d.len + 60;
      case 'window':
        return d.r + Math.hypot(d.wx - d.x, d.wy - d.y);
      case 'porch':
        return Math.max(d.r, d.trigger);
      case 'neon':
        return d.r;
      case 'flock':
        return d.r + 60;
      case 'ambulance':
        return d.coneRange + 160;
      // L5 pier code
      case 'lighthouse':
        return d.range;
      // L7 cruise code
      case 'photographer':
        return d.range + Math.hypot(d.halfW, d.halfH);
      case 'steward':
        return d.coneRange + 40;
      default:
        return 4000;
    }
  }
}
