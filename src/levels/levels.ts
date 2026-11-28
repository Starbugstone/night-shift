import type { AbductRules, RoomId } from '../contracts';
// v4 Birch Lane
import { BIRCH_BAKERY } from './deep-birch-bakery';
import { BIRCH_NEIGHBOURS } from './deep-birch-neighbours';
import { LEVEL3, LEVEL4 } from './deep-levels';
import { LEVEL5 } from './deep-pier'; // L5 pier code
// L6 clinic code
import { LEVEL6 } from './deep-clinic';
// v4 L8
import { LEVEL8 } from './deep-monolith';
// v4 L9 1955
import { LEVEL9 } from './deep-1955';
// v4 1122
import { LEVEL10 } from './deep-grail';
// v4 1953
import { LEVEL11 } from './deep-1953';
// v4 2199
import { LEVEL12 } from './deep-2199';
// L7 cruise code
import { LEVEL7 } from './deep-ship';
import type { DeepLevelDef, LevelDef, TutorialLevelDef } from './types';
import { en } from '../i18n/en';

const PI = Math.PI;

/** Room rules of a shift that plays the deep way: waking the specimen fails the room, hard bumps count. */
export const DEEP_RULES: AbductRules = { wakeFails: true, hard: true };
/** The training rooms (L1, L2): a waking specimen and hard bumps only cost stars. */
const TRAINING_RULES: AbductRules = { wakeFails: false, hard: false };

