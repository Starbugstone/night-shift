import { describe, expect, it } from 'vitest';
import type { PointerState, Vec2 } from '../src/contracts';
import { FlightAutopilot } from '../src/flight/autopilot';
import { DeepFlightScene } from '../src/flight/deep-scene';
import { DeepFlightSim } from '../src/flight/deep-sim';
import { HazardField } from '../src/flight/hazards';
import { pointInCone } from '../src/flight/geometry';
import { BOTTOM_ROAD_SNEEZE, DRIVE_IN_PROJECTOR, JUNCTION_SNEEZE, PILOT_QUEUE, SNEEZE_SHORTCUT, TRIPOD_LEG, TRIPOD_SNEEZE } from '../src/flight/invasion1953';
import { TripodLegPilot } from '../src/flight/invasion1953-pilot';
import { SAUCER } from '../src/flight/sim';
import { LEVEL11 } from '../src/levels/deep-1953';
import { LEVELS } from '../src/levels/levels';
import { isLevelUnlocked } from '../src/levels/progress';
import { DeepRun } from '../src/levels/run';
import { defaultSave } from '../src/levels/save';
import { PROFILES, playAbduction } from './difficulty/human';
import { evaluateStars, evaluateTripodFirst } from './difficulty/stars';
import { BEELINE_DELAYS } from './difficulty/beeline';
import { autopilotController, beelineController, runHeadless } from './flight-deep-harness';
import { SIM_BUDGET } from './budget';

const { map } = LEVEL11;
const DT = 1 / 60;
const noPorches = new Float64Array(0);
const idle: PointerState = { down: false, x: 0, y: 0, pressed: false, released: false };
const press = (sim: DeepFlightSim, goal: Vec2): PointerState => {
  const s = sim.saucer;
  const distance = Math.hypot(goal.x - s.x, goal.y - s.y);
  const scale = Math.min(186, distance * 1.4) / Math.max(1, distance);
  return {
    ...idle, down: distance > 12 || Math.hypot(s.vx, s.vy) > 60,
    x: s.x - sim.camX + (goal.x - s.x) * scale - s.vx * (distance < 130 ? 0.35 : 0.1),
    y: s.y - sim.camY + (goal.y - s.y) * scale - s.vy * (distance < 130 ? 0.35 : 0.1),
  };
};

