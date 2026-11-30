// Every entrance is accessible for an average player (docs/REGRESSIONS.md L23; user, 2026-11-28).
//
// The report: on a phone the user could not get into L7's "Porthole — cabins, camera" ring (greg_cabin): "the light
// comes back on too fast". The perfect-hand guard (tests/flight-ring-lock-window.test.ts, L22) passed it: a saucer
// parked on the ring with perfect timing locks 48/160 start times, because it enters while the neighbour's light is
// still on and spends the 0.9 s fuse on it. A person can't do that. Greg's neighbour lit the ring 4.15 s of every 5 s,
// and the last 0.6 s of the 0.85 s dark gap was the amber flicker that says "about to come on": the ring looked
// clear for 0.25 s per cycle.
//
// The model: the evaluator's casual hand (tests/difficulty/human.ts, PROFILES.casual: 0.28 s reaction, 0.08 s motor
// lag, tremor and drift on the thumb) waits beside the ring, saucer rim just outside the drawn ring (WAIT_R), and
// goes in when the ring looks clear: no live detector on the ring centre and no amber tell from a detector that
// covers it within TELL_LOOK s (amber = about to happen, AGENTS.md; an honest player respects it). It arrives at an
// arbitrary moment: start times every STEP s over SPAN s (two cycles of the slowest hazard). At the cue, one casual
// reaction later, the thumb steers with the autopilot's own brake-to-stop law and finger slew (the steady thumb every
// evaluator hand wraps) to the ring centre and lifts there, on the real DeepFlightSim with no upgrades: its hazards,
// detection, fuse and LockOn. The player waits on the side of the ring that works best for them (best of SIDES).
//
// A ring is accessible when:
//   (i)  at least MIN_SHARE of arrivals lock it on the first try, unspotted, within TRY_SEC of the cue;
//   (ii) the ring looks clear, at least once per SPAN, for MIN_CLEAR = lock time + casual reaction + wobble margin:
//        long enough to get in without spending the fuse (shorter windows may still work on the fuse; (i) counts them);
//   (iii) from any arrival the ring looks clear within MAX_WAIT.
// Calibration at f91c9a2 (before the fixes; median 2.0 s from cue to lock on a free ring: reaction, hop, lock):
// healthy rings lock 77–100% of arrivals (worst L6 pemberton_window 77%, L4 kev_vent 78%, L7 marco_promenade 79%),
// look clear for 2.07 s or more (L4 kev_vent), and wait at most 5.35 s for it (L12 artie_bath). Below the 2/3 line: greg_cabin 0%
// (clear 0.25 s), L3 gary_garagedoor 43% (clear 1.0 s), L4 mayor_clocktower 44% (clear 1.13 s), L12 moe_vent 61%.
// After (hazard timing and aim only, no ring moved): greg_cabin 88% (clear 1.82 s), gary_garagedoor 71% (2.32 s),
// mayor_clocktower 73% (1.70 s), moe_vent 86% (4.35 s); every other ring unchanged. ENTRY_TABLE=<file> lists them all.
import { describe, expect, it } from 'vitest';
import { DeepFlightSim } from '../src/flight/deep-sim';
import { HazardField, type HazardDef, type WindowHazard } from '../src/flight/hazards';
import { LOCK, RING_R, SAUCER } from '../src/flight/sim';
import { LEVELS } from '../src/levels/levels';
import type { DeepLevelDef } from '../src/levels/types';
import { humanSteering, PROFILES } from './difficulty/human';
import { SIM_BUDGET } from './budget';
import { levelRuns } from './every-level';

type DeepMap = DeepLevelDef['map'];

