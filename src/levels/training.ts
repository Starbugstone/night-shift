// The two training shifts, L1 (Farmer Doyle) and L2 (Larry's laundromat), as deep-map data: one target with two
// entry rings, an elapsed clock with a par, and the hazards as `HazardDef`s (docs/ENGINE-MERGE.md F5).
//
// This is the one source of their map data. Until the switch (F6) they still fly the tutorial engine, which reads
// the `FlightMap` that `flightMapOf` derives from the same data; `trainingLevel` wraps both forms into the level
// `LEVELS` lists. F7 deletes `flightMapOf`, `trainingLevel` and the `FlightMap` type.
import type { AbductRules, Vec2 } from '../contracts';
import type { CarHazard } from '../flight/hazards';
import { en } from '../i18n/en';
import type { DeepLevelDef, DeepMap, FlightMap, TutorialLevelDef, VehicleDef } from './types';

const PI = Math.PI;

/** The training rooms: a waking specimen and hard bumps only cost stars. */
const TRAINING_RULES: AbductRules = { wakeFails: false, hard: false };

/**
 * A neighbour out driving at night: no siren, no light bar. It drives its route there and back, turns round at each
 * end at `TURN_RATE` (the headlights swing with it) and lights the road from the front of its own bonnet.
 */
const TURN_RATE = 2.6;

function driver(key: 'flight/pickup_top' | 'flight/van_top', path: Vec2[], rest: Pick<CarHazard, 'speed' | 'dwell' | 'coneRange' | 'coneHalf' | 'sweepAmp' | 'sweepRate'>, noseLen?: number): CarHazard {
  return { type: 'car', key, role: 'driver', path, loop: false, phase: 0, barR: 0, turnRate: TURN_RATE, ...(noseLen ? { noseLen } : {}), ...rest };
}

