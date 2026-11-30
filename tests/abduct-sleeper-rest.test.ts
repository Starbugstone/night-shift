// REGRESSIONS A13: a sleeper rests on the furniture it sleeps on, and lifting it off doesn't bonk.
// 2026-11-29, found while redrawing Mabel's flour print (L3 Birch Lane bakery): her bench collider's top was 24 px
// above the cushion art, so she slept hovering over it, and a straight lift folded her raised knee onto the bench at
// over the bonk speed.
//
// Every room in ROOMS is settled for 2.5 s untouched, as the player first sees it. Then:
// 1. Rest: the furniture collider under the pelvis is the one the sleeper rests on. In each column near the pelvis,
//    the seat is the drawn edge of that furniture's art nearest the collider's top (within SEAT_BAND: a cushion
//    drawn in front of a backrest is an inner edge, not the top of the outline). The specimen as drawn (the real
//    `HumanArt` bone sprites, each part's SVG outline carried through its transform) must come within
//    REST_GAP_MAX px of the seat: no hovering.
// 2. Lift: the casual human model (tests/difficulty/human.ts `plainLift`: its pace, reaction, wobble and drift)
//    presses on the chest and drags straight up, stopping 60 to 160 px up, then holds. No bonk may land on the
//    furniture the sleeper touched at rest. A bonk is the wake rules' own (`WakeMeter`); fix the pose or the
//    geometry, never the rules.
// The art outline comes from tests/art-silhouette.ts (no rasteriser in node; it matches Chromium within ~2 px on the
// spawn furniture). The mutation checks at the end put the old bakery geometry back and expect the guard to fail.
import './pixi-headless';
import { describe, expect, it } from 'vitest';
import { ROOMS } from '../src/abduct/rooms';
import { BED_POSE, type Area, type Room } from '../src/abduct/rooms/layout';
import type { RoomId } from '../src/contracts';
import { SIM_BUDGET } from './budget';
import { REST_GAP_MAX, liftBonks, restOf } from './sleeper-rest';

/**
 * Rooms whose casual plain lift bonked on the spawn furniture when this guard landed (bonks over the six seeds). 30 of
 * the 35 were fixed on 2026-11-30 with poses whose knees and heels clear their furniture (EASED_BED_POSE, DOYLE_POSE,
 * LARRY_POSE and per-room poses) and Buff's booth made solid as far as its cushion is drawn. The list only shrinks: an
 * entry that starts passing fails until removed.
 */
const PENDING_LIFT: Partial<Record<RoomId, string>> = {
  // LARRY_POSE lifts clean here too, but without the knee bonk the casual seed-3 attempt delivers one frame sooner, and
  // tests/levels-training-switch.test.ts compares level 2 with the old tutorial flight frozen before the engine merge
  // (the one engine must add at least the 0.9 s lock: 0.883 s). Re-freezing that fixture is the user's call.
  laundry_loading: '4 bonks, office chair at 128,773-788 (seated legs)',
  // Tucking the shins to 1.10 lifts both clean, but L12 sits on its band edges (casual Delivered 17/20 at the 85% cap,
  // Ghost 6/20 at the 30% floor): Artie's quicker room shifts every later hazard phase, casual seed 16 then delivers
  // and casual Towel reaches 16/20, over its 75% cap. Fixing them needs an L12 re-tune with a 20-seed run.
  artie_garden: '1 bonk, sofa end 320,582',
  artie_bath: '1 bonk, sofa end 320,582',
  penny_service: '1 bonk, bench end 322,584',
  penny_loft: '1 bonk, bench end 322,584',
};

/**
 * Rooms whose sleeper hovered over its furniture when this guard landed. Only shrinks. Echo's plinth collider sits on
 * its art; the ape is drawn slimmer than its collision body (src/abduct/monolith-art.ts limb projection), so the fix
 * is the L8 ape drawing (its hips, human/echo_torso), with an L8 difficulty run. Tried 2026-11-30 and rejected: a seat
 * collider 4 px inside the top face (the gap is measured from the nearest drawn edge, so it grew to 10.1 px), and a
 * smaller pelvis or lower spawn (the gap swings 4.5 to 14 px with how the ape settles, so a passing value is luck).
 */
const PENDING_REST: Partial<Record<RoomId, string>> = {
  echo_appeal: 'drawn 7.6 px above room/stone_plinth',
};

const rooms = Object.entries(ROOMS) as [RoomId, Room][];

it('names only rooms in ROOMS on its pending lists', () => {
  const stale = [...Object.keys(PENDING_REST), ...Object.keys(PENDING_LIFT)].filter(id => !(id in ROOMS));
  expect(stale).toEqual([]);
});