export const LEVELS: readonly LevelDef[] = [
  {
    kind: 'tutorial',
    mugshot: 'human/doyle_head',
    id: 'level1',
    title: en.levels.level1.title,
    location: en.levels.level1.location,
    blurb: en.levels.level1.blurb,
    human: en.levels.level1.human,
    // the training shifts (docs/ENGINE-MERGE.md Q1, Q4): Still asleep, ×1 pay, gentle rooms, the one-specimen report;
    // its room tips are lessons (A2)
    elapsedParSec: 42,
    secondStar: 'asleep',
    payMult: 1,
    roomRules: TRAINING_RULES,
    reportForm: 'single',
    lessons: ['pointBeam', 'souvenirHint'],
    memo: { re: en.levels.level1.re, body: en.levels.level1.body, joke: en.levels.level1.joke },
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
      target: { key: 'flight/farmhouse_top', kind: 'farmhouse', x: 420, y: 560 },
      entries: [
        // west bedroom window: farmhouse_top.svg local (2, 140)
        { roomId: 'farm_window', route: 'Window', difficulty: 'easy', recommended: true, x: 292, y: 590, labelSide: 'below' },
        // chimney pot: farmhouse_top.svg local (202, 31)
        { roomId: 'farm_chimney', route: 'Chimney', difficulty: 'fast & risky', x: 492, y: 481, labelSide: 'above' },
      ],
      vehicles: [
        {
          key: 'flight/pickup_top',
          kind: 'pickup',
          path: [
            { x: 60, y: 1240 },
            { x: 620, y: 1240 },
            { x: 620, y: 820 },
          ],
          speed: 120,
          dwell: 1.6,
          coneRange: 300,
          coneHalf: 0.36,
          sweepAmp: 0.38,
          sweepRate: 0.9,
        },
      ],
      // v4 difficulty curve: a slightly bigger dog keeps the straight run caught on the kinder 1 s fuse
      dogs: [{ x: 440, y: 880, rMin: 225, rMax: 250, period: 3.2 }],
      neons: [],
      powerLines: [],
      // light spilling from the lit west bedroom window and the two south windows
      lamps: [
        { x: 286, y: 590 },
        { x: 332, y: 664 },
        { x: 506, y: 664 },
      ],
    },
  },
  {
    kind: 'tutorial',
    mugshot: 'human/larry_head',
    id: 'level2',
    title: en.levels.level2.title,
    location: en.levels.level2.location,
    blurb: en.levels.level2.blurb,
    human: en.levels.level2.human,
    // the training shifts (docs/ENGINE-MERGE.md Q1, Q4): Still asleep, ×1 pay, gentle rooms, the one-specimen report;
    // its room tips are lessons (A2)
    elapsedParSec: 48,
    secondStar: 'asleep',
    payMult: 1,
    roomRules: TRAINING_RULES,
    reportForm: 'single',
    // the Field Check card opens from this report's Next on the first delivery (docs/ENGINE-MERGE.md G1)
    practiceAfter: 'fieldCheck',
    lessons: ['souvenirHint'],
    memo: { re: en.levels.level2.re, body: en.levels.level2.body, joke: en.levels.level2.joke },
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
      target: { key: 'flight/laundromat_top', kind: 'laundromat', x: 790, y: 560 },
      entries: [
        // skylight: laundromat_top.svg local (148, 128)
        { roomId: 'laundry_skylight', route: 'Skylight', difficulty: 'short & risky', recommended: true, x: 788, y: 568, labelSide: 'below' },
        // north loading dock: laundromat_top.svg local (225, -4)
        { roomId: 'laundry_loading', route: 'Loading door', difficulty: 'long & safe', x: 865, y: 436, labelSide: 'above' },
      ],
      vehicles: [
        {
          key: 'flight/van_top',
          kind: 'van',
          path: [
            { x: 50, y: 860 },
            { x: 1030, y: 860 },
          ],
          speed: 150,
          dwell: 1.1,
          coneRange: 290,
          coneHalf: 0.4,
          sweepAmp: 0.18,
          sweepRate: 1.4,
        },
      ],
      // the east house's dog sleeps by the end of the long span: a hold that slides off the wire wakes it
      dogs: [{ x: 880, y: 1080, rMin: 100, rMax: 140, period: 3.2 }],
      // EAT sign high on the diner's east wall: its glow sits just north of the way out of the wire gap
      neons: [{ x: 420, y: 560, r: 145, text: 'EAT' }],
      // Strung along the south kerb of Main St's first block, pole to streetlight.
      // The wide gap is at the west end, by the diner; the east yard still offers a second crossing.
      // A straight hold from the Route 9 launch hits the long span and stays pinned under it.
      powerLines: [
        { ax: 16, ay: 950, bx: 90, by: 950 },
        { ax: 90, ay: 950, bx: 200, by: 950 },
        { ax: 405, ay: 950, bx: 870, by: 950 },
        // service drop to the diner
        { ax: 160, ay: 475, bx: 30, by: 340 },
      ],
      lamps: [
        { x: 200, y: 950 },
        { x: 405, y: 950 },
        { x: 90, y: 950 },
        { x: 990, y: 950 },
        { x: 455, y: 1550 },
        { x: 625, y: 1550 },
      ],
    },
  },
  // v4 Birch Lane
  BIRCH_BAKERY,
  BIRCH_NEIGHBOURS,
  LEVEL3,
  LEVEL4,
  // v3: L5 (pier code), L6 (clinic code), L7 (cruise code) register here, in that order
  // L5 pier code
  LEVEL5,
  // L6 clinic code
  LEVEL6,
  // L7 cruise code
  LEVEL7,
  // v4 L8
  LEVEL8,
  // v4 L9 1955
  LEVEL9,
  // v4 1122
  LEVEL10,
  // v4 1953
  LEVEL11,
  // v4 2199
  LEVEL12,
];

export function workOrderNumber(id: string, order: readonly { id: string }[] = LEVELS): number {
  return order.findIndex(level => level.id === id) + 1;
}

export function formatOrderNumber(num: number): string {
  return String(num).padStart(4, '0');
}

export function isDeep(l: LevelDef): l is DeepLevelDef {
  return l.kind === 'deep';
}

export function isTutorial(l: LevelDef): l is TutorialLevelDef {
  return l.kind === 'tutorial';
}