const l1 = en.levels.level1;
export const TRAINING_FARM: DeepLevelDef = {
  kind: 'deep',
  mugshot: 'human/doyle_head',
  id: 'level1',
  title: l1.title,
  location: l1.location,
  blurb: l1.blurb,
  human: l1.human,
  // the training shifts (docs/ENGINE-MERGE.md Q1, Q4): Still asleep, ×1 pay, gentle rooms, the one-specimen report
  elapsedParSec: 42,
  secondStar: 'asleep',
  payMult: 1,
  roomRules: TRAINING_RULES,
  reportForm: 'single',
  // its room tips are lessons (A2)
  lessons: ['pointBeam', 'souvenirHint'],
  // the first shift teaches the stick: drag, let go, hold over a ring (first play only)
  flightLessons: ['drag', 'letGo', 'hold'],
  // Q5: the engine's cadence (one line per cause per flight), in the training wording
  zib: { start: 'start', driver: 'cone', dog: 'bark', highSus: 'highSus', nearRing: 'nearRing', locked: 'locked', respawn: 'respawn' },
  lockTick: true,
  memo: { re: l1.re, body: l1.body, joke: l1.joke },
  // a stopwatch and a par, no deadline (the Birch Bakery shape)
  clockMode: 'elapsed',
  hours: [2, 2],
  budgetSec: Infinity,
  parMarginSec: 0,
  map: {
    theme: 'farm',
    fuseSec: 1, // v4 difficulty curve (Neon P1): was 0.72, harsher than L2 and the Birch Lane shifts
    w: 1080,
    h: 1920,
    start: { x: 540, y: 1600 },
    roads: [
      { dir: 'h', at: 1240, from: 0, to: 1080 },
      // farm driveway: T-junction into the county road (overlap is painted plain)
      { dir: 'v', at: 620, from: 700, to: 1240 },
    ],
    groundProps: [
      { key: 'flight/field_rows', kind: 'field', x: 210, y: 1570 },
      { key: 'flight/field_rows', kind: 'field', x: 870, y: 1570 },
      // v4 1953: the coop rests where the missing brace left its footprint.
      { key: 'flight/doyle_coop_print_top', kind: 'footprint53', x: 218, y: 690 },
      { key: 'flight/doyle_coop_block_top', kind: 'coopBlock53', x: 186, y: 675 },
      { key: 'flight/field_rows', kind: 'field', x: 190, y: 190 },
      { key: 'flight/field_rows', kind: 'field', x: 520, y: 170, rot: PI / 2 },
    ],
    props: [
      { key: 'flight/doyle_coop_top', kind: 'coop53', x: 151, y: 637, rot: 0.09 },
      { key: 'flight/barn_top', kind: 'barn', x: 850, y: 500 },
      { key: 'flight/tractor_top', kind: 'tractor', x: 870, y: 790, rot: 0.35 },
      { key: 'flight/haybale_top', kind: 'haybale', x: 720, y: 720 },
      { key: 'flight/haybale_top', kind: 'haybale', x: 760, y: 690 },
      { key: 'flight/haybale_top', kind: 'haybale', x: 990, y: 760 },
      { key: 'flight/haybale_top', kind: 'haybale', x: 1010, y: 690 },
      { key: 'flight/tree_top', kind: 'tree', x: 90, y: 880 },
      { key: 'flight/tree_top', kind: 'tree', x: 200, y: 1000 },
      { key: 'flight/tree_top', kind: 'tree', x: 70, y: 1100 },
      { key: 'flight/tree_top', kind: 'tree', x: 990, y: 960 },
      { key: 'flight/tree_top', kind: 'tree', x: 870, y: 1070 },
      { key: 'flight/tree_top', kind: 'tree', x: 110, y: 470 },
      { key: 'flight/tree_top', kind: 'tree', x: 60, y: 620 },
      { key: 'flight/tree_top', kind: 'tree', x: 990, y: 160 },
      { key: 'flight/tree_top', kind: 'tree', x: 850, y: 140 },
      { key: 'flight/tree_top', kind: 'tree', x: 470, y: 1440 },
      { key: 'flight/tree_top', kind: 'tree', x: 630, y: 1420 },
    ],
    targets: [{
      human: l1.human,
      short: 'Doyle',
      building: { key: 'flight/farmhouse_top', kind: 'farmhouse', x: 420, y: 560 },
      entries: [
        // west bedroom window: farmhouse_top.svg local (2, 140)
        { roomId: 'farm_window', route: 'Window', difficulty: 'easy', recommended: true, x: 292, y: 590, labelSide: 'below' },
        // chimney pot: farmhouse_top.svg local (202, 31)
        { roomId: 'farm_chimney', route: 'Chimney', difficulty: 'fast & risky', x: 492, y: 481, labelSide: 'above' },
      ],
    }],
    hazards: [
      // Doyle's neighbour in the pickup: along the county road, then up the farm driveway and back
      driver('flight/pickup_top', [
        { x: 60, y: 1240 },
        { x: 620, y: 1240 },
        { x: 620, y: 820 },
      ], { speed: 120, dwell: 1.6, coneRange: 300, coneHalf: 0.36, sweepAmp: 0.38, sweepRate: 0.9 }),
      // v4 difficulty curve: a slightly bigger dog keeps the straight run caught on the kinder 1 s fuse
      { type: 'dog', x: 440, y: 880, rMin: 225, rMax: 250, period: 3.2, phase: 0, dozing: true },
    ],
    // light spilling from the lit west bedroom window and the two south windows
    lamps: [
      { x: 286, y: 590 },
      { x: 332, y: 664 },
      { x: 506, y: 664 },
    ],
    // the verge south of the county road, where the first shift waits for the pickup to pass
    lessonZones: [{ lesson: 'farmVerge', x: 0, y: 1240, w: 1080, h: 210, firstPlay: true }],
  },
};

