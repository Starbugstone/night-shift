import type { AidId, RoomId } from '../../src/contracts';
import { ROOMS } from '../../src/abduct/rooms';
import { AbductSimulation } from '../../src/abduct/simulation';
import { steerTo } from './birch';
import type { DeepLevelDef, LevelDef } from '../../src/levels/types';
import { beelineController, runHeadless } from '../flight-deep-harness';
import { isTraining } from '../../src/levels/levels';

export const BEELINE_DELAYS = [0, 2.5, 5, 8] as const;
const DT = 1 / 60;
/**
 * v0.2 helpers & bay: the aids a run flies with. Every band, the beeline gate and the every-ring matrix use none;
 * tests/levels-helpers-beeline.test.ts passes every aid of each economy and the beelines must still fail.
 */
const NO_AIDS: readonly AidId[] = [];

/** One straight hold from the launch to one entry ring at one start delay. */
export interface DirectApproach {
  roomId: RoomId;
  delay: number;
  /** Spotted, or no ring locked within the minute: the straight line does not win. */
  caught: boolean;
  /** Still clean and listed in PENDING_DIRECT: known, waiting for its level's rework. */
  pending?: boolean;
}

/**
 * Straight holds that still lock cleanly, by level, as `roomId@delay`, waiting for a rework of their
 * level. The list may only shrink: a listed hold that is caught fails the gate until it is removed,
 * and any other clean hold fails. Empty: L5's regatta bunting and L12's bypass cordon stop the 32
 * holds the every-ring matrix first found there.
 */
export const PENDING_DIRECT: Readonly<Record<string, readonly string[]>> = {};

/**
 * The every-ring matrix: a thumb held straight from the launch at each entry ring of a deep shift,
 * at every tested start delay, ignoring detectors, timing and walls. Each must be spotted or fail
 * to lock within 60 s (AGENTS.md "no straight-line win").
 */
export function directApproaches(level: DeepLevelDef, aids: readonly AidId[] = NO_AIDS): DirectApproach[] {
  const pending = new Set(aids.length === 0 ? PENDING_DIRECT[level.id] ?? [] : []);
  return level.map.targets.flatMap(target => target.entries).flatMap(entry => BEELINE_DELAYS.map(delay => {
    const run = runHeadless(level.map, aids, sim => () => steerTo(sim, entry, true), 60, true, delay);
    const caught = run.legs.length === 0;
    return { roomId: entry.roomId, delay, caught, ...(!caught && pending.has(`${entry.roomId}@${delay}`) ? { pending: true } : {}) };
  }));
}

/** Ratchet on PENDING_DIRECT: clean holds that are not listed, and listed holds that are now caught. */
export function directViolations(level: DeepLevelDef, direct: readonly DirectApproach[]): string[] {
  const out: string[] = [];
  for (const run of direct) {
    if (!run.caught && !run.pending) out.push(`too open: a straight hold from the launch locks ${run.roomId} at ${run.delay} s`);
  }
  for (const key of PENDING_DIRECT[level.id] ?? []) {
    const [roomId, delay] = key.split('@');
    const run = direct.find(r => r.roomId === roomId && r.delay === Number(delay));
    if (!run) out.push(`PENDING_DIRECT names ${key}, which ${level.id} does not test`);
    else if (run.caught) out.push(`${key} is caught now: remove it from PENDING_DIRECT`);
  }
  return out;
}

/**
 * Start delays at which no naive flight wins. Training shifts: a straight hold at either ring, on the one engine (the
 * every-ring matrix of their deep form). Deep shifts: the planner's nearest-ring itinerary and the straight hold at
 * every entry ring (PENDING_DIRECT holds aside, which directViolations ratchets).
 */
// PENDING (R8 F3): a training shift is still judged on straight holds only. Widened to the planner's itinerary, the
// beeline wins L1 at 2/4 start times and L2 at 4/4 (and L2 with every helper on); the fix moves tutorial hazards and
// the F6 parity golden, so it waits for a decision (tests/shell-training-exclusions.test.ts PENDING).
export function beelineFlight(level: LevelDef, direct = !isTraining(level) ? directApproaches(level) : [], aids: readonly AidId[] = NO_AIDS): number {
  let stopped = 0;
  const holds = isTraining(level) ? directApproaches(level, aids) : [];
  for (const delay of BEELINE_DELAYS) {
    if (isTraining(level)) {
      if (holds.every(run => run.delay !== delay || run.caught)) stopped++;
    } else {
      const route = runHeadless(level.map, aids, beelineController, level.clockMode === 'elapsed' ? 60 : level.budgetSec, true, delay);
      if (!route.done && direct.every(run => run.delay !== delay || run.caught || run.pending)) stopped++;
    }
  }
  return stopped;
}

export function naiveRoomWins(id: RoomId, hard: boolean, aids: readonly AidId[] = NO_AIDS): number {
  const room = ROOMS[id];
  let wins = 0;
  for (const delay of BEELINE_DELAYS) {
    const sim = new AbductSimulation(room, new Set(aids), { sfx() {} }, () => 0.5, { hard, wakeFails: hard });
    for (let f = 0; f < delay * 60; f++) sim.update(DT);
    for (let f = 0; f < 60 * 45 && !sim.delivered && !sim.failure && !sim.wake.woke; f++) {
      const { beamX, beamY } = sim.body;
      const dx = sim.exitX - beamX;
      const dy = sim.exitY - beamY;
      const fraction = Math.min(1, 270 * DT / Math.max(1, Math.hypot(dx, dy)));
      sim.moveBeam(beamX + dx * fraction, beamY + dy * fraction);
      sim.update(DT);
    }
    if (sim.delivered && !sim.wake.woke) wins++;
  }
  return wins;
}