describe('sleepers rest on their furniture (A13)', () => {
  it.each(rooms)('%s: the drawn sleeper lies on the furniture under it', (id, room) => {
    const rest = restOf(room);
    if (!rest) return;
    expect(rest.columns, `${id}: no seat column of ${rest.furniture} under the sleeper`).toBeGreaterThan(0);
    const hovers = rest.gap > REST_GAP_MAX;
    if (PENDING_REST[id]) {
      expect(hovers, `${id} rests now: take it off PENDING_REST`).toBe(true);
      return;
    }
    expect(rest.gap, `${id}: drawn ${rest.gap} px above ${rest.furniture}`).toBeLessThanOrEqual(REST_GAP_MAX);
  }, SIM_BUDGET);

  it.each(rooms)('%s: a plain lift off the spawn furniture does not bonk', (id, room) => {
    const bonks = liftBonks(room);
    if (PENDING_LIFT[id]) {
      expect(bonks.length, `${id} lifts clean now: take it off PENDING_LIFT`).toBeGreaterThan(0);
      return;
    }
    expect(bonks, `${id}: bonks on the spawn furniture`).toEqual([]);
  }, SIM_BUDGET);
});

describe('the sleeper-rest guard catches the old bakery bench (mutations)', () => {
  const room = ROOMS.mabel_stockroom;
  const bench = room.furniture.find(f => f.sprite.key === 'room/bakery_bench')!;
  const withBench = (colliders: Area[], pose: Partial<Room['pose']>, sprite = bench.sprite): Room => ({
    ...room,
    pose: { ...room.pose, ...pose },
    furniture: room.furniture.map(f => (f === bench ? { ...f, sprite, colliders } : f)),
  });
  const legs = { nearThigh: BED_POSE.nearThigh, nearShin: BED_POSE.nearShin, farThigh: BED_POSE.farThigh, farShin: BED_POSE.farShin };

  it('fails the rest check with the collider 24 px above the cushion (before the fix)', () => {
    const rest = restOf(withBench([{ x: 49, y: 576, w: 282, h: 15 }], { neckY: 550 }))!;
    expect(rest.gap).toBeGreaterThan(REST_GAP_MAX);
  }, SIM_BUDGET);

  it('fails the rest check with the bench art drawn 24 px lower than its collider', () => {
    const rest = restOf(withBench(bench.colliders as Area[], {}, { ...bench.sprite, y: bench.sprite.y + 24 }))!;
    expect(rest.gap).toBeGreaterThan(REST_GAP_MAX);
  }, SIM_BUDGET);

  it('fails the lift check with BED_POSE raised knees (before the fix)', () => {
    expect(liftBonks(withBench(bench.colliders as Area[], legs)).length).toBeGreaterThan(0);
  }, SIM_BUDGET);
});

// 2026-11-30 (release council R9, Fable N4): Marco sat 25 px over his crates and Captain Sterling on air beside his
// chair, and the rest check passed both by skipping them: it matched only a pelvis within 3 px of a collider top, while a
// seated pelvis is often held a few px up by its thighs or heels (Marco's by 3.3 px, the counter taking his heels) or has
// slid past the seat's end. The seat is now the collider nearest under the pelvis, and a human sleeper over no furniture
// is an error. These put the old L7 geometry back.
describe('the sleeper-rest guard catches the old L7 seats (mutations)', () => {
  const withSeat = (room: Room, key: string, x: number, colliders: Area[], pose: Partial<Room['pose']>): Room => ({
    ...room,
    pose: { ...room.pose, ...pose },
    furniture: room.furniture.map(f => (f.sprite.key === key ? { ...f, sprite: { ...f.sprite, x }, colliders } : f)),
  });

  it('fails the rest check with Marco on one flat collider over the stepped crates (before the fix)', () => {
    const room = withSeat(ROOMS.marco_promenade, 'room/boxes', 40, [{ x: 44, y: 576, w: 132, h: 110 }], {
      neckX: 134, neckY: 449, torso: 1.20, nearArm: 1.54, farArm: 1.75,
      nearThigh: 0.00, nearShin: 1.08, farThigh: 0.02, farShin: 1.14,
    });
    const rest = restOf(room);
    expect(rest?.furniture).toBe('room/boxes');
    expect(rest!.gap).toBeGreaterThan(REST_GAP_MAX);
  }, SIM_BUDGET);

  it('fails the rest check with the captain\'s seat solid from the cushion\'s bottom (before the fix)', () => {
    const room = withSeat(ROOMS.captain_mast, 'room/captains_chair', 60,
      [{ x: 72, y: 620, w: 96, h: 16 }, { x: 108, y: 636, w: 24, h: 50 }], { neckX: 162, neckY: 489, torso: 1.65 });
    const rest = restOf(room);
    expect(rest?.furniture).toBe('room/captains_chair');
    expect(rest!.gap).toBeGreaterThan(REST_GAP_MAX);
  }, SIM_BUDGET);
});