describe('1953 · Route 9 Drive-In', () => {
  it('unlocks when 1955 is delivered', () => {
    const save = defaultSave();
    const index = LEVELS.indexOf(LEVEL11);
    expect(isLevelUnlocked(save, index)).toBe(false);
    save.levels.level9.delivered = true;
    expect(isLevelUnlocked(save, index)).toBe(true);
  });

  it('cues Zib’s recognition at the queue once the launch banner clears, once per shift', () => {
    const run = new DeepRun(LEVEL11, LEVELS.indexOf(LEVEL11));
    const ctx = {
      pointer: { ...idle }, assets: { get: () => undefined }, audio: { sfx() {} },
      upgrades: new Set<never>(), firstPlay: false, time: 0, reducedMotion: true,
    };
    const opts = { ctx, level: LEVEL11, run, onLocked() {}, onSunrise() {}, onQuit() {} };
    const first = new DeepFlightScene(opts);
    first.sim.place(PILOT_QUEUE.x, PILOT_QUEUE.y, 0);
    first.update(DT);
    // v4 openings: the launch sits beside the queue, so the bubble waits for the banner instead of hiding under it.
    expect(first.bannerT).toBeGreaterThan(0);
    expect(first.queueBarkT).toBe(0);
    for (let i = 0; i < 400 && first.queueBarkT === 0; i++) {
      first.sim.place(PILOT_QUEUE.x, PILOT_QUEUE.y, 0);
      first.update(DT);
    }
    expect(first.bannerT).toBe(0);
    expect(first.queueBarkT).toBeGreaterThan(0);
    const next = new DeepFlightScene(opts);
    for (let i = 0; i < 400; i++) {
      next.sim.place(PILOT_QUEUE.x, PILOT_QUEUE.y, 0);
      next.update(DT);
    }
    expect(next.queueBarkT).toBe(0);
  });

  // No spawn gate, and no free straight line either. A finger held straight at any
  // of the six rings is caught on the way, beyond the opening: the sky-watch on the church tower covers the
  // middle fields (Clive and Matt), the evacuation desk's dog covers the approach to Sylvie.
  it('catches a straight run from the launch to every ring at every tested phase, beyond the opening', () => {
    const { start } = map;
    const opening = new DeepFlightSim(map, new Set(), 0);
    const screen = { x: opening.camX, y: opening.camY };
    for (const entry of map.targets.flatMap(t => t.entries)) {
      for (const delay of BEELINE_DELAYS) {
        const sim = new DeepFlightSim(map, new Set(), delay);
        while (sim.phase === 'fly' && sim.t < delay + 16) sim.update(DT, press(sim, entry));
        const at = `${entry.roomId} from ${delay}s`;
        expect(sim.phase, at).toBe('spotted');
        const { x, y } = sim.saucer;
        expect(Math.hypot(x - start.x, y - start.y), at).toBeGreaterThan(600);
        expect(x >= screen.x && x <= screen.x + 540 && y >= screen.y && y <= screen.y + 960, `${at}: caught on the first screen`).toBe(false);
      }
    }
  });

  it('the naive beeline is caught at every tested phase, beyond the opening', () => {
    const { start } = map;
    for (const delay of BEELINE_DELAYS) {
      const run = runHeadless(map, [], beelineController, LEVEL11.budgetSec, true, delay);
      expect(run.done, `beeline from ${delay}s`).toBe(false);
      const spot = run.spots[0]!;
      expect(spot, `beeline from ${delay}s`).toBeDefined();
      expect(Math.hypot(spot.x - start.x, spot.y - start.y)).toBeGreaterThan(600);
    }
  });

  it('shows no detector ahead of the saucer on the first screen at launch', () => {
    const { start } = map;
    const opening = new DeepFlightSim(map, new Set(), 0);
    const field = new HazardField(map.hazards);
    const lit = new Float64Array(8).fill(1);
    for (let t = 0; t < 12; t += 0.1) {
      field.sample(t);
      for (let x = start.x - 160; x <= start.x + 160; x += 16) {
        for (let y = opening.camY; y <= start.y; y += 16) {
          if (field.detect(x, y, lit) !== -1) throw new Error(`detector ahead of the launch at ${x},${y}, t=${t.toFixed(1)}`);
        }
      }
    }
  });

  it('opens beside the saucer queue with no fixed detector reaching the launch', () => {
    const { start } = map;
    expect(Math.hypot(start.x - PILOT_QUEUE.x, start.y - PILOT_QUEUE.y)).toBeLessThan(265);
    const field = new HazardField(map.hazards);
    for (let t = 0; t < 25; t += 0.05) {
      field.sample(t);
      for (let x = start.x - 60; x <= start.x + 60; x += 10) {
        for (let y = start.y - 60; y <= start.y + 80; y += 10) {
          if (field.detect(x, y, noPorches) !== -1) throw new Error(`launch exposed at ${x},${y}, t=${t.toFixed(2)}`);
        }
      }
    }
    // The projector still lights the parking rows, off to the side of the launch.
    expect(new HazardField([DRIVE_IN_PROJECTOR]).detect(900, 1900, noPorches)).toBe(0);
  });

  // The perimeter used to stay dark at every phase, and every model flight took it (east verge, then
  // Church Lane) past three detectors. The wait pocket, the queue, the pickup pocket, West Farm Road
  // north of the pocket and Church Lane west of the crossing group (the way to Matt and Clive) stay dark.
  it('keeps the wait pocket, queue, pickup, upper west road and west Church Lane dark', () => {
    const field = new HazardField(map.hazards);
    const points: Vec2[] = [TRIPOD_LEG];
    for (let x = 275; x <= 325; x += 5) {
      for (let y = 1275; y <= 1325; y += 5) points.push({ x, y });
    }
    for (let x = 1400; x <= 1520; x += 10) {
      for (let y = 1880; y <= 1940; y += 10) points.push({ x, y });
    }
    for (let x = 85; x <= 185; x += 10) {
      for (let y = 1180; y <= 1280; y += 10) points.push({ x, y });
    }
    for (let x = 195; x <= 315; x += 12) {
      for (let y = 295; y <= 1335; y += 12) points.push({ x, y });
    }
    for (let y = 235; y <= 355; y += 12) {
      for (let x = 255; x <= 1100; x += 15) points.push({ x, y });
    }
    for (let t = 0; t < 50; t += 0.05) {
      field.sample(t);
      for (const p of points) {
        if (field.detect(p.x, p.y, noPorches) !== -1) {
          throw new Error(`safe point exposed at ${p.x},${p.y}, t=${t.toFixed(2)}`);
        }
      }
    }
  }, SIM_BUDGET);

  // The rest of the perimeter is contested, never walled: the east verge (walkers beside the cars, the junction
  // machine's sneeze), West Farm Road south of the pocket and the bottom road (the bottom-road machine, the walkers)
  // and Church Lane's east end (the crossing group). Each lane is lit somewhere, and every point on it is dark at
  // least 60% of the time and never lit for more than 3.5 s in a row, so a waiting saucer always gets its gap.
  it('contests the east verge, lower west road, bottom road and east Church Lane with gaps', () => {
    const field = new HazardField(map.hazards);
    const lanes: Record<string, Vec2[]> = { verge: [], westSouth: [], bottom: [], churchEast: [] };
    for (let x = 1710; x <= 1780; x += 14) for (let y = 300; y <= 2200; y += 15) lanes.verge!.push({ x, y });
    for (let x = 195; x <= 315; x += 12) for (let y = 1347; y <= 2185; y += 12) lanes.westSouth!.push({ x, y });
    for (let x = 255; x <= 1620; x += 15) for (let y = 2150; y <= 2210; y += 15) lanes.bottom!.push({ x, y });
    for (let y = 235; y <= 355; y += 12) for (let x = 1115; x <= 1440; x += 15) lanes.churchEast!.push({ x, y });
    const DT = 0.05;
    const SPAN = 50;
    for (const [lane, pts] of Object.entries(lanes)) {
      const lit = new Float64Array(pts.length);
      const run = new Float64Array(pts.length);
      let longest = 0;
      for (let t = 0; t < SPAN; t += DT) {
        field.sample(t);
        pts.forEach((p, k) => {
          if (field.detect(p.x, p.y, noPorches) === -1) run[k] = 0;
          else {
            lit[k]! += DT;
            run[k]! += DT;
            longest = Math.max(longest, run[k]!);
          }
        });
      }
      expect(Math.max(...lit), `${lane} is contested`).toBeGreaterThan(0);
      expect(Math.max(...lit) / SPAN, `${lane}: darkest-lit point`).toBeLessThanOrEqual(0.4);
      expect(longest, `${lane}: longest lit stretch`).toBeLessThanOrEqual(3.5);
    }
  }, SIM_BUDGET);

  // The sneeze is on the obvious ways out. Going north from the launch (East Service Road and its verge,
  // x 1560-1790) crosses the junction machine's cone, and its back sits inside the dog's bark ring, so no dark slot
  // runs between them. Going west along the screen's foot (the dark strip south of the projector) crosses the
  // bottom-road machine's cone, which spans the whole strip east of x = 1000. Both wind up in amber first and are
  // dark between sneezes.
  it('puts a sick machine across the road north and along the bottom road, with the amber wind-up first', () => {
    const inCone = (h: typeof TRIPOD_SNEEZE, x: number, y: number): boolean => pointInCone(x, y, h.x, h.y, h.base, h.half, h.range);
    for (let x = 1560; x <= 1790; x += 10) {
      let crossed = false;
      for (let y = 1320; y >= 900 && !crossed; y -= 5) crossed = inCone(JUNCTION_SNEEZE, x, y);
      expect(crossed, `north from x = ${x}`).toBe(true);
    }
    const dog = map.hazards.find(h => h.type === 'dog')!;
    expect(dog.type === 'dog' && Math.hypot(JUNCTION_SNEEZE.x - dog.x, JUNCTION_SNEEZE.y - dog.y)).toBeLessThan(dog.type === 'dog' ? dog.rMin : 0);
    // under the projector's reach the strip is 2070-2230 px; at x 1000-1150 the bottom-road cone spans all of it
    for (let x = 1000; x <= 1150; x += 10) {
      for (let y = 2070; y <= 2230; y += 10) expect(inCone(BOTTOM_ROAD_SNEEZE, x, y), `strip ${x},${y}`).toBe(true);
    }
    for (const h of [JUNCTION_SNEEZE, BOTTOM_ROAD_SNEEZE]) {
      expect(h.burst).toEqual(TRIPOD_SNEEZE.burst);
      const field = new HazardField([h]);
      const { period, warning, live } = h.burst;
      field.sample(period - warning / 2);
      expect(field.tell[0]).toBe(1);
      expect(field.on[0]).toBe(0);
      field.sample(period + live / 2);
      expect(field.on[0]).toBe(1);
      field.sample(period + live + 0.5);
      expect(field.on[0]).toBe(0);
    }
  });

  it('shows a warning with no exposure and catches the full-speed cut in its live window, including Hush Drive', () => {
    const ray = TRIPOD_SNEEZE;
    const field = new HazardField([ray]);
    const { period, warning, live } = ray.burst;
    field.sample(period - warning / 2);
    expect(field.tell[0]).toBe(1);
    expect(field.detect(550, 1300, noPorches)).toBe(-1);
    field.sample(period + live / 2);
    expect(field.tell[0]).toBe(0);
    expect(field.detect(550, 1300, noPorches)).toBe(0);
    const bend = SNEEZE_SHORTCUT[1];
    const finish = SNEEZE_SHORTCUT[2];
    const angle = Math.atan2(finish.y - bend.y, finish.x - bend.x);
    const fuseSec = map.fuseSec ?? 1;
    for (const offset of [-28, -21, -14, -7, 0, 7, 14, 21, 28]) {
      const y = bend.y + offset;
      const capX = ray.x - Math.sqrt(ray.range ** 2 - (ray.y - y) ** 2);
      for (const fuse of [fuseSec, fuseSec / 0.8]) {
        let exposure = 0;
        let clearExposure = 0;
        for (let i = 0; i < 1000; i++) {
          const sec = i / 1000 * 1.5;
          const dx = SAUCER.maxSpeed * sec;
          const pastBend = Math.max(0, dx - (bend.x - capX));
          const wx = Math.min(bend.x, capX + dx) + pastBend * Math.cos(angle);
          const wy = y + pastBend * Math.sin(angle);
          field.sample(period + sec);
          if (field.on[0] && pointInCone(wx, wy, ray.x, ray.y, ray.base, ray.half, ray.range)) exposure += 0.0015;
          field.sample(period + live + 0.1 + sec);
          if (field.on[0] && pointInCone(wx, wy, ray.x, ray.y, ray.base, ray.half, ray.range)) clearExposure += 0.0015;
        }
        expect(exposure, `offset ${offset}, fuse ${fuse}`).toBeGreaterThan(fuse);
        expect(clearExposure).toBe(0);
      }
    }
  });

  it('autopilot locks each entry from launch and completes the three-leg map', () => {
    for (const target of map.targets) {
      for (const entry of target.entries) {
        const sim = new DeepFlightSim({ ...map, targets: [{ ...target, entries: [entry] }] }, new Set(), 5);
        const pilot = new FlightAutopilot(sim);
        while (sim.phase === 'fly' && sim.t < 80) sim.update(DT, { ...idle, ...pilot.intent() });
        expect(sim.phase, entry.roomId).toBe('locking');
      }
    }
    const result = runHeadless(map, [], autopilotController(), 80, true);
    expect(result.spots).toEqual([]);
    expect(result.done).toBe(true);
  }, SIM_BUDGET);

  it('files three real room results in a full shift, with and without the west-farm detour', () => {
    const standard = evaluateStars(LEVEL11, PROFILES.bot, 1, playAbduction).runs[0]!;
    expect(standard.stars.slice(0, 2), JSON.stringify(standard)).toEqual([true, true]);
    expect(standard.rooms).toHaveLength(3);
    expect(standard.roomFailures).toEqual([]);
    const detour = evaluateTripodFirst(LEVEL11, PROFILES.bot, 1, playAbduction).runs[0]!;
    expect(detour.stars.slice(0, 2), JSON.stringify(detour)).toEqual([true, true]);
    expect(detour.roomFailures).toEqual([]);
    expect(detour.stars[3]).toBe(true);
  }, SIM_BUDGET);

  it('hands off from the northbound leg detour to the normal pickup and map logic', () => {
    const sim = new DeepFlightSim(map, new Set());
    const pilot = new TripodLegPilot(sim);
    while (!sim.collectible?.collected && sim.phase === 'fly' && sim.t < 40) sim.update(DT, { ...idle, ...pilot.intent() });
    expect(sim.collectible?.collectedId).toBe('tripod_leg');
    expect(sim.spottedBy).toBe(-1);
    const ap = new FlightAutopilot(sim);
    while (sim.phase === 'fly' && sim.t < 75) sim.update(DT, { ...idle, ...ap.intent() });
    expect(sim.phase).toBe('locking');
  }, SIM_BUDGET);
});
