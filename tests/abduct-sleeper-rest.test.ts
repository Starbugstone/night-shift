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
 * Rooms whose casual plain lift bonked on the spawn furniture when this guard landed (bonks over the six seeds).
 * The cause is the shared BED_POSE (raised knees fold onto the bed as the chest lifts; Mabel's fix in
 * src/abduct/rooms/deep-birch-bakery.ts) or a seated pose whose knee or heel catches the seat or desk. Each needs
 * its own pose rework and a difficulty run. The list only shrinks: an entry that starts passing fails until removed.
 */
const PENDING_LIFT: Partial<Record<RoomId, string>> = {
  farm_window: '1 bonk, bed top at x 235 (BED_POSE knee)',
  farm_chimney: '1 bonk, bed top at x 235 (BED_POSE knee)',
  laundry_skylight: '4 bonks, office chair at 128,773-788 (seated legs)',
  laundry_loading: '4 bonks, office chair at 128,773-788 (seated legs)',
  nora_loft: '2 bonks, cot top at x 240 (BED_POSE knee; Mabel’s leg fix pushes into the nora_side workbench)',
  len_workshop: '1 bonk, chair seat corner 193,614',
  len_skylight: '1 bonk, chair seat corner 193,614',
  nigel_skylight: '1 bonk, chair seat corner 193,614',
  nigel_loading: '1 bonk, chair seat corner 193,614',
  mayor_clocktower: '1 bonk, chair seat corner 195,614',
  mayor_elevator: '1 bonk, chair seat corner 195,614',
  pete_gallery: '4 bonks, rocking chair at 170,614-623',
  pete_slipway: '4 bonks, rocking chair at 170,614-623',
  sal_loft: '3 bonks, chair seat 186,614',
  sal_dock: '3 bonks, chair seat 186,614',
  osei_helipad: '2 bonks, top bunk at x 444-448 (BED_POSE knee)',
  osei_pharmacy: '2 bonks, top bunk at x 444-448 (BED_POSE knee)',
  inventor_balcony: '2 bonks, ledge top at x 253-256 (BED_POSE knee)',
  inventor_service: '2 bonks, ledge top at x 253-256 (BED_POSE knee)',
  bully_transom: '6 bonks, booth seat at 210,594-601',
  bully_kitchen: '6 bonks, booth seat at 210,594-601',
  black_knight_arch: '8 bonks, guard seat at 218,594-602',
  black_knight_loft: '8 bonks, guard seat at 218,594-602',
  forester_attic: '2 bonks, daybed top at x 249-252 (BED_POSE knee)',
  van_bell_staff: '2 bonks, bench top at x 253-256 (BED_POSE knee)',
  van_bell_vent: '2 bonks, bench top at x 253-256 (BED_POSE knee)',
  collier_vestry: '2 bonks, pew top at x 247-250 (BED_POSE knee)',
  collier_bell: '2 bonks, pew top at x 247-250 (BED_POSE knee)',
  artie_garden: '1 bonk, sofa end 320,582',
  artie_bath: '1 bonk, sofa end 320,582',
  penny_service: '1 bonk, bench end 322,584',
  penny_loft: '1 bonk, bench end 322,584',
  moe_returns: '1 bonk, cradle end 298,595',
  marco_skylight: '9 bonks, boxes at x 176, y 581-667 (standing, hand on the boxes)',
  marco_promenade: '9 bonks, boxes at x 176, y 581-667 (standing, hand on the boxes)',
};

/**
 * Rooms whose sleeper hovered over its furniture when this guard landed. Only shrinks. Echo's plinth collider sits on
 * its art; the ape is drawn slimmer than its collision body (src/abduct/monolith-art.ts limb projection), so the fix
 * is the L8 ape drawing or a seat collider inside the plinth's drawn top face, with an L8 difficulty run.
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