export const ROOM_IDS: readonly RoomId[] = [
  'farm_window',
  'farm_chimney',
  'laundry_skylight',
  'laundry_loading',
  // v4 Birch Lane
  'mabel_stockroom', 'mabel_vent', 'nora_side', 'nora_loft', 'len_workshop', 'len_skylight',
  'dave_roof',
  'dave_patio',
  'barb_chimney',
  'barb_backdoor',
  'gary_skylight',
  'gary_garagedoor',
  'nigel_skylight',
  'nigel_loading',
  'kev_vent',
  'kev_fireescape',
  'mayor_clocktower',
  'mayor_elevator',
  // L5 pier code
  'bubbles_roof',
  'bubbles_tunnel',
  'pete_gallery',
  'pete_slipway',
  'sal_loft',
  'sal_dock',
  // L6 clinic code
  'hank_front',
  'hank_rear',
  'osei_helipad',
  'osei_pharmacy',
  'pemberton_window',
  'pemberton_chute',
  // L7 cruise code
  'captain_mast',
  'captain_funnel',
  'marco_skylight',
  'marco_promenade',
  'greg_awning',
  'greg_cabin',
  // v4 L8
  'echo_appeal',
  // v4 L9 1955
  'artie_garden', 'artie_bath', 'penny_service', 'penny_loft', 'moe_returns', 'moe_vent',
  'inventor_balcony', 'inventor_service', 'bully_transom', 'bully_kitchen', 'band_hatch', 'band_canopy',
  // v4 1122
  'rodney_flap', 'rodney_loft', 'black_knight_arch', 'black_knight_loft', 'tom_stair', 'tom_smoke',
  // v4 1953
  'forester_kitchen', 'forester_attic', 'van_bell_staff', 'van_bell_vent', 'collier_vestry', 'collier_bell',
];

export function isRoomId(s: string): s is RoomId {
  return (ROOM_IDS as readonly string[]).includes(s);
}

/** The rules every room of a level runs under (the Field Check keeps its own, FIELD_CHECK_RULES). */
export function roomRulesOf(l: LevelDef): AbductRules {
  return l.roomRules ?? DEEP_RULES;
}

/** Specimens a level asks for: its targets (one on a single-target map). */
export function targetCount(l: LevelDef): number {
  return isDeep(l) ? l.map.targets.length : 1;
}

/**
 * The specimens a level asks for, as the shift screens show them: the map's targets, or the one specimen of a training
 * map (until docs/ENGINE-MERGE.md F5 gives it `map.targets`).
 */
export function shiftTargets(l: LevelDef): readonly { readonly short: string; readonly head?: string }[] {
  return isDeep(l) ? l.map.targets : [{ short: l.human, head: l.mugshot }];
}

/** Active interior routes. Outdoor pickups have no room entry. */
export function levelRooms(l: LevelDef): RoomId[] {
  return isDeep(l) ? l.map.targets.flatMap((t) => t.entries.map((e) => e.roomId)) : l.map.entries.map((e) => e.roomId);
}

export function levelIndexForRoom(room: RoomId): number {
  const i = LEVELS.findIndex((l) => levelRooms(l).includes(room));
  return i < 0 ? 0 : i;
}

/** Deep levels: which target (0..2) and entry (0..1) a route belongs to. */
export function deepSlot(l: DeepLevelDef, room: RoomId): { target: number; entry: number } | null {
  for (const [target, building] of l.map.targets.entries()) {
    const entry = building.entries.findIndex(e => e.roomId === room);
    if (entry >= 0) return { target, entry };
  }
  return null;
}

/** Route label ("Window", "Roof hatch"...) for a room in any level. */
export function routeName(room: RoomId): string {
  for (const l of LEVELS) {
    const entries = isDeep(l) ? l.map.targets.flatMap((t) => t.entries) : l.map.entries;
    const e = entries.find((x) => x.roomId === room);
    if (e) return e.route;
  }
  return '—';
}