const DT = 1 / 60;
const CASUAL = PROFILES.casual;
/** Where the player waits: the saucer rim (44 px) just outside the drawn ring (60 px). */
const WAIT_R = RING_R + SAUCER.radius + 6;
const SIDES = 8;
const STEP = 0.25;
/** Two sweeps of the slowest cycle on these maps (the L3 cruiser laps in about 19 s), as L22. */
const SPAN = 40;
/** An amber tell counts when its detector covers the ring centre within this many seconds (window flicker 0.6 s, watcher glint 0.45 s). */
const TELL_LOOK = 1;
/** Time from the cue to the lock before the attempt counts as failed (a free ring: median 2.0 s, p90 3.5 s). */
const TRY_SEC = 6;
/** Two arrivals in three get in on the first try (healthy rings: 77% and up). */
const MIN_SHARE = 2 / 3;
/** A quarter second of slop on top of the lock and the casual reaction: the thumb's tremor and drift on the way in. */
const WOBBLE = 0.25;
const MIN_CLEAR = LOCK.time + CASUAL.reaction + WOBBLE;
/** The longest a player waits beside a ring before it looks clear (healthy rings: 5.35 s at most). */
const MAX_WAIT = 6;
const HORIZON = SPAN + MAX_WAIT + MIN_CLEAR + TELL_LOOK + 1;
const NO_PORCH = new Float64Array(256);

/** Per frame over HORIZON: 1 when the ring centre looks clear (no live detector on it, no amber tell about to cover it). */
function clearTimeline(map: DeepMap, cx: number, cy: number): Uint8Array {
  const n = Math.round(HORIZON / DT);
  const clear = new Uint8Array(n).fill(1);
  const look = Math.round(TELL_LOOK / DT);
  for (const h of map.hazards) {
    const one = new HazardField([h]);
    const cov = new Uint8Array(n);
    const tel = new Uint8Array(n);
    let tells = false;
    for (let f = 0; f < n; f++) {
      one.sample(f * DT);
      cov[f] = one.detect(cx, cy, NO_PORCH) >= 0 ? 1 : 0;
      tel[f] = one.tell[0]!;
      if (tel[f]) tells = true;
      if (cov[f]) clear[f] = 0;
    }
    if (!tells) continue;
    let next = Infinity;
    for (let f = n - 1; f >= 0; f--) {
      if (cov[f]) next = f;
      if (tel[f] && next - f <= look) clear[f] = 0;
    }
  }
  return clear;
}

// FlightAutopilot.brakeTo and slew (src/flight/autopilot.ts): the steady thumb the evaluator's human hands wrap.
const FULL = 190;
const SLEW = 650;
interface Finger { down: boolean; dx: number; dy: number }
function brakeTo(s: { x: number; y: number; vx: number; vy: number }, px: number, py: number, o: Finger): void {
  const dx = px - s.x;
  const dy = py - s.y;
  const d = Math.hypot(dx, dy);
  if (d < 12 && Math.hypot(s.vx, s.vy) < 60) {
    o.down = false;
    o.dx = o.dy = 0;
    return;
  }
  const lead = Math.min(FULL, d * 1.4);
  o.down = true;
  o.dx = (d > 0 ? (dx / d) * lead : 0) - s.vx * 0.35;
  o.dy = (d > 0 ? (dy / d) * lead : 0) - s.vy * 0.35;
}
function slew(cur: Finger, want: Finger, dt: number): void {
  if (!want.down) {
    cur.down = false;
    return;
  }
  if (!cur.down) {
    cur.down = true;
    cur.dx = want.dx;
    cur.dy = want.dy;
    return;
  }
  const ex = want.dx - cur.dx;
  const ey = want.dy - cur.dy;
  const e = Math.hypot(ex, ey);
  const max = SLEW * dt;
  if (e <= max) {
    cur.dx = want.dx;
    cur.dy = want.dy;
  } else {
    cur.dx += (ex / e) * max;
    cur.dy += (ey / e) * max;
  }
}