const l2 = en.levels.level2;
export const TRAINING_TOWN: DeepLevelDef = {
  kind: 'deep',
  mugshot: 'human/larry_head',
  id: 'level2',
  title: l2.title,
  location: l2.location,
  blurb: l2.blurb,
  human: l2.human,
  // the training shifts (docs/ENGINE-MERGE.md Q1, Q4): Still asleep, ×1 pay, gentle rooms, the one-specimen report
  elapsedParSec: 48,
  secondStar: 'asleep',
  payMult: 1,
  roomRules: TRAINING_RULES,
  reportForm: 'single',
  // the Field Check card opens from this report's Next on the first delivery (docs/ENGINE-MERGE.md G1)
  practiceAfter: 'fieldCheck',
  lessons: ['souvenirHint'],
  zib: {
    start: 'start', driver: 'cone', dog: 'bark', neon: 'neon', wire: 'powerline', highSus: 'highSus',
    nearRing: 'nearRing', locked: 'locked', respawn: 'respawn',
  },
  lockTick: true,
  memo: { re: l2.re, body: l2.body, joke: l2.joke },
  clockMode: 'elapsed',
  hours: [2, 2],
  budgetSec: Infinity,
  parMarginSec: 0,
  map: {
    theme: 'town',
    // v4 map collectibles: Doyle's missing-slipper flyer, pinned up beside Spin City Laundromat's west wall.
    collectible: { id: 'slipper_flyer', x: 616, y: 496 },
    w: 1080,
    h: 1920,
    // 2026-11-26 openings: Zib rolls in off Route 9 from Doyle's farm, at the west end of the lower cross street
    start: { x: 150, y: 1460 },
    roads: [
      { dir: 'h', at: 860, from: 0, to: 1080 },
      { dir: 'h', at: 1460, from: 0, to: 1080 },
      { dir: 'v', at: 540, from: 0, to: 1920 },
    ],
    groundProps: [],
    props: [
      { key: 'flight/diner_top', kind: 'diner', x: 290, y: 580 },
      { key: 'flight/house_top', kind: 'house', x: 200, y: 1170 },
      { key: 'flight/house_top', kind: 'house', x: 880, y: 1170 },
      { key: 'flight/house_top', kind: 'house', x: 200, y: 1730 },
      { key: 'flight/house_top', kind: 'house', x: 880, y: 1730 },
      { key: 'flight/house_top', kind: 'house', x: 170, y: 190 },
      { key: 'flight/house_top', kind: 'house', x: 880, y: 170 },
      { key: 'flight/tree_top', kind: 'tree', x: 400, y: 1280 },
      { key: 'flight/tree_top', kind: 'tree', x: 690, y: 1260 },
      { key: 'flight/tree_top', kind: 'tree', x: 400, y: 1640 },
      { key: 'flight/tree_top', kind: 'tree', x: 690, y: 1650 },
      { key: 'flight/tree_top', kind: 'tree', x: 400, y: 120 },
      { key: 'flight/tree_top', kind: 'tree', x: 680, y: 130 },
      { key: 'flight/streetlight_top', kind: 'streetlight', x: 200, y: 950 },
      { key: 'flight/streetlight_top', kind: 'streetlight', x: 405, y: 950 },
      { key: 'flight/streetlight_top', kind: 'streetlight', x: 90, y: 950 },
      { key: 'flight/streetlight_top', kind: 'streetlight', x: 990, y: 950 },
      { key: 'flight/streetlight_top', kind: 'streetlight', x: 455, y: 1550 },
      { key: 'flight/streetlight_top', kind: 'streetlight', x: 625, y: 1550 },
      // v4 easter eggs: a time car parked nose-north in Spin City's back lot, by the east-yard way
      // to the loading door, scorch streaks behind it (decor, src/flight/easter-eggs.ts)
      { key: 'flight/gullwing_car', kind: 'timecar', x: 1010, y: 600, rot: -Math.PI / 2 },
    ],
    targets: [{
      human: l2.human,
      short: 'Larry',
      building: { key: 'flight/laundromat_top', kind: 'laundromat', x: 790, y: 560 },
      entries: [
        // skylight: laundromat_top.svg local (148, 128)
        { roomId: 'laundry_skylight', route: 'Skylight', difficulty: 'short & risky', recommended: true, x: 788, y: 568, labelSide: 'below' },
        // north loading dock: laundromat_top.svg local (225, -4)
        { roomId: 'laundry_loading', route: 'Loading door', difficulty: 'long & safe', x: 865, y: 436, labelSide: 'above' },
      ],
    }],
    hazards: [
      // the Spin City delivery van, up and down Main St (170 px long: its headlights start further forward)
      driver('flight/van_top', [
        { x: 50, y: 860 },
        { x: 1030, y: 860 },
      ], { speed: 150, dwell: 1.1, coneRange: 290, coneHalf: 0.4, sweepAmp: 0.18, sweepRate: 1.4 }, 170),
      // the east house's dog sleeps by the end of the long span: a hold that slides off the wire wakes it
      { type: 'dog', x: 880, y: 1080, rMin: 100, rMax: 140, period: 3.2, phase: 0, dozing: true },
      // EAT sign high on the diner's east wall: its glow sits just north of the way out of the wire gap
      { type: 'neon', x: 420, y: 560, r: 145, text: 'EAT', billboard: false, flicker: 0, letters: true },
      // Strung along the south kerb of Main St's first block, pole to streetlight.
      // The wide gap is at the west end, by the diner; the east yard still offers a second crossing.
      // A straight hold from the Route 9 launch hits the long span and stays pinned under it.
      { type: 'wire', kind: 'power', ax: 16, ay: 950, bx: 90, by: 950 },
      { type: 'wire', kind: 'power', ax: 90, ay: 950, bx: 200, by: 950 },
      { type: 'wire', kind: 'power', ax: 405, ay: 950, bx: 870, by: 950 },
      // service drop to the diner
      { type: 'wire', kind: 'power', ax: 160, ay: 475, bx: 30, by: 340 },
    ],
    lamps: [
      { x: 200, y: 950 },
      { x: 405, y: 950 },
      { x: 90, y: 950 },
      { x: 990, y: 950 },
      { x: 455, y: 1550 },
      { x: 625, y: 1550 },
    ],
    // between the wire and the houses south of it: the gap by the diner is the way through
    lessonZones: [{ lesson: 'wireGap', x: 0, y: 940, w: 1080, h: 340 }],
  },
};

const VEHICLE_KIND: Readonly<Record<VehicleDef['key'], VehicleDef['kind']>> = { 'flight/pickup_top': 'pickup', 'flight/van_top': 'van' };

/**
 * The tutorial engine's map of a training shift, derived from its deep-map data, so both engines fly the same
 * numbers until F6. It reads only what the tutorial flight can fly: one target, `driver` cars that drive there and
 * back, dogs, neon signs and power lines. Anything else on the map throws, so a training map cannot quietly
 * outgrow the old engine. Deleted with it (F7).
 */
export function flightMapOf(map: DeepMap): FlightMap {
  if (map.theme !== 'farm' && map.theme !== 'town') throw new Error(`flightMapOf: no tutorial theme for ${map.theme}`);
  const target = map.targets[0];
  const [first, second, ...more] = target.entries;
  if (map.targets.length !== 1 || !first || !second || more.length) throw new Error('flightMapOf: the tutorial flight has one target with two rings');
  const out: FlightMap = {
    theme: map.theme,
    ...(map.collectible ? { collectible: map.collectible } : {}),
    ...(map.fuseSec !== undefined ? { fuseSec: map.fuseSec } : {}),
    w: map.w,
    h: map.h,
    start: map.start,
    roads: map.roads,
    groundProps: map.groundProps,
    props: map.props,
    target: target.building,
    entries: [first, second],
    vehicles: [],
    dogs: [],
    neons: [],
    powerLines: [],
    lamps: map.lamps,
  };
  for (const h of map.hazards) {
    if (h.type === 'car' && h.role === 'driver' && !h.loop && h.phase === 0 && h.barR === 0 && (h.key === 'flight/pickup_top' || h.key === 'flight/van_top')) {
      out.vehicles.push({
        key: h.key, kind: VEHICLE_KIND[h.key], path: h.path, speed: h.speed, dwell: h.dwell,
        coneRange: h.coneRange, coneHalf: h.coneHalf, sweepAmp: h.sweepAmp, sweepRate: h.sweepRate,
      });
    } else if (h.type === 'dog' && h.phase === 0) out.dogs.push({ x: h.x, y: h.y, rMin: h.rMin, rMax: h.rMax, period: h.period });
    else if (h.type === 'neon') out.neons.push({ x: h.x, y: h.y, r: h.r, text: h.text });
    else if (h.type === 'wire' && h.kind === 'power') out.powerLines.push({ ax: h.ax, ay: h.ay, bx: h.bx, by: h.by });
    else throw new Error(`flightMapOf: the tutorial flight cannot fly a ${h.type} like this one`);
  }
  // the tutorial staggers its cars' headlight sweeps by index; a second car would need that as hazard data
  if (out.vehicles.length > 1) throw new Error('flightMapOf: one car per training map');
  return out;
}

/** A training shift as `LEVELS` lists it until G2: the tutorial form, with the deep form it comes from. */
export function trainingLevel(shift: DeepLevelDef): TutorialLevelDef {
  if (shift.elapsedParSec === undefined) throw new Error(`${shift.id}: a training shift has an elapsed par`);
  const { kind: _kind, map, clockMode: _clockMode, budgetSec: _budgetSec, parMarginSec: _parMarginSec, hours: _hours, ...base } = shift;
  return { ...base, kind: 'tutorial', elapsedParSec: shift.elapsedParSec, map: flightMapOf(map), shift };
}

/** The level as the one engine flies it: itself, or a training shift's deep form. What F6 hands to `DeepRun`. */
export function shiftOf(level: DeepLevelDef | TutorialLevelDef): DeepLevelDef {
  return level.kind === 'deep' ? level : level.shift;
}