/** The casual player at (wx, wy) sees the ring clear at hazard time `tc` and goes in: true when it locks unspotted. */
function goesIn(map: DeepMap, ti: number, ei: number, wx: number, wy: number, tc: number, seed: number): boolean {
  const e = map.targets[ti]!.entries[ei]!;
  const sim = new DeepFlightSim(map, new Set(), tc);
  sim.place(wx, wy, 0);
  const hand = humanSteering(CASUAL, seed);
  const p = { down: false, pressed: false, released: false, x: 0, y: 0 };
  const want: Finger = { down: false, dx: 0, dy: 0 };
  const finger: Finger = { down: false, dx: 0, dy: 0 };
  const intent = { down: false, x: 0, y: 0 };
  for (let f = 0; f < TRY_SEC / DT; f++) {
    const s = sim.saucer;
    const sx = s.x - sim.camX;
    const sy = s.y - sim.camY;
    // frame 0 still waits, thumb up; the switch to "go" costs one casual reaction (humanSteering)
    if (f === 0) want.down = false;
    else brakeTo(s, e.x, e.y, want);
    slew(finger, want, DT);
    intent.down = finger.down;
    intent.x = sx + finger.dx;
    intent.y = sy + finger.dy;
    const h = hand(intent, sim.t, sx, sy, f === 0 ? 'wait' : 'go');
    p.pressed = h.down && !p.down;
    p.released = !h.down && p.down;
    p.down = h.down;
    p.x = h.x;
    p.y = h.y;
    sim.update(DT, p);
    if (sim.phase === 'spotted') return false;
    if (sim.justLocked) {
      const ref = sim.ringRef[sim.lockedRing]!;
      return ref.target === ti && ref.entry === ei;
    }
  }
  return false;
}

interface RingEntry {
  level: string;
  roomId: string;
  /** Share of arrivals that lock on the first try, best waiting side. */
  share: number;
  side: number;
  /** Longest clear window over SPAN (s). */
  widest: number;
  /** Longest wait from an arrival until the ring looks clear (s); Infinity when it never does. */
  longestWait: number;
}

function ringEntry(level: string, map: DeepMap, ti: number, ei: number): RingEntry {
  const e = map.targets[ti]!.entries[ei]!;
  const clear = clearTimeline(map, e.x, e.y);
  const n = clear.length;
  // run[f]: clear frames from f on (0 when not clear)
  const run = new Int32Array(n + 1);
  for (let f = n - 1; f >= 0; f--) run[f] = clear[f] ? run[f + 1]! + 1 : 0;
  const samples = Math.round(SPAN / STEP);
  let widest = 0;
  for (let f = 0; f < SPAN / DT; f++) if (clear[f] && (f === 0 || !clear[f - 1])) widest = Math.max(widest, run[f]! * DT);
  let longestWait = 0;
  for (let k = 0; k < samples; k++) {
    let f = Math.round((k * STEP) / DT);
    const f0 = f;
    while (f < n && !clear[f]) f++;
    longestWait = Math.max(longestWait, f < n ? (f - f0) * DT : Infinity);
  }
  let best = -1;
  let side = -1;
  for (let k = 0; k < SIDES; k++) {
    const a = (k * 2 * Math.PI) / SIDES;
    const wx = e.x + WAIT_R * Math.cos(a);
    const wy = e.y + WAIT_R * Math.sin(a);
    const R = SAUCER.radius;
    if (wx < R || wy < R || wx > map.w - R || wy > map.h - R) continue;
    // every arrival during one covered stretch sees the same cue: try each cue once
    const tried = new Map<number, boolean>();
    let ok = 0;
    for (let s = 0; s < samples; s++) {
      let f = Math.round((s * STEP) / DT);
      while (f < n && !clear[f]) f++;
      if (f >= n) continue;
      let r = tried.get(f);
      if (r === undefined) {
        r = goesIn(map, ti, ei, wx, wy, f * DT, f + 1);
        tried.set(f, r);
      }
      if (r) ok++;
    }
    if (ok > best) {
      best = ok;
      side = k;
    }
  }
  return { level, roomId: e.roomId, share: Math.max(0, best) / samples, side, widest, longestWait };
}

const pct = (x: number): string => `${Math.round(x * 100)}%`;
const secs = (x: number): string => (Number.isFinite(x) ? `${x.toFixed(2)} s` : 'never');

function entryFaults(level: string, map: DeepMap, rows?: RingEntry[]): string[] {
  const out: string[] = [];
  map.targets.forEach((t, ti) => t.entries.forEach((_, ei) => {
    const r = ringEntry(level, map, ti, ei);
    rows?.push(r);
    if (r.share < MIN_SHARE || r.widest < MIN_CLEAR || r.longestWait > MAX_WAIT) {
      out.push(`${r.roomId}: casual first-try lock ${pct(r.share)} of arrivals (want ≥ ${pct(MIN_SHARE)}), widest clear window ${secs(r.widest)} (want ≥ ${MIN_CLEAR.toFixed(2)} s), longest wait for it to look clear ${secs(r.longestWait)} (want ≤ ${MAX_WAIT} s)`);
    }
  }));
  return out;
}

/** Every level in LEVELS, the training shifts included: they fly the one deep engine since the merge (788c379). */
const deep = LEVELS;
/** Each case family counts the levels its test bodies checked; an afterAll checks them against LEVELS (R9, R10 Sol P2). */
const runs = levelRuns({ entry: LEVELS });
/** ENTRY_TABLE=<file> appends every ring's numbers (one line each), for the docs. */
const TABLE = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.ENTRY_TABLE;
async function appendTable(rows: RingEntry[]): Promise<void> {
  if (!TABLE) return;
  const fsName = 'node:fs';
  const fs = await import(/* @vite-ignore */ fsName) as { appendFileSync(path: string, data: string): void };
  fs.appendFileSync(TABLE, rows.map(r => `${r.level} ${r.roomId} share=${pct(r.share)} side=${r.side} widest=${secs(r.widest)} wait=${secs(r.longestWait)}`).join('\n') + '\n');
}

describe('every entrance is accessible for an average player', () => {
  it('walks every level in LEVELS, the training shifts included (counted as each case runs)', () => {
    expect(deep.length).toBeGreaterThan(10);
    expect(deep.every(l => l.map.targets.some(t => t.entries.length > 0))).toBe(true);
  });

  for (const level of deep) {
    it(`${level.id}: a casual player gets into every entry ring`, async () => runs.check('entry', level.id, async (done) => {
      const rows: RingEntry[] = [];
      const faults = entryFaults(level.id, level.map, rows);
      await appendTable(rows);
      expect(faults).toEqual([]);
      done();
    }), SIM_BUDGET);
  }

  // mutation: a static camera parked over a ring never looks clear
  it('fails a ring under a static camera', () => {
    const level = deep.find(l => l.id === 'level3')!;
    const e = level.map.targets[0]!.entries[1]!;
    const parked: HazardDef = { type: 'camera', x: e.x - 200, y: e.y, range: 320, half: 0.4, base: 0, amp: 0, rate: 0, phase: 0 };
    expect(entryFaults('level3', { ...level.map, hazards: [...level.map.hazards, parked] }).map(f => f.split(':')[0])).toContain(e.roomId);
  }, SIM_BUDGET);

  // mutation, the user's report: Greg's neighbour's light as shipped at f91c9a2 (on 4.15 s of every 5 s, phase 1.1)
  it('fails greg_cabin under the light the user reported', () => {
    const level = deep.find(l => l.id === 'level7')!;
    const ti = level.map.targets.findIndex(t => t.entries.some(e => e.roomId === 'greg_cabin'));
    const ei = level.map.targets[ti]!.entries.findIndex(e => e.roomId === 'greg_cabin');
    const e = level.map.targets[ti]!.entries[ei]!;
    const lights = level.map.hazards.filter((h): h is WindowHazard => h.type === 'window' && Math.hypot(h.x - e.x, h.y - e.y) < h.r);
    expect(lights.length).toBe(1);
    const shipped: WindowHazard = { ...lights[0]!, period: 5.0, on: 4.15, phase: 1.1 };
    const map = { ...level.map, hazards: level.map.hazards.map(h => (h === lights[0] ? shipped : h)) };
    const r = ringEntry('level7', map, ti, ei);
    expect(r.share).toBeLessThan(MIN_SHARE);
    expect(r.widest).toBeLessThan(MIN_CLEAR);
  }, SIM_BUDGET);
});
