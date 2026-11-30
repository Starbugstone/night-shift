# One engine: merging the tutorial engine into the deep engine

Status: **merged** (2026-11-29). Every unit is done: R1, A1, R2, A2–A4, G1 and F1–F5 (2026-11-28), then F6 (L1/L2 fly
the one engine), F7 (the tutorial flight deleted) and G2 (one level shape) on 2026-11-29. `PENDING_ENGINE` is gone and
`tests/shell-one-engine.test.ts` fails on any second scene, view, simulation, builder or level shape. The tables below
describe the code before the merge.

> "Merge them into one engine and a hard rule to not duplicate engines, add to the existing engine if extra
> elements or gameplay needs something." (user, 2026-11-28)

The first two work orders, L1 (Farmer Doyle) and L2 (Larry's laundry), run on the day-1 engine. Every other level
runs on the v2 "deep" engine, including Birch Lane and the Field Check. Fixes keep landing in only one of them:

- the cream rim was missing in the tutorial rooms (REGRESSIONS A3; fixed by sharing `SolidRims`);
- the route pills in the tutorial flight ignore Zib's bubble (F16, still open);
- the trophy-hunt marker is drawn in both flight views.

This page maps the two engines, then lays out a sequence of small units. Each unit ships to preprod on its own and
leaves both tutorials playing the same for the player. Product questions, where merging would change what the
player sees, are at the end with a recommendation for each.

## The rule and its guard

**One engine per phase.** Each phase of play has one scene, one view, one simulation and one report builder:

| Phase | Scene | View | Simulation | Builders |
|---|---|---|---|---|
| flight | `DeepFlightScene` | `DeepFlightView` | `DeepFlightSim` | |
| room | `createAbductScene` | `DeepAbductView` | `AbductSimulation` | |
| room choice (after a failed or abandoned room) | `DeepChoiceScene` | `DeepChoiceView` | | |
| report | `ReportScene` | `ReportView` | | `deepReport`, `applyDeepRun` |
| level data | | | | `DeepLevelDef` |

A level that needs new gameplay extends that engine with level data or a module the engine calls. It never adds a
scene, view or simulation of its own.

`tests/shell-one-engine.test.ts` enforces the rule (REGRESSIONS E25). It finds the phases in the code itself:

- the `scenes.go('<name>')` routes, with each name mapped to a phase;
- the `Scene` classes and `create…Scene` factories each route builds;
- the `SceneView` classes those scenes build through `ViewSlot`;
- the `…Sim` / `…Simulation` classes those scenes construct;
- the exported functions that return a `ReportModel` or a `RunOutcome`;
- the interfaces that extend `LevelBase`.

The guard places a class that no route builds yet by the phase word in its name (Flight, Abduct, Report, Abort or
Choice). A wrapper is a scene that takes an `inner` scene and runs it: the deep shift clock over a room
(`DeepAbductScene`) or the Field Check clipboard (`FieldCheckAbduction`). A wrapper adds to the one engine and does
not count as a second one.

`PENDING_ENGINE` lists the tutorial modules that still wait, each with the unit below that removes it. The list
only shrinks. The guard fails in four cases:

- a listed module is gone but still listed;
- a module is taken off the list while it still duplicates its phase;
- any new class, factory, scene name or builder gives a phase a second engine;
- a scene name has no phase.

Its mutation checks cover:

- a fake second flight scene file, routed or not;
- an unnamed scene routed to `flight`;
- a second room simulation built by the room scene (an `InteriorSimulation`-style part built by the simulation
  itself is allowed);
- a new scene name, and a second name for a phase;
- a second report builder;
- a stale entry and a removed live entry.

## Engine map (2026-11-28, preprod 46dca75)

"Deep equivalent" says whether the deep engine already does the same thing. Unit is where the plan below merges it.

### Flight

| Tutorial behaviour | Where | Deep equivalent | Unit |
|---|---|---|---|
| Scene, state machine fly / spotted / locking | `src/flight/scene.ts` `FlightScene` | `DeepFlightScene` + `DeepFlightSim` | F6, F7 |
| Steering, bounds, camera follow, lock-on (`steerSaucer`, `LockOn`, `ringUnder`, `RING_R`, `LOCK`, `FLIGHT_HUD.camFrac`) | `src/flight/sim.ts` | same functions; deep-sim imports them | none needed |
| Fuse: any detector fills at one rate, no stacking, `suspicionMultiplier / fuseSec` | `SuspicionMeter` in sim.ts | the same formula inlined in deep-sim | F7 deletes `SuspicionMeter` |
| Spawn shield | none | `SAFE_WINDOW` 1.6 s, 0.4 s on the first spawn | F3 |
| Vehicles: `PathFollower`, turn rate capped at 2.6 rad/s, cone from `ART[key].h × 0.45`, reset to path start on respawn | `scene.ts:173-230`, `sim.ts:240-274` | `CarHazard` with the same path, speed, dwell, cone and sweep fields. It turns exactly π over the dwell, blends corners over 60 px, starts the cone from `CAR_LEN 150 × 0.45`, is a pure function of time, and has a police/patrol role (siren, police lines) | F1 |
| Dogs: pulsing `barkRadius`, bark sfx whenever covered (every 1.0 s) | `scene.ts:351-362` | `DogHazard`, same radius. It barks only when the dog is the first cause (every 0.9 s) | F1 |
| Neon: on/off `neonOn(hazT)`, steering scramble | `scene.ts:287-297` | `NeonHazard`: same scramble, flicker offset `x × 0.001`, billboard art | F1, F2 |
| Power lines: capsule bump, 1.7× reflection, 0.4 s stun | `scene.ts:315-342` | `WireHazard{kind:'power'}`, identical physics. Sparks spawn at `s.y-30`, not at the contact point | F1 |
| Map collectible (slipper flyer, L2) through `pickupCaught` / `PickupLook` | `scene.ts:393-397` | same (F18) | none needed |
| Hunt marker: `huntEntry` (entry ring by room) / `huntPickup` | `src/flight/hunt.ts` | `deepSlot` → ring index; `huntPickup` is shared. The deep branch of `huntEntry` is dead code | F7 |
| Easter eggs `EggCues` | scene.ts | same | none needed |
| SPOTTED: wait for a tap after 0.9 s, then `spotted++` and a full reset to `map.start`. The attempt clock restarts and cars go back to their path starts. The card is `TutorialSpotted` (pyjama witness, generic `spottedCaptions` / `spottedShouts`, "spotted ×n") | `scene.ts:244-251`, `views/tutorial.ts:288-346` | checkpoint respawn. The world and the shift clock keep running and `SPOT_HOLD` 1.35 s is charged. `DeepSpottedView` shows a photo grab, `WitnessView`, and captions and Zib lines keyed by cause. On a one-target shift the checkpoint is the launch | F3 (Q2, Q3) |
| Attempt clock: counts only while flying (not while locking or spotted). `FlightResult.timeSec` is the last attempt | `scene.ts:281` | `DeepRun.elapsed` runs through locking, the `SPOT_HOLD` part of a sighting, rooms and retries | F3 (Q2) |
| First-shift lessons: `tutStep` 0-3 (drag, let go, hold over a ring) while `ctx.tutorial` (first L1 play), at `FLIGHT_HUD.tutY` | `scene.ts:416-421`, `views/tutorial.ts:271-280` | `FLIGHT_LESSONS` in `src/flight/views/progression-hint.ts`, triggered by hazards. No step lessons | F4 |
| Area lessons: L1 `farmVerge` (y 1240-1450, first play) and L2 `wireGap` (y 940-1280), hard-coded y bands keyed by `level2` | `views/tutorial.ts:272` (allowed in `shell-level-branches`) | none (no `wire` lesson, no area trigger) | F4 |
| Zib: `zibLine` events `start`, `cone`, `bark`, `powerline`, `highSus`, `neon`, `nearRing`, `locked`, `respawn`. Fired on every entry with a cooldown of read time + 0.6 s; `FLAVOUR` {nearRing, locked} | `scene.ts:200-214`, `src/levels/humor.ts:17-33` | `deepZibLine`: one line per cause per scene, panic style, cooldown + 0.4 s. `start`, `cone`, `bark`, `powerline`, `highSus` don't exist; deep never says `neon`; `neon` and `locked` have other text | F4 (Q5) |
| Sounds: `bonk`, `bark`, `alert`, `spotted`, `lock_on`, `beam_on`, **`lock_progress`** (each quarter of the lock; tutorial only) | `scene.ts` | all but `lock_progress`. Deep adds sirens, `sunrise`, `porch_light`, `stamp`, etc. | F4 (Q6) |
| Lock animation 0.5 s under reduced motion; quit allowed while locking | `scene.ts:253, 266` | always 0.9 s; quit disabled while locking | F6 (Q8) |
| Ground: `farm` / `town` themes, 260 speckles (seeds 7/11), `SHADOW_OFF` for farm kinds | `views/tutorial.ts:82-85` | theme switch at `views/deep.ts:358-390`; no farm/town case; 600 speckles | F2 |
| Vehicle fallback by kind, warm cone `ConeView('255,230,150', 0.28)` | `views/tutorial.ts` `VehicleView` | `carBody` + default cone with a lead ghost | F2 |
| Dog tells: disc, WOOF, "?" at peak > 0.85, floating "z" | `views/tutorial.ts:209-225` | `BarkTell`: disc, rMax outline, WOOF | F2 |
| Small neon sign | `NeonView(…, false)` | `NeonView(…, true)` billboard | F2 |
| Poles: one per shared wire end, none on a streetlight | `scene.ts:131-141` | `SkyWire` draws a pole at both ends of every span | F2 |
| Route pills `EntryLabels(n, 0)`: rings are the only obstacles (**F16 gap**) | `views/tutorial.ts:112, 233-245` | `EntryLabels` avoid the HUD, Zib's bubble, the collectible and solid lines | F6 closes the gap |
| HUD: quit, `HudFuse` (x 90, w 330), attempt `HudTimer` at x 430, small `FlightBanner(100,70)` for 2.4 s, off-screen `TargetArrow` | `views/tutorial.ts:247-270` | quit, fuse (x 88, w 300), clock from `run.clockText` (stopwatch when `clockMode: 'elapsed'`), `MiniMap`, target chips, `DeliveredBanner`, `WorldFuse`, `CheckpointView`, `DawnBirds`, 3-line banner for 3 s | F6 (Q7) |
| Ambient decor (moths, fireflies, a blowing newspaper) and animal reactions | none | `Ambient` (`src/flight/ambient.ts`), deep only | F6 (Q7) |
| Single ring set: `map.entries: [EntryDef, EntryDef]` around one `map.target` | `FlightMap` in `src/levels/types.ts` | `map.targets: [{ building, entries }]`, 1-3 targets (Birch Bakery and the Field Check already fly one) | F5 |

### Room

The room simulation is already one: `AbductSimulation` runs every room, and a room with `interior` adds an
`InteriorSimulation` part. The tutorial rooms (`farm_window`, `farm_chimney`, `laundry_skylight`,
`laundry_loading`) are single-screen rooms (no `interior`). The duplicate is the view, picked in
`src/abduct/index.ts:51` by `simulation.interior ? DeepAbductView : AbductView`. Merged in A2-A4 (2026-11-28): the
room scene builds `DeepAbductView` for every room, and the view picks the building or the single-screen stage from
`Room.interior`. The "Where" column below is the code before the merge.

| Tutorial behaviour | Where | Deep equivalent | Unit |
|---|---|---|---|
| Single-screen stage: one backdrop bitmap, flue, masonry, hanging-plant suspension, furniture with the shared rim, lamp and fireplace glows, exit glow | `src/abduct/draw.ts` `AbductView` constructor | `BuildingView` + `DeepNight` (multi-room building, camera) | A3, A4 |
| Room-level fixtures: cat (wakes on touch), ceiling fan, moving cart, swinging sign | `Room.cat/fan/cart/sign`, drawn only by `AbductView.hazards()` | interior `Hazard` kinds drawn by `hazardView` | A3 (they stay room data of the one engine) |
| Beam from a fixed emitter: `TutorialBeam` (FillGradient cone), `RoomSaucer` on the ceiling | draw.ts:394-517 | `DeepBeam` follows the chest | A3, A4 |
| Exit frame `TutorialExit` | draw.ts:519 | `DeepExit` + exit tag | A3, A4 |
| Dream bubble and trail, `MUMBLES` sleep talk | draw.ts `sleepEffects` | `SleeperView`, room `mumbles` | A3 |
| HUD: wake meter (14, w 296), room timer (318), restart; prompt at y 909, size 54 | draw.ts `hud()` | `DeepHud`: wake meter, exposure, lessons at y 756, size 49; room timer hidden when the shift clock is shared (`deepShift.sharedTimer`, Birch) | A4 |
| "Point the beam" tip while `ctx.tutorial` (first L1 play) until the first drag | `abduct/index.ts:38-50`, draw.ts:943 | none | A2 |
| Souvenir hint after the first lift (`SOUVENIR_HINT` window); the turn hint waits for it | draw.ts:953, `abduct/index.ts:58` | `RoomLessons` (hazard first encounters) | A2 |
| Gentle rules `TUTORIAL_RULES {wakeFails:false, hard:false}` | `src/core/game.ts:105` | `DEEP_RULES {wakeFails:true, hard:true}`; `FIELD_CHECK_RULES {hard:true, wakeFails:false}` | A1 |
| Shift wrapper | none (the room runs bare) | `DeepAbductScene` (shift clock, sunrise) | F6 |

### Report, progress and save

| Tutorial behaviour | Where | Deep equivalent | Unit |
|---|---|---|---|
| Stars: delivered; **Still asleep** (never woke; spotting ignored); Night owl = flight + room ≤ `parSec` (L1 42 s, L2 48 s); pickup | `computeStars` in `src/levels/progress.ts:39` | `computeDeepStars`: all delivered; **Ghost** (spotted 0, failed rooms 0); Night owl = `elapsed ≤ elapsedParSec` (Birch Bakery) or a budget margin; pickup | R1 (Q1) |
| Pay ×1 | `applyRun` | `DEEP_PAY_MULT` ×2 | R1 (Q1) |
| Best time = flight + room | `applyRun` | `elapsedSec` | R1 |
| Souvenirs and specimens from `AbductResult` | `applyRun` | `run.trophies`, `run.specimens` | R1 |
| Report form: subtitle "Form 27-B/6 · Subject · Via: route"; rows total (fly · beam), bonked, dignity, **snores**, items, pickup, spotted; stamp `delivered`/**`failed`**; Vrell's per-room comment (`vrellComment`: woke, bonks, dignity, slow, clean) | `tutorialReport`, `src/ui/report.ts:74-103` | `deepReport`: shift time, delivered n/total, spotted, failed abductions, bonked, average dignity, items; stamps delivered/sunrise/storm/demolition; `deepComment` | R2 (Q4) |
| Star labels [Delivered, Still asleep, Night owl] | `src/ui/star-labels.ts` | [Delivered, Ghost, Night owl] | R1 |
| Field Check offer: after L2's first delivery, Next opens the Field Check card | `game.ts:511-513` (`toReport`) | none (Field Check is reached from the Birch Bakery memo) | G1 |
| Save record | `LevelProgress` (4 stars, delivered, bestTimeSec, attempts, mapCollectible): **the same for every level**; no field records the kind | same | none (see Save format) |

### Routing, choices and UI

| Tutorial behaviour | Where | Deep equivalent | Unit |
|---|---|---|---|
| `toFlight` → `FlightScene` → `toAbduct` (iris) → `toReport` | `game.ts:447-517` | `toDeepFlight` → `toDeepAbduct` → `toDeepChoice` / `toDeepReport` | G1 |
| `ctx.tutorial = i === 0 && !level1.delivered` | `game.ts:455, 492` | forced false | A2, F4, G1 |
| Abandoned room → `AbortScene`: Retry room, Back to flight (restarts from zero), Work Orders | `src/ui/abort.ts` | `DeepChoiceScene`: Retry, Back to flight (hovering at the ring), Abandon; also handles failed rooms | G1 (Q4) |
| A failed room files a `failed` report. Under `TUTORIAL_RULES` a single-screen room has no failure source, so in play only abandoning reaches a choice | `game.ts:497-499` | `DeepChoiceScene` | G1 |
| Memo `tutorialGoals` ("never wakes up"), par-only times row | `src/ui/memo.ts:236-239` | `deepGoals` (Ghost); the elapsed mode also shows the par only | G2 |
| Work Orders training card (mint stripe, Training tag, L-plate, par label) | `src/ui/workorders.ts:324-401` (`training` flag from the kind) | deadline or par label from `clockMode` | G2 |
| Trophy-room slots read `lv.map.entries` and `lv.human` | `src/ui/trophy-data.ts:191, 310` | `map.targets[].entries` | G2 |
| `levelRooms`, `routeName`, `isDeep` / `isTutorial` | `src/levels/levels.ts:240-325` | the same functions on one shape | G2 |
| Debug hook `workOrders.rings`, `goto('report')` builds a tutorial demo | `game.ts:663-715` | deep rings via `targets` | G1 |

### Tests, e2e and the difficulty evaluator

| Tutorial dependency | Where | After the merge | Unit |
|---|---|---|---|
| **L1/L2 40-attempt evaluation**: one attempt per entry per seed (2 rings × 20 seeds), flown in a real `FlightScene` along fixed `APPROACHES` waypoints with human lag and wobble; SPOTTED tapped after 3.4 s; rooms under `TUTORIAL_RULES`; stars from `computeStars(parSec)`; `tutorialObstacle` recorded | `tests/difficulty/stars.ts:65, 178-269` | the same approaches and attempt count, flown in `DeepFlightScene` | F6 |
| Tier floors `STAR_FLOORS.tutorial`; the tutorial check "casual meets an obstacle on each route" | `tests/difficulty/evaluate.ts:24, 310, 342-349` | tier picked by level data, not `kind` | G2 |
| Deep-only checks: `BANDS[id]`, casual Ghost cap 0.9, "skilled above casual", peak suspicion ≥ 5%, the every-ring direct matrix, `naiveRoomWins(hard)` | `evaluate.ts:297-353` | still skipped for L1/L2, now through the same data field: same coverage, not narrowed | G2 |
| Beeline: `cleanTutorialBeeline` steers a real `FlightScene` at each ring at 0, 2.5, 5, 8 s | `tests/difficulty/beeline.ts:12-36, 90-102` | the same delays through `DeepFlightScene` | F6 |
| e2e: `scripts/tutorial-approaches.cjs` fixtures; `fly()` reads `active.ringPts`, `saucer`, `camX/camY`, `state`; `workOrders` splits on kind | `scripts/e2e-playthrough.cjs:88-124, 540-607`, `tests/shell-e2e-runner.test.ts:45-60` | `active.sim.rings`, `sim.saucer`, `sim.camX/camY`; same fixtures | F6 |
| `scripts/pixi/check-bubbles.mjs` reads `a.level` (tutorial) or `a.opts.level` (deep); `gl-restore.mjs` has `tutorial` and `tutroom` screens; `verify-night-shift/scripts/verify.mjs` reads `active.ringPts` | scripts | one path | F6, A4 |
| Tests that drive `FlightScene` for L1/L2: `flight-spotted-tap`, `flight-pickup-look`, `flight-collectible`, `flight-easter-eggs`, `flight-pill-edges`, `ui-trophies-hunt`, `audio-repeats`, `audio-sound-rules`, `shell-gl-restore-scenes`, `flight-sim` | tests/ | drive the scene the route builds | F6 |
| Tests on `tutorialReport` / `applyRun`: `ui-report-comment-reach`, `ui-report-extras`, `ui-story`, `levels-pickup-star`, `levels-trophies`, `levels-progress*`, `ui-trophies*`, `levels-registries`, `flight-collectible` | tests/ | `deepReport` / `applyDeepRun` | R1, R2 |
| Deep-only guards that would newly see L1/L2 (they filter `isDeep` today): `flight-autopilot`, `levels-spawn-variety` (spawn gate), `flight-ring-lock-window`, `flight-ring-average-entry`, `flight-spot-causes`, `flight-lesson-route`, `flight-hazard-taught`, `flight-pill-*`, `flight-deep-lifecycle`, `levels-difficulty-clock`, `ui-report-seconds`, `ui-copy-continuity` | tests/ | each covers L1/L2 and passes, or keeps today's exemption through the same data field. Coverage never drops | G2 |

## Target shape

L1 and L2 become ordinary level data: one target with two entry rings, an elapsed clock (the Birch Bakery shape:
`clockMode: 'elapsed'`, `budgetSec: Infinity`, `elapsedParSec: 42 / 48`) and a few level fields. Each field
switches on one behaviour in the one engine, so any later level can take any of them. There is no `training: true`
switch and no level-id branch (`tests/shell-level-branches.test.ts`).

```ts
// src/levels/types.ts, added to LevelBase (defaults = today's deep behaviour)
/** Star 2: 'ghost' (no sighting, no failed room) or 'asleep' (no specimen woke). Default 'ghost'. */
secondStar?: 'ghost' | 'asleep';
/** Glorbs multiplier on this level's pay. Default DEEP_PAY_MULT. */
payMult?: number;
/** Room rules. Default DEEP_RULES. */
roomRules?: AbductRules;
/** The report form: 'shift' (deep rows) or 'single' (route subtitle, fly · beam split, snores, Vrell's room comment). */
reportForm?: 'shift' | 'single';
/** What a sighting does: 'checkpoint' (default) or 'restart' (back to the launch, attempt clock to 0). Only if Q2 keeps it. */
onSpotted?: 'checkpoint' | 'restart';
/** Lessons this level teaches (flight steps, map areas, room tips), shown on first play or always as each lesson says. */
lessons?: readonly LessonId[];
/** Work Orders card style. Default from clockMode. */
card?: 'training';
/** Practice offered after the first delivery (the L2 → Field Check hand-off). */
practiceAfter?: 'fieldCheck';

// src/levels/types.ts DeepMap
theme: … | 'farm' | 'town';
/** Rectangles that trigger an area lesson (L1 pickup verge, L2 wire gap): replaces the y bands keyed by level id. */
lessonZones?: readonly { lesson: LessonId; x: number; y: number; w: number; h: number }[];

// src/flight/hazards.ts (defaults keep every deep level as it is)
CarHazard.role: 'police' | 'patrol' | 'driver';   // 'driver': a plain car, no siren, the cone line and generic captions
CarHazard.turnRate?: number;   // rad/s cap on the heading (PathFollower's 2.6), instead of the π-over-dwell turn
CarHazard.noseLen?: number;    // headlight origin ahead of the car centre; default CAR_LEN
NeonHazard.flicker?: number;   // flicker offset in s; default x × 0.001
NeonHazard.billboard?: boolean; // false: the small sign
```

`DeepSummary` gains `woke: number` (finished rooms where the specimen woke), so the Still asleep star comes from
the summary. `DeepRun.finishAbduct` records it.

## Units

The units go in this order, as suggested: report, room, flight, then routing and cleanup. The report goes first
because it is pure data with an oracle. Rooms need no level conversion because the simulation is already shared.
The flight is the largest change, and splitting it lets its data pieces land behind unchanged defaults before the
switch. Routing can only collapse once both phases run on the deep path. One change from a strict phase order: A1
(room rules as level data) comes before R2 because the report's `reportForm` and the room rules are both new
`LevelBase` fields. Landing the field style once keeps the review small.

Every unit:

- keeps `npm run typecheck` and `npm test` green;
- runs the guards its rows in `docs/REGRESSIONS.md` name;
- runs `npm run difficulty:release` for L1 and L2 and gets the **same numbers as the baseline below** (the evaluator
  is deterministic per seed). If a product answer changes a rule, the numbers must stay inside the tutorial floors
  and that unit's report gives before and after;
- takes before and after captures at 375×690 in EN and FR (after the typewriter) of what it touches;
- takes its modules off `PENDING_ENGINE` in the same commit that deletes them.

"Oracle" below means a copy of the old function kept in that unit's test as the reference. It is deleted in the
unit that removes the old code path.

### R1. Stars and pay from level data

**Done (2026-11-28).** See the decision log.

- **Goal:** one star rule for every level.
- **Files:** `src/levels/progress.ts`, `src/levels/types.ts`, `src/levels/levels.ts` (L1/L2 get `secondStar: 'asleep'`,
  `payMult: 1`, `elapsedParSec` = today's `parSec`), `src/levels/run.ts` (`DeepSummary.woke`), `src/ui/star-labels.ts`.
- **Shape:** `computeStars(level, summary)` replaces `computeStars(parSec, …)` and `computeDeepStars`. Add
  `summaryOfAttempt(level, abduct, flight): DeepSummary` (delivered 0/1, `elapsedSec = flight.timeSec + abduct.timeSec`,
  spotted, woke, trophies, specimens, pickup). `applyRun` becomes a two-line adapter over `applyDeepRun`. The star
  labels come from `secondStar`.
- **Parity:** an oracle test compares the old `applyRun` with the new path on L1 and L2 over a grid: delivered or
  not, aborted, woke, time either side of par, pickup or not, spotted. It checks fresh and starred saves with a
  seeded rng. The `RunOutcome` must deep-equal: stars, Glorbs, best time, trophies, specimens, rank, unlocks. Also
  run `levels-progress*`, `levels-pickup-star`, `ui-trophies*`, and the L1/L2 difficulty numbers.
- **Deletes:** the old `computeStars`, `computeDeepStars`, the English `starLabels` duplicate, and the dead `isDeep`
  branches in `applyRun` / `applyDeepRun`.
- **Risk:** low. Keep the level8 Ghost exception (`failedAbductions` ignored) exactly as it is; R1 moves no other
  level's rule.

### A1. Room rules as level data

**Done (2026-11-28).** See the decision log.

- **Goal:** `TUTORIAL_RULES` / `DEEP_RULES` leave `game.ts`.
- **Files:** `src/levels/types.ts`, `src/levels/levels.ts` (`roomRulesOf(level)`), `src/core/game.ts`,
  `tests/difficulty/evaluate.ts` and `stars.ts` (read `roomRulesOf` instead of `kind`).
- **Shape:** `roomRules?: AbductRules` (L1/L2 `{ wakeFails: false, hard: false }`). The Field Check keeps
  `FIELD_CHECK_RULES`.
- **Parity:** the rule objects are equal per room, checked by a test over every level and room. Also run
  `abduct-spawn`, `abduct-tutorial-plain` and the difficulty numbers.
- **Deletes:** both constants in game.ts.
- **Risk:** low.

### R2. One report builder

**Done (2026-11-28).** See the decision log.

- **Goal:** `tutorialReport` and `applyRun` are gone, and `deepReport` writes every report.
- **Files:** `src/ui/report.ts`, `src/levels/run.ts`, `src/core/game.ts` (`toReport` calls `applyDeepRun` and
  `deepReport`), `src/levels/humor.ts` (the comment input takes the summary).
- **Shape:** `deepReport(record: ShiftRecord, outcome)`. `ShiftRecord` is the read-only part of `DeepRun` that the
  builder uses (level, delivered, order, elapsed, spotted, fails, photo, probe readings, trophies), and `DeepRun`
  implements it. Until F6, the tutorial path builds one with `recordOfAttempt(level, abduct, flight)`. The
  `reportForm: 'single'` rows are the training form: route subtitle, fly · beam split (from the record's
  per-leg times), snores, the `failed` stamp, and the `vrellComment` pool through `commentKey`.
- **Parity:** the `ReportModel` from the oracle (old `tutorialReport`) and from the new builder deep-equal for L1
  and L2 over the R1 grid, in EN and FR. Also run `ui-report*`, `ui-story`, `ui-copy-*`, and pixel captures of both
  reports (delivered and failed) at 375×690, EN and FR.
- **Deletes:** `tutorialReport`, `applyRun` (off `PENDING_ENGINE`), and the R1 oracle.
- **Risk:** low.

### A2. Room teaching as lesson data

**Done (2026-11-28).** See the decision log.

- **Goal:** the "point the beam" tip and the souvenir hint become `RoomLessons` entries. `ctx.tutorial` no longer
  reaches the room.
- **Files:** `src/abduct/room-lessons.ts`, `src/abduct/index.ts`, `src/abduct/draw.ts`, `src/abduct/deep-view.ts`,
  `src/levels/levels.ts` (L1 `lessons: ['pointBeam']`, which shows on first play; L1/L2 `'souvenirHint'`), and
  `src/i18n` (existing strings, no new text).
- **Shape:** `RoomLessons.tip(state)` gets the scene's first-drag and first-lift times. Lessons say whether they
  show on first play only. The turn hint's wait (`turnHintWait`) asks `RoomLessons` whether a souvenir hint is
  pending, instead of `simulation.interior`.
- **Parity:** a frame-by-frame tip timeline (which string shows, every 1/60 s) on each tutorial room's autopilot
  route, idle for 20 s and under the casual model, for L1 first play and replay. It must match the old code.
  Also run `abduct-room-lessons`, `abduct-mechanic-taught`, and captures.
- **Deletes:** the `tutorial` field of `AbductViewInput` and the souvenir-hint method in `AbductView`.
- **Risk:** low to medium (the turn-hint wait interplay).

### A3. Single-screen stage components

**Done (2026-11-28).** See the decision log.

- **Goal:** `AbductView`'s tutorial-only pieces become components that the one room view can hold.
- **Files:** new `src/abduct/views/single-screen.ts`: `SingleScreenStage` (backdrop, flue, masonry, suspension,
  furniture with rims, glows), `RoomFixtures` (cat, fan, cart, sign), `EmitterBeam` + `RoomSaucer`, `ExitFrame`,
  `DreamBubble`. `src/abduct/draw.ts` becomes a thin composition.
- **Parity:** pixel-identical captures of the four tutorial rooms on a fixed timeline: spawn, 1 s into the lift,
  first bonk, cat awake, slurp at 0.3. Also run `shell-hot-alloc` (scan the new file), `abduct-solid-rims` (its
  source check follows `wrap(` to the new file, the same rooms), and `shell-gl-restore*` (the beam's FillGradient
  restorer moves with it).
- **Deletes:** nothing yet.
- **Risk:** low.

### A4. One room view

**Done (2026-11-28).** See the decision log.

- **Goal:** `DeepAbductView` draws every room. `AbductView` is deleted and taken off `PENDING_ENGINE`.
- **Files:** `src/abduct/deep-view.ts`, `src/abduct/index.ts` (the `ViewSlot` ternary goes),
  `src/abduct/views/single-screen.ts`, `src/abduct/draw.ts` (only `HumanArt`, `RESTART` and the painters stay, or
  they move to `views/human-art.ts`), `tests/shell-speech-timers.test.ts` (its view list).
- **Shape:** the view picks a stage from room data. A room with `interior` gets `BuildingView` + `DeepNight` +
  room-to-room navigation. A room without it gets `SingleScreenStage` + `RoomFixtures` + `EmitterBeam`. The camera
  is `sim.screenOrigin`, already the origin for a single-screen room. The shared effects take their style
  (`SpeechBubble(deep)`, `WakeBurst`, `SnoreView`, `Reticle`) from the stage. `DeepHud` takes a layout: single
  (wake meter + room timer + restart, prompt at 909) or building.
- **Deliberate non-change:** the four tutorial rooms are **not** turned into one-room `interior` buildings. That
  would change their physics: walls, the 5 px prop inset, the beam column, the wake noise path and the autopilot
  checkpoints. It would move the difficulty numbers and the e2e approaches. A single-screen room stays a room
  layout of the one engine.
- **Parity:** the A3 timeline captures match the A3 images (anti-aliasing tolerance only). Three interior rooms
  are pixel-identical before and after. Also run `abduct-*`, `shell-hot-alloc`, `shell-gl-restore-scenes`,
  `audio-repeats`, the room-only e2e (`ONLY=probe ROOM=farm_window` and the other three), and
  `scripts/pixi/gl-restore.mjs` (its `tutroom` screen).
- **Risk:** medium. It is the largest view file, and `DeepAbductView` assumes `sim.interior!` in many places; every
  one of them goes through the stage.

### F1. Tutorial hazards as hazard data

**Done (2026-11-28).** See the decision log. Not as planned: the car matches to one frame per stop, not 1e-9, and
there is no `hazardsOf` converter (F5 writes the hazards as deep data and derives the tutorial map the other way).

- **Goal:** the tutorial's vehicles, dogs, neon signs and power lines run in `HazardField`, with the same motion.
- **Files:** `src/flight/hazards.ts`, `src/flight/deep-sim.ts`, `src/levels/levels.ts` (a converter
  `hazardsOf(map: FlightMap)`, used only by tests in this unit).
- **Shape:** `CarHazard.turnRate` and `noseLen`, role `'driver'`, and `NeonHazard.flicker` (see Target shape). The
  defaults keep every deep level as it is. A dog's bark plays whenever a dog covers the saucer, not only when the dog
  is the first cause. This is a general fix, checked by `audio-repeats` on every level.
- **Parity:** an oracle test samples the old `FlightScene` vehicles (position, heading, cone), dog radius and neon
  state, against `HazardField` built from `hazardsOf`, every frame for 120 s on L1 and L2. They must be equal to
  1e-9. Run it from a cold start and, if Q2 keeps `restart`, after a sighting. Also check that every deep level's
  field is unchanged (a frame hash per level for 60 s), and run `flight-hazards`, `flight-spot-causes` (`driver`
  needs captions in EN and FR: new strings under a `// engine merge` anchor).
- **Deletes:** nothing yet.
- **Risk:** medium (the turn-rate maths).

### F2. Farm and town on the deep map

**Done (2026-11-28).** See the decision log. The pole list: no deep map has a wire end on a streetlight, so "none on
a streetlight" is live for every map and changes none. Shared ends (L3 ×3, L4 ×2, L5 ×1) drew their pole twice in the
same place until the user's OK on 2026-11-29; since G2 each is drawn once (`wirePoles`).

- **Goal:** the deep view can draw the tutorial maps.
- **Files:** `src/flight/views/deep.ts`, `src/flight/views/hazards.ts`, `src/flight/views/sky.ts`,
  `src/flight/views/detectors.ts`, `src/levels/types.ts`.
- **Shape:** `theme: 'farm' | 'town'` with their ground art, shadow offsets and speckle seed and count, in a theme
  table rather than a switch. The vehicle fallback is drawn by car key. The small neon sign is
  `billboard: false`. The dog tell gains the "?" and "z" labels as a `BarkTell` option. The pole rule ("one pole
  per shared end, none on a streetlight") applies to every map. F2 first lists the deep maps with a wire end on a
  streetlight or a shared end (not checked yet); if there are any, their before/after captures go in the F2 report
  and the rule waits for the user's OK.
- **Parity:** static captures of L1 and L2 with hazards frozen at t = 0, 5 and 10 s: the map layers through
  `DeepFlightView` against `TutorialFlightView`, pixel-identical outside the HUD. Also run `flight-roads` and
  `shell-hot-alloc`.
- **Deletes:** nothing yet.
- **Risk:** low to medium.

### F3. Sightings (waits on Q2 and Q3)

**Done (2026-11-28)** with Q2 = adopt and Q3 = adopt. See the decision log and "Par re-measure" under Baseline.

- **If Q2 = keep restart:** `onSpotted: 'restart'` makes `DeepRun.restartAttempt()` respawn at `map.start` with no
  shield, set the attempt clock to 0 and restart the cars (`HazardField.restartCars(t)` gives each car a path epoch).
  The `SPOT_HOLD` charge is skipped. The run keeps the attempt time for the report and the Night owl star.
- **If Q2 = adopt:** nothing to build. On a one-target shift the checkpoint is the launch. L1/L2 pars are measured
  again so that the casual and skilled Night owl rates stay inside the tutorial floors.
- **Spotted card (Q3):** keep `TutorialSpotted` as a card style, or adopt `DeepSpottedView` with a farm `driver`
  witness.
- **Parity:** `flight-spotted-tap`, the F1 oracle after a sighting, and the difficulty numbers (exactly equal if
  kept, inside the floors if adopted).
- **Risk:** medium if kept, low if adopted.

### F4. Flight teaching and voice as data

**Done (2026-11-28).** See the decision log. The lock tick is off on deep levels behind one flag
(`LOCK_TICK_EVERYWHERE` in src/flight/deep-scene.ts) until the user approves review/engine-merge/f4/lock-tick.mp3.

- **Goal:** the step lessons, the area lessons, Zib's tutorial lines and the lock tick live in the deep engine.
- **Files:** `src/flight/views/progression-hint.ts` (`FLIGHT_LESSONS`), `src/flight/deep-scene.ts`,
  `src/levels/humor.ts`, `src/i18n/en.ts` + `fr.ts` (moved strings, same text), `src/levels/levels.ts`
  (`lessons`, `lessonZones`).
- **Shape:**
  - Lessons `drag`, `letGo`, `hold`, shown on the level's first play. They are driven by drag distance, release
    and lock progress, as `tutStep` is now.
  - Area lessons `farmVerge` and `wireGap` come from `map.lessonZones` rectangles. This removes the `level2`
    literal in `views/tutorial.ts` (`shell-level-branches` ALLOWED shrinks by 2).
  - Zib events `start`, `cone`, `bark`, `powerline`, `highSus`, `neon` and the cadence follow Q5.
  - The lock tick follows Q6.
- **Parity:** a per-frame timeline of the prompt and Zib's text along each e2e approach and the casual model, for
  L1 first play and replay, against the old scene. Also run `shell-speech-timers`, `readSeconds`, `ui-copy-*`,
  `ui-i18n`, `flight-hazard-taught` and `audio-repeats`.
- **Risk:** medium (cadence).

### F5. L1 and L2 as deep-map data

**Done (2026-11-28).** See the decision log. The data is in src/levels/training.ts; a training level carries both
forms (`map`, the derived `FlightMap`, and `shift`, its `DeepLevelDef`) until G2.

- **Goal:** one source of level data. L1 and L2 are written as `DeepMap` data (one target, two entries, hazards,
  `theme`, `lessonZones`). The old `FlightMap` is derived from it, so both engines fly the same data during the
  switch.
- **Files:** `src/levels/levels.ts`, and a derivation `flightMapOf(level)` used only by `FlightScene` until F7.
- **Shape:** `targets: [{ human, short, building: <the old target prop>, entries: [window, chimney] }]`,
  `clockMode: 'elapsed'`, `budgetSec: Infinity`, `elapsedParSec`, `hours` (cosmetic, unused by the elapsed clock).
  The levels keep `kind: 'tutorial'` until G2.
- **Parity:** `flightMapOf(level)` deep-equals today's `FlightMap` literal, compared with a frozen JSON in the test.
  Also run `levels-layout`, `flight-sim`, `flight-roads` and `levels-spawn-variety` (zones unchanged).
- **Risk:** low.

### F6. The switch: L1 and L2 fly the deep engine

**Done (2026-11-29).** See the decision log.

- **Goal:** `toFlight` builds a `DeepRun` + `DeepFlightScene` for every level, and L1/L2 rooms run inside
  `DeepAbductScene`.
- **Files:** `src/core/game.ts`, `src/flight/deep-scene.ts` (data hooks only), `src/ui/deep-abduct.ts` (the shared
  shift timer from data, `sharedTimer` from `clockMode`/`reportForm` rather than the Birch ids),
  `tests/difficulty/stars.ts` and `beeline.ts` (fly `DeepFlightScene` along `APPROACHES`), `scripts/e2e-playthrough.cjs`
  and the verify skill (read `active.sim.rings`, `sim.saucer`, `sim.camX/camY`), `scripts/pixi/check-bubbles.mjs`,
  `scripts/pixi/gl-restore.mjs`, and the tests that drive `FlightScene` (map table above).
- **Effects:**
  - The route pills in L1/L2 now avoid Zib's bubble, the HUD and solid lines. This closes the F16 gap.
  - The hunt marker on L1/L2 comes from `deepSlot`.
  - The HUD and ambient follow Q7.
  - The lock timing and quit follow Q8.
- **Parity:**
  - The L1/L2 `difficulty:release` numbers equal the baseline (or the agreed change).
  - The full e2e run plays all four tutorial rings and every other order.
  - Captures at 375×690 in EN and FR: the launch with the banner, mid-flight near each hazard, SPOTTED, the lock,
    the room and the report, before and after.
  - Run `flight-pill-*` (now covering L1/L2), `ui-trophies-hunt`, `flight-pickup-look`, `audio-*`, `shell-gl-restore*`
    and `node scripts/pixi/check-bubbles.mjs <e2e build URL>`.
- **Risk:** high (this is the user-visible switch). Ship it alone, with the captures in the report.

#### What F6 flips (written at the end of F5)

Everything below is ready and tested headless; F6 is the routing, the evaluator and the scripts.

1. **`src/core/game.ts` `toFlight`.** For a training level, build `new DeepRun(shiftOf(level), i)` (`shiftOf` in
   src/levels/training.ts) and go through `toDeepFlight`, as deep levels do. Set
   `ctx.tutorial = !save.levels[level.id].delivered` when the level has `flightLessons` or a `firstPlay` lesson zone
   (today `toDeepFlight` forces it false; `DeepFlightScene.firstPlay` reads it). The room then runs inside
   `DeepAbductScene` (`toDeepAbduct`), an abandoned room opens `DeepChoiceScene`, and `toDeepReport` files the report:
   `deepReport(run, outcome)` already writes the training form from `reportForm: 'single'` (R2). `toReport`'s
   Field Check hand-off after L2's first delivery moves to `toDeepReport` (or waits for G1's `practiceAfter`).
2. **`src/ui/deep-abduct.ts`.** `deepShift.sharedTimer` reads the Birch ids; make it `clockMode === 'elapsed'` so the
   training rooms show the one stopwatch (A4 decides the room HUD layout).
3. **Evaluator.** In tests/difficulty/stars.ts, `evaluateStars` calls `trainingShiftAttempt` (already there, same
   hands and seeds) instead of `tutorialAttempt`; in tests/difficulty/beeline.ts, `cleanTutorialBeeline` flies
   `runHeadless(shiftOf(level).map, …)` with `steerTo` like the deep matrix. Expected numbers: "Par re-measure" below.
   tests/levels-training-switch.test.ts and tests/levels-training-data.test.ts already hold both.
4. **Pars.** The user added 1 s to each (2026-11-29): 43 s and 49 s, so the same play earns the same Night owl (the
   clock now runs through the 0.9 s lock). At 20 seeds every Night owl count equals the tutorial flight's.
5. **Scripts.** scripts/e2e-playthrough.cjs `fly()` and the verify skill read `active.sim.rings`, `sim.saucer`,
   `sim.camX/camY` and `active.state` for every level; `workOrders[].rings` stays. scripts/pixi/check-bubbles.mjs reads
   `a.opts.level`; scripts/pixi/gl-restore.mjs drops its `tutorial` screen.
6. **Tests that drive `FlightScene` for L1/L2** (map table above) drive `DeepFlightScene` over `shiftOf(level)`:
   tests/training-flight-harness.ts `flyDeep` is that driver.
7. **Q8, contact-point sparks (every level).** In `DeepFlightScene.update`, the bump stars and sparks spawn at
   `s.x, s.y - 30`; move them to the contact point (`stepFlight` knows the hit normal: add it to `FlightState`). This is
   the one F1–F5 item left out on purpose, because it changes what deep levels show.
8. **Q6, the lock tick on every level.** Done: the user approved it (2026-11-29); `LOCK_TICK_EVERYWHERE = true`.
9. **What the player will see change on L1/L2** (captures go with the F6 report, Q7; a first look, tutorial flight
   beside the one engine in EN and FR, is in review/engine-merge/f/preview-f6/, made by swapping the two levels for
   their deep forms in the page at run time): the deep HUD (stopwatch,
   minimap, target chip, three-line dispatch banner with the specimen's name), ambient decor, the deep night wash
   (0.30 instead of 0.26), the deep cone look with its amber lead edge, Zib's opener after the banner instead of at
   0.6 s, the photo card with the driver or dog witness, and a respawn under the spawn shield instead of a restart.
#### How to run the F6 parity check

The harness is `tests/flight-tutorial-parity.ts`. Its test is `tests/flight-tutorial-parity.test.ts`. The golden is
`tests/fixtures/flight-tutorial-parity.json.gz`, recorded from `FlightScene` at preprod 4dd9bcc.

**What it records.** The harness flies fixed pointer scripts on L1 and L2 at 60 fps through a `ParityEngine`
adapter. For each level it records:

- the launch, the rings, the pickup, and the hunt marker for each hunted thing;
- every car (position, heading, cone origin, angle, half-angle, range), dog radius and neon state, every 0.25 s
  for 60 s from a cold start;
- these scripts:
  - a straight hold at each ring at 0, 2.5, 5 and 8 s;
  - three thumb-held straight lines;
  - each e2e approach, on a repeat play, on L1's first play and under reduced motion;
  - a sighting on the dog, then the tap and the route;
  - quit while locking;
  - the L2 pickup detour;
  - a hunt run for each ring and for the town pickup.

  For each script it records:
  - the saucer and fuse every 0.25 s;
  - each sighting and bump, with the centre of the fresh bump stars;
  - the frame the pickup is caught;
  - the lock timing: the first frame over the ring, the frame the lock fills, and the frame `onLocked` fires;
  - the flight time and every sound;
  - the lesson prompt and Zib's line on screen each frame. The real view is synced headless and its text is read
    back as i18n keys. The text scripts run again in French.

**The allowed differences** are `ALLOWED_DIFFS` in the harness: one entry per pick with its scope, rule and reason
(Q2 after a sighting, Q2 attempt clock, Q3 card, Q5 Zib cadence, Q6 lock tick, Q7 HUD, Q8 reduced-motion lock, Q8
quit while locking). Everything else fails. The tolerance is half a pixel, 0.01 fuse and one frame; it covers
rounding and update order, not behaviour. Adding an entry needs the user's OK, as narrowing a guard does.
Larry's own opener is still the L2 start event. Q5 compares the event even when L2 uses a different wording key.

**F6 steps:**

1. Write a `ParityEngine` for `DeepRun` + `DeepFlightScene` next to `LEGACY_ENGINE`, and point `PARITY_ENGINE` at it.
   The adapter maps the deep state onto `ParityFlight`. It must read the hazards from the same objects the deep
   detectors use, not recompute them.
2. Run `npx vitest run tests/flight-tutorial-parity.test.ts`. Each line of a failure names the level, the script, the
   frame and the before → after value. Fix the engine or the level data. Never record the golden again to make it
   pass. `PARITY_RECORD=1` refuses to record from any engine but `LEGACY_ENGINE`.
3. Fly the browser baseline again on the F6 build:
   `REPO=$PWD BASE=<build URL> OUT=review/engine-merge/f6-after node review/engine-merge/f6-baseline/trace-captures.cjs`.
   The script reads `active.sim` when the tutorial fields are gone. Put its captures beside
   `review/engine-merge/f6-baseline/captures/` in the F6 report.
4. Run `BASE=<build URL> ONLY=tutorial node scripts/e2e-playthrough.cjs` and
   `DIFFICULTY_LEVELS=level1,level2 npm run difficulty:subset` (the release gate takes no subset). Compare them with `f6-baseline/e2e/` and
   `f6-baseline/difficulty/summary.md`. Under Q2 the Night owl rates may move, but they must stay inside the tutorial
   floors.
5. F7 deletes `LEGACY_ENGINE` with `FlightScene`. The golden and the deep adapter stay until G2.

Proof that it catches a change (2026-11-28): L1's window ring moved by 10 px fails with 26 violations (the ring, the hunt mark,
every window sighting, lock and trace). L1's dog period changed from 3.2 to 3.25 s fails with 201 (every dog sample from 0.5 s, and every sighting, trace and sound that follows from them). Logs are in
`review/engine-merge/f6-baseline/mutation/`.

### F7. Delete the tutorial flight

**Done (2026-11-29).** See the decision log. Not as planned: `flightMapOf` went with G2 (the tutorial level shape still
read it until then).

- **Files:** delete `src/flight/scene.ts` and `src/flight/views/tutorial.ts`. In `src/flight/sim.ts`, keep only the
  shared primitives (steering, `LockOn`, `ringUnder`, constants) and delete `SuspicionMeter`, `PathFollower` and
  the tutorial vehicle runtime once no caller is left. Delete `huntEntry` from `src/flight/hunt.ts`, and
  `flightMapOf` and the F1/F4 oracles.
- **Effects:** `FlightScene` and `TutorialFlightView` come off `PENDING_ENGINE`; `shell-level-branches` loses the
  `flight/views/tutorial.ts` entry.
- **Parity:** the suite, the e2e run, and the F6 captures again.
- **Risk:** low.

### G1. Routing and the room choice

- **Goal:** one route per phase in `game.ts`.
- **Files:** `src/core/game.ts`, `src/ui/abort.ts` (deleted), `src/ui/deep-choice.ts`, `src/levels/levels.ts`
  (`practiceAfter: 'fieldCheck'` on L2).
- **Shape:**
  - `toFlight`, `toAbduct`, `toReport` and `toAbortChoice` fold into `toDeepFlight`, `toDeepAbduct`,
    `toDeepChoice` and `toDeepReport`.
  - The report's Next on a first delivery of a level with `practiceAfter` opens the Field Check card. Season flow
    (`continueIndex`) is unchanged.
  - `ctx.tutorial` becomes `ctx.firstPlay`, set from `!save.levels[id].delivered` for any level with first-play
    lessons.
  - The debug hook's `goto('report')` demo and `workOrders.rings` use the deep path.
  - The scene name `abort` and `AbortScene`/`AbortView` go (Q4).
- **Parity:**
  - `levels-season-flow` in every era order.
  - `shell-e2e-runner`, the full e2e run, and a Field Check hand-off test (L2 first delivery → card → memo).
  - Captures of the choice card for a tutorial room in EN and FR.
- **Risk:** medium (season flow and the Field Check hand-off).
- **Done (2026-11-28).** `AbortScene`, `AbortView`, src/ui/abort.ts, the `abort` scene name and the `abort` strings are
  gone (`PENDING_ENGINE` 7 → 4). A failed or abandoned L1/L2 room opens `DeepChoiceScene` through the one `toChoice`
  route that `toDeepChoice` also takes. The card reads a `ChoiceRecord`, the read-only part of `DeepRun`;
  `choiceOfAttempt(level, abduct, flight)` builds one for the L1/L2 scenes until F6, and `shiftTargets(level)` names the
  one training specimen until F5. Retry runs the room again on the same flight. Back to flight builds `FlightScene`
  with `resume`: hovering at that ring, the attempt's flight clock, sightings and town pickup kept (a sighting still
  restarts from the launch until F6). Abandon goes to Work Orders. Nothing is saved, as before. `practiceAfter:
  'fieldCheck'` on L2 replaces the `level2` check in `toReport`; `toDeepReport` reads the same field, so any level can
  offer the practice. Debug: `goto('choice', <level or room>)` replaces `goto('abort')`.
  - Not done here, waiting on F6: `toFlight`, `toAbduct` and `toReport` still route the L1/L2 scenes (they fly outside
    a `DeepRun`), `ctx.tutorial` keeps its name (A2 and F4 own its readers), and the debug hook's `workOrders.rings`
    and `goto('report')` demo still read the tutorial map.

### G2. One level shape

**Done (2026-11-29).** See the decision log.

- **Goal:** `TutorialLevelDef`, `FlightMap` and the `kind` discriminant go. Every level is a `DeepLevelDef`.
  `PENDING_ENGINE` is empty.
- **Files:** `src/levels/types.ts`, `src/levels/levels.ts` (`isDeep`, `isTutorial`, `levelRooms`, `routeName`),
  `src/ui/memo.ts` (goals from `secondStar`), `src/ui/workorders.ts` (card from `card`), `src/ui/trophy-data.ts`,
  `src/levels/progress.ts` (`backfillSpecimens`), `tests/difficulty/evaluate.ts` (tier from data), and every test
  that filters `isDeep`.
- **Guards that newly see L1/L2:** each one either passes on L1/L2, or keeps today's exemption through a named data
  field (for example the evaluator's training tier: no `BANDS` entry, no Ghost cap, no peak-suspicion floor, no
  direct matrix). The level set each guard covers stays the same or grows. A test that needs fewer levels needs the
  user's OK (REGRESSIONS P1). Expected passes: `flight-ring-*` (the tutorial rings are clear by design),
  `levels-spawn-variety` (zones already counted), `flight-pill-*` (after F6). Expected work: `flight-autopilot`
  (one target, two rings: the planner must handle a one-target shift, as Birch Bakery already does),
  `flight-spot-causes` (`driver`, `dog`), `flight-deep-lifecycle` (an elapsed clock has no deadline warning).
- **Parity:** the whole suite, `difficulty:release` (every level), the e2e run, and the save-shape tests.
- **Risk:** medium (breadth). Split it per guard if it grows.

## Save format

None changes. Every level already stores the same `LevelProgress` (4 star slots, `delivered`, `bestTimeSec`,
`attempts`, `mapCollectible`) under its id, and no field records the engine or the kind
(`src/levels/save.ts:36-44`). The only level-specific migration (`fieldCheckSeen` from an old dispatch save and
`level2.delivered`) reads `delivered` only. With the parity answers, star slot 1 still means Still asleep and
`bestTimeSec` still means flight + room on L1/L2.

If Q1 or Q2 change a rule, existing saves stay valid without a migration. Earned stars are kept (a star is never
taken away), and a best time only ever improves. The trophy, specimen and Glorbs records do not depend on the
engine.

## Baseline (parity numbers)

`DIFFICULTY_LEVELS=level1,level2 npm run difficulty:release`, 20 seeds, preprod 46dca75. Each unit compares
against these. To rerun it now, use `DIFFICULTY_LEVELS=level1,level2 npm run difficulty:subset`: since 2026-11-29
`difficulty:release` is the gate and clears `DIFFICULTY_LEVELS`.

| Level | Profile | Delivered | Still asleep | Night owl | Spotted attempts | Naive flight stopped | Casual median par used |
|---|---|---|---|---|---|---|---|
| L1 | skilled | 40/40 | 40/40 | 40/40 | 0 | 4/4 | 87% |
| L1 | casual | 40/40 | 40/40 | 40/40 | 0 | | |
| L2 | skilled | 40/40 | 40/40 | 37/40 | 0 | 4/4 | 83% |
| L2 | casual | 40/40 | 40/40 | 39/40 | 0 | | |

Souvenirs taken home: 20/20 on every route (`farm_window`, `farm_chimney`, `laundry_skylight`, `laundry_loading`,
and the Field Check room surveyed with L2). Both levels in band; 147 s wall time.

### Par re-measure (F3, Q2 = adopt)

`VITE_TRAINING_SEEDS=20 npx vitest run tests/levels-training-switch.test.ts`: the evaluator's own attempts (same
hands, seeds and rooms), on the tutorial flight and on the one engine, 40 attempts per cell, pars unchanged.

| Level | Profile | Delivered | Still asleep | Night owl | Spotted attempts | Median s | Median par used |
|---|---|---|---|---|---|---|---|
| L1 | skilled | 40 → 40 | 40 → 40 | 40 → 40 | 0 → 0 | 34.7 → 35.7 | 83% → 85% |
| L1 | casual | 40 → 40 | 40 → 40 | 40 → 40 | 0 → 0 | 36.9 → 37.8 | 88% → 90% |
| L2 | skilled | 40 → 40 | 40 → 40 | 37 → 36 | 0 → 0 | 37.2 → 38.1 | 78% → 79% |
| L2 | casual | 40 → 40 | 40 → 40 | 39 → 39 | 0 → 0 | 39.6 → 40.5 | 83% → 84% |

The one engine reads about 0.9 s longer for the same play: its shift clock runs through the lock. Every star stays
far inside the training floors (Night owl: skilled ≥ 2/3, casual ≥ 1/2), so the pars could stay at 42 s and 48 s; the user
added a second to each instead (43 s, 49 s, 2026-11-29), which gives back exactly the tutorial flight's Night owl counts. The
flight itself is the same: on every safe approach the saucer's path, the fuse and the lock frame are identical frame
for frame, and all 16 straight holds are caught on the same frame (tests/levels-training-data.test.ts).

## Product questions

Each "keep" answer means a parity field is built. Each "adopt" answer means the deep behaviour is used and the field
is never built. Until the user answers, units build parity.

Q1. **Star 2 and pay on L1/L2.** Keep "Still asleep" and ×1 pay, or adopt Ghost and ×2? *Pick: keep.* The rooms
teach waking, Ghost before the player has met a checkpoint is harsh, existing saves keep their meaning, and the
economy (and its reversible shop) stays balanced.

Q2. **After SPOTTED on L1/L2.** Keep the full restart (back to the launch, cars reset, the clock to 0), or adopt
the deep respawn (the launch is the checkpoint, a 1.6 s shield, the world and clock keep running)? *Pick: adopt.*
It is one sighting rule for every level, it is kinder (the shield), and it removes the car-epoch code. The cost is
that a sighting now costs Night owl time, so L1/L2 pars are measured again to keep the star rates in the tutorial
floors.

Q3. **The spotted card.** Keep the pyjama-witness training card, or adopt the deep photo card with cause captions
and a farm-driver witness? *Pick: adopt.* It is one card, the photo joke carries over to every later level, and the
captions are already written per cause.

Q4. **The training report and the room choice.** Keep the single-specimen form (route subtitle, fly · beam,
snores, Vrell's room comments) and adopt the deep choice card for an abandoned room (Retry, Back to flight at the
ring, Abandon instead of a restart from zero)? *Pick: keep the form, adopt the choice card.* The form teaches what
the room counted. The choice card offers the same three choices, and "back to flight" at the ring is kinder.

Q5. **Zib in the tutorial flight.** Keep the tutorial lines and their cadence (every entry, with a cooldown), or
the deep cadence (one line per cause per scene) with the tutorial wording on those causes? *Pick: the deep cadence
with the tutorial wording.* Today the tutorial repeats "Headlights!" on every brush with a cone. The first
encounter is what teaches.

Q6. **The lock tick (`lock_progress`).** Today only L1/L2 tick as the lock fills. Play it on every level, or drop
it? *Pick: every level.* It pairs with the segmented mint lock ring of the one pickup presentation. An mp3
preview goes to the user before it ships (sound preferences). *Approved 2026-11-29: it ticks on every level.*

Q7. **The flight HUD and decor.** Keep the bare training HUD (fuse, timer, small banner, an arrow to the target),
or adopt the deep HUD exactly as Birch Bakery ships it for one target and an elapsed clock (its stopwatch, minimap,
target chip and dispatch banner), plus ambient decor and animal reactions? *Pick: adopt.* Birch Bakery is the accepted
one-target look, decor stays vivid, and the F16 pill fix comes with it. Captures of the L1 launch before and after
go to the user with the F6 report.

Q8. **Small feel differences.**
- Under reduced motion, the lock takes 0.5 s on L1/L2 and 0.9 s elsewhere.
- Quit works while locking on L1/L2.
- On L1/L2, bump sparks spawn at the contact point.
*Pick: adopt the deep behaviour, but keep the contact-point sparks, as a fix for every level.*

## Work running in parallel (2026-11-28)

These agents are expected to land on preprod before implementation starts. Each unit re-reads the files it touches
right before editing.

- **Fable's trophy-hunt marker** (`src/flight/hunt.ts`, `views/deep.ts`, `views/tutorial.ts`). F6 checks that L1/L2
  show the deep copy (`ui-trophies-hunt` drives the routed scene), and F7 deletes the tutorial copy.
- **Ambient animal reactions** (`src/flight/ambient.ts`, `views/ambient.ts`). Under Q7 = adopt, F6 inherits them on
  L1/L2. Under keep, `ambient: false` becomes a map field.
- **Options and helpers, Saucer Bay cosmetics** (`src/ui/upgrades.ts`, `src/flight/views/craft.ts`,
  `src/levels/save.ts`). The saucer view is shared by both flight views, so there is no conflict. No unit here
  edits `save.ts`.

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-28 | One engine per phase, guarded by `tests/shell-one-engine.test.ts` with `PENDING_ENGINE` | User's hard rule. The guard reads the routes, scenes, views and simulations from the code, so a new duplicate fails without anyone updating a list |
| 2026-11-28 | Wrappers (`DeepAbductScene`, `FieldCheckAbduction`) are not engines | They compose the one room engine (a shift clock, the clipboard) and run its `update` |
| 2026-11-28 | The room simulation is already one; the merge is the view (A3-A4) | `AbductSimulation` runs every room; a single-screen room is room data |
| 2026-11-28 | Tutorial rooms stay single-screen, not one-room buildings | Converting them changes physics, difficulty numbers and e2e approaches |
| 2026-11-28 | Behaviours as separate level fields, not one `training` switch | Any later level can take one; nothing branches on a level id |
| 2026-11-28 | Parity first, product convergence by answer | Each unit can ship to preprod without the player noticing; changes the player would see wait for the user |
| 2026-11-28 | User answered the product questions: "go with your picks" for Q1–Q8 | L1/L2 keep Still asleep and ×1 pay (Q1) and the training report (Q4); they take the deep respawn with re-measured pars (Q2), the deep photo card with a farm witness (Q3), the deep choice card when a room is abandoned (Q4), the deep Zib cadence with tutorial wording (Q5), the lock tick on every level after an mp3 preview (Q6), the deep HUD with ambient decor and animals (Q7), and deep lock and quit with contact-point sparks everywhere (Q8) |
| 2026-11-28 | **R1 done.** One star rule: `computeStars(level, summary)` replaces `computeStars(parSec, …)` and `computeDeepStars`; `applyDeepRun` pays `level.payMult ?? DEEP_PAY_MULT`. L1/L2 carry `secondStar: 'asleep'`, `payMult: 1` and `elapsedParSec` 42 / 48 (`TutorialLevelDef.parSec` is renamed, and `elapsedParSec` moves to `LevelBase`). `DeepSummary.woke` (optional, default 0) counts delivered specimens that woke, so only the delivering attempt decides Still asleep, as before. `summaryOfAttempt(level, abduct, flight)` turns one L1/L2 attempt into a summary until F6. The star labels come from `secondStar` and the target count; the English `starLabels` copy in progress.ts is gone. `deepPar` takes any level | Parity: 1296 attempts (L1/L2, both rooms, clean/souvenir/messy/woke/failed/aborted, under/on/over par, no/right/wrong pickup, 0/1/3 sightings, fresh and starred save, seeded probe rolls) give a `RunOutcome` deep-equal to the old `applyRun` at 25632f8. Star labels are unchanged on every level, EN and FR. The level8 Ghost exception is kept as it was |
| 2026-11-28 | **A1 done.** `roomRules` on `LevelBase`; `roomRulesOf(level)` and `DEEP_RULES` live in src/levels/levels.ts; game.ts has no rule table. L1/L2 take `{ wakeFails: false, hard: false }`; the Field Check keeps `FIELD_CHECK_RULES`. The evaluator reads `roomRulesOf` for the room survey and the naive room beeline, and `HARD_RULES` is `DEEP_RULES` | `tests/levels-room-rules.test.ts` walks every level and room: the rules each room had before, and the rule that a Still asleep level runs gentle rooms while a Ghost level fails a room on wake (otherwise one of the two stars means nothing) |
| 2026-11-28 | **F1 done.** `CarHazard` gains the role `'driver'` (its own spot cause, with EN and FR card text, a lens and a witness), `turnRate` and `noseLen`; `NeonHazard` gains `flicker`. A car with a `turnRate` is driven by `TurnTrack` (src/flight/hazards.ts): a pure function of time, so the autopilot can still look ahead | Parity (tests/flight-training-hazards.test.ts, against the real `FlightScene` idling for 120 s): dogs, neon and the headlight sweep agree to 1e-9. The car agrees to one frame per stop, not 1e-9: the tutorial's `PathFollower` steps with the frame, so at exactly 60 fps a 1.6 s dwell lasts 97 frames (a float residue) and each turn starts one step early; on a real device its timing already varies with the frame rate. `TurnTrack` is that follower with the step taken to zero (a follower stepped 64× finer closes in 64×). L2's van, whose dwell is whole frames, is position-identical for the whole 120 s. Surprise: the tutorial car waits one dwell at the start before it first drives (`reset` calls `update(0)`); the oracle caught it and `TurnTrack` models it. Every map the deep engine already flew samples bit-identical frames for 60 s (tests/flight-hazard-fields.test.ts, fixture taken at 4dd9bcc). No bark change was needed: F20 already barks whenever a dog's ring holds the saucer. Left for F6: contact-point sparks (it changes deep levels' looks) |
| 2026-11-28 | **F2 done.** `DeepMap.theme` gains `'farm'` and `'town'`: ground from a `PLAIN_GROUND` table (suburb and city moved into it, same values), speckles from `groundSpeckles(theme)`, and their own prop shadows (`THEME_SHADOW_OFF`: deep maps use `diner`, `barn`, `farmhouse` and `haybale` as plain fallback kinds and must not gain shadows). The pickup and van keep their no-art drawing by car key. `DogHazard.dozing` adds the "z" and "woof?" labels to `BarkTell`. `NeonHazard.letters` draws the small letter sign. A wire end on a streetlight gets no pole | Not as planned: `billboard: false` could not mean the small sign, because three deep neons (L5, L6, L7) already set it and the view never read it; honouring it would have changed them. No deep map has a wire end on a streetlight (listed first, as asked); the shared-end half of the pole rule is not applied (six spots on L3, L4, L5 would change at the pixel edge). Deep maps: 31 before/after captures at 375×690 (every deep flight at its launch and beside its first dog, neon sign, wire, car and traffic lane) are byte-identical (review/engine-merge/f/before and /after), and `npm run difficulty:release` gives byte-identical reports for all 14 levels. L1/L2 keep the tutorial view until F6; the deep view's differences on them are listed under "What F6 flips" |
| 2026-11-28 | **F3 done** (Q2, Q3 = adopt). Nothing new in the engine for the respawn: on a one-target shift the checkpoint is the launch. The `driver` cause has its photo label, captions, shouts, Zib excuse, lens (a windscreen with fluffy dice) and witness (a neighbour in a checked shirt and a peaked cap); the dog already had its own. `trainingShiftAttempt` (tests/difficulty/stars.ts) scores a training shift on the one engine | tests/flight-training-sighting.test.ts: the card shows the cause's own text in EN and FR, waits for a tap, charges at most `SPOT_HOLD`, respawns at the launch under the shield with one clock for hazards and shift, and the shift still delivers with Still asleep intact. Pars re-measured (table above): in the floors unchanged. No deep level reads any of it |
| 2026-11-28 | **F4 done** (Q5, Q6). Level data: `flightLessons` (the steering steps of a first play), `DeepMap.lessonZones` (area lessons; `firstPlay` per zone), `zib` (the level's own wording per moment: `flightZibLine`), `lockTick`. `DeepFlightScene` reads them: steps follow the hand (`stepLessons`), 'start' and 'highSus' and 'neon' are spoken only where a level words them, the lock ticks each quarter. The banner of a one-target stopwatch shift names the specimen | Parity (tests/flight-training-lessons.test.ts): the prompt is the same every frame as the tutorial flight's on all four approaches, first play and replay, steady and human hands, EN and FR; the lock tick lands on the same frames with the same pitch. Zib is not the same by design (Q5): one line per cause, the opener after the banner. Field named `flightLessons`, not `lessons`: A2 adds room lessons to the same levels in parallel, and two edits of one new field would collide; G2 can merge the names. No level that already flew the deep engine sets any new field, and each of its lines is picked as before |
| 2026-11-28 | **F5 done.** L1 and L2 are `DeepLevelDef` data in src/levels/training.ts (`TRAINING_FARM`, `TRAINING_TOWN`): one target, two rings, hazards, theme, lesson zones, `clockMode: 'elapsed'`. `flightMapOf` derives the tutorial `FlightMap`; `trainingLevel` wraps both forms (`map` and `shift`) into the `kind: 'tutorial'` level `LEVELS` lists; `shiftOf(level)` is what F6 hands to `DeepRun` | `flightMapOf` deep-equals the literals `LEVELS` held at 4dd9bcc (tests/fixtures/training-flight-maps.json) and throws on anything the tutorial flight cannot fly. Kept additive, as two forms on one level, so no reader of `level.map` changed while A2–A4 edit the same files |
| 2026-11-28 | **G1 done.** One room choice: L1/L2 failed or abandoned rooms open `DeepChoiceScene` (Q4); `AbortScene`, `AbortView` and the `abort` name are deleted (`PENDING_ENGINE` 7 → 4). The card reads `ChoiceRecord` (`DeepRun` implements it; `choiceOfAttempt` builds one for an L1/L2 attempt until F6). Back to flight on L1/L2 resumes the attempt at its ring (`FlightScene` `resume`), keeping its flight clock, sightings and pickup so the hover start is not a free reset; the abandoned room's own time stays uncharged, as before. A failed training room (no failure source in play under `TRAINING_RULES`) now opens the card instead of filing a failed report, as on every level. `practiceAfter` is level data read by both report routes | `tests/shell-room-choice-routing.test.ts` drives the real `Game` routes headlessly for all four training rooms: abandon and fail → card, Retry (same room, report time = first flight + room), Back to flight (at the ring, clock and sightings kept, locks again), Abandon (Work Orders, storage untouched), Options and back, the trophy hunt kept through Retry and Back and cleared by Abandon, the Field Check offer (film → card → skip → the `continueIndex` memo; Start flies it), no offer once seen and none on L1, and the deep choice unchanged. Captures before and after in review/engine-merge/g1/. `shell-one-engine` gains a mutation check: a second room-choice screen fails, and routing `abort` again is a second name |
| 2026-11-28 | **R2 done.** `tutorialReport` and `applyRun` are deleted (`PENDING_ENGINE` 9 → 7). `deepReport(record: ShiftRecord, outcome)` writes every report; `reportForm` picks the form, and L1/L2 keep the training form (`reportForm: 'single'`, Q4). `ShiftRecord` is the read-only part of `DeepRun` (which implements it); `DeepRun` gains `flightSec`, `woke` and `lastRoom`. `recordOfAttempt(level, i, abduct, flight)` builds one for the L1/L2 scenes until F6. The single form reads the room's own counts from `lastRoom` and the times from the record | Parity: the 1080 delivered or failed attempts of the R1 grid give a `ReportModel` deep-equal to the old `tutorialReport`, in EN and FR (2160 models); captures in review/engine-merge/r2/. Surprise: `fmtTime` floors, so "fly" as `elapsed − beam` could lose a second to float round-off; the record carries `flightSec` instead. Not done as planned: humor.ts's `CommentInput` is unchanged (the single form builds it from the record), so the Vrell comment tests did not move. Debug only: `goto('report', n)` on a deep level now files the shift form, every target delivered, instead of the training form |
| 2026-11-28 | **A2 done.** The room tips are lesson data: `LevelBase.lessons` (L1 `['pointBeam', 'souvenirHint']`, L2 `['souvenirHint']`) and `LESSONS` in src/abduct/room-lessons.ts, which says whether each shows on a first play only. `AbductStart.firstPlay` (`!save.levels[id].delivered`, set by `toAbduct` and `toDeepAbduct`) replaces `ctx.tutorial` in the room; `ctx.tutorial` now only reaches the flight. One `RoomLessons` per room attempt is built by the scene (`RoomLessons.forStart`) and handed to the view in `AbductViewInput.lessons`: it holds the hazard prompts and the room tips, the scene tells it the first drag (`drag()`) and steps it after each room update (`step()`, the first-lift time), and the turn-hint wait asks it (`turnHintWait`) instead of `simulation.interior` | Parity: a headless recorder plays the four tutorial rooms through the real scene and view (update + render each frame) idle for 20 s, on the scene's autopilot finger (mouse, with and without reduced motion), and on the casual and skilled models (3 seeds in EN, 1 in FR, one seed on the souvenir detour), for L1 first play and replay, EN and FR: 78 runs. Every frame's simulation state, visible text with screen position, and a hash of every visible leaf (global transform, alpha, tint, texture size, text, graphics bounds) match the old code at e9db09e: 0 differences in 119,796 frames. New guard `tests/abduct-room-tips.test.ts` walks every level in LEVELS and every room it plays, first play and replay, and reads the tip the view shows. Not as planned: the first-lift time is taken after the room step in the scene instead of in the view's render; identical while one update runs per render, as in the game |
| 2026-11-28 | **A3 done.** src/abduct/views/single-screen.ts holds `SingleScreenStage` (backdrop, floor shadow, flue, masonry, exit and `ExitFrame`, furniture through the shared `SolidRims`, the glows), `RoomFixtures` (cart, cat with its wake burst, fan, sign), `EmitterBeam` (with its FillGradient restorer) + `RoomSaucer`, and `DreamBubble`; src/abduct/views/room-art.ts holds the room art painters (`art`, `prop`, the painted fallbacks, `roundBox`, `ellipse`) that draw.ts's `HumanArt` also uses | Parity: the recorder above, 0 differences; browser captures (below) of the A3 build pixel-identical to the before build: 32 frames, 0 px. `abduct-solid-rims` follows `this.rims.wrap(` to single-screen.ts; `shell-hot-alloc` scans it (it is under src/abduct/views/) and `shell-gl-restore*` pass |
| 2026-11-28 | **A4 done.** `AbductView` is deleted (`PENDING_ENGINE` 7 → 6); `createAbductScene` builds `DeepAbductView` for every room. The view builds the pieces every room shares (specimen, item and sparkle, speech, wake burst, snore, reticle, turn tell, delivery, particles and their events, souvenir marker and pop, snooze, vignette, failure card, HUD) and a `RoomStage` (src/abduct/views/stage.ts) picked from `Room.interior`: `BuildingStage` in deep-view.ts (the night sky, building, decor, hazards, sleepers, exit and tag, beam, wet and paperwork layers, the way to the exit, the camera fuse, dawn; every `sim.interior!` read is in it) or `SingleScreenStage`. The stage lays the layers out back to front and owns its own item placement, extras and events. The small look differences of the shared pieces are one table, `LOOKS` (shake, bonk squash and star life, shrink into the exit, turn-tell radius, vignette, breath after delivery, wake-burst restart), so neither stage changed look. `DeepHud` has two layouts: single-screen (wake meter with "holding on", room timer always shown, restart, turn, the prompt at y 909 with the grip / room tip / turn hint) and building. draw.ts keeps `HumanArt`, `SpecimenArt` and `RESTART`. The tutorial rooms stay single-screen rooms, not one-room buildings | Parity: the recorder, now with four interior rooms too (mabel_stockroom, dave_roof, bubbles_roof, hank_front: idle, autopilot, casual), 90 runs, 0 differences in 143,416 frames. Browser captures (deterministic: seeded `Math.random`, frames stepped by hand at 1/60 s, the room's autopilot finger on a held mouse; 375×690, DPR 2) of the four tutorial rooms in EN and FR at spawn, 1 s into the lift, mid-route and the exit slurp at 0.3: in 26 of 32 frames no pixel is more than 1 level off, and the 6 lift frames each have one pixel off by 5 to 22 levels (the single-screen world is now a render group, as the building's always was, and one beam mote rounds differently); three interior rooms at the same moments: 12 of 12 identical. Captures and diff images: review/engine-merge/a4/ (`before`, `a3`, `after`, `before-interior`, `after-interior`, `diff`). `DIFFICULTY_LEVELS=level1,level2 npm run difficulty:release` equals the baseline above. Unified without a look change: the particle events now run item pop, then bonk, then the stage's (the cat), then wake (the old single-screen view ran the bonk first; no run differed); a failure freezes the particles in every room (single-screen rooms cannot fail under their rules); the room scene passes `firstPlay` to deep rooms too (no deep level has room tips) |
| 2026-11-29 | User answers: Q1–Q8 as picked; the lock tick on every level; the training pars +1 s (43 s, 49 s); a shared wire end draws its pole once on every map | The same play earns the same Night owl on the one engine; the pole was drawn twice in the same place on L3 (×3 points), L4 (×2) and L5 (×1) |
| 2026-11-29 | **F6 done.** `Game.toFlight` builds a `DeepRun` for every level and goes through `toDeepFlight`; L1/L2 rooms run in `DeepAbductScene`, a failed or abandoned room opens the choice card from the run, and `toDeepReport` files the training form. `ctx.tutorial` (renamed `firstPlay` in G2) is the level's first play. The rooms of a stopwatch shift show the shift clock alone (`sharedClock`, default `clockLook(level).timer`; Birch Neighbours sets it), so the Birch ids left deep-abduct.ts (`shell-level-branches` −2). Q8: the bump stars and sparks fly from the contact point on every level (`FlightState.bumpNx/bumpNy`). The evaluator scores L1/L2 with `trainingShiftAttempt` and their beeline is the every-ring matrix of the deep map. The scripts (e2e, verify, check-bubbles, gl-restore: screens `farm` and `farmroom`) read `active.sim` | Parity: `tests/flight-tutorial-parity.test.ts` green against the unchanged golden. The first deep run gave 354 violations; each was removed by engine or level data, none by an allowed difference: the L1 pickup waits 97/60 s (the 97 frames the tutorial car really waited) and its heading runs one 60 fps frame ahead (`CarHazard.turnLead`, the tutorial car turned on the frame it reached a corner), so every car sample matches for 60 s; contact-point sparks; the training dogs bark every 1.0 s and again as their ring catches the saucer (`DogHazard.barkEvery`, `barkOnEntry`; deep dogs unchanged at 0.9 s); the opener at 0.6 s (`openerAt`, under the banner, as the tutorial said it; a quick sighting no longer swallows it); the neon line waits until Zib is free (as the tutorial did); the alert tick reads the fuse as the frame began (every level, ≤ 1 frame). Harness fixes, both made stricter or truer, not looser: the "new Zib event" check compared event names with keys and never fired, so it now fires for anything but a detector's first encounter (Q5); the golden's L2 `route-first` runs were flown with the old `ctx.tutorial` that the game only ever set on L1, so they are compared with L2's repeat play (`gameRecord`, `OLD_FIRST_PLAY`; the user's call, see the F6 report). Difficulty, 20 seeds: L1/L2 equal the baseline exactly (L1 40/40 on every star; L2 Night owl skilled 37/40, casual 39/40; beeline 4/4). Captures: review/engine-merge/f6-before (6ec6954) and f6-after, launch, mid-flight, lock and SPOTTED, EN and FR |
| 2026-11-29 | **F7 done.** `FlightScene` (src/flight/scene.ts) and `TutorialFlightView` (src/flight/views/tutorial.ts) are deleted, with `SuspicionMeter` (the fuse is `stepFuse` in deep-sim.ts, its tests kept), `PathFollower`, `TargetArrow`, `huntEntry` and the parity harness's `LEGACY_ENGINE` (`PENDING_ENGINE` 3 → 1). The tests that compared the two engines compare the one engine with the tutorial flight's recorded output instead: tests/fixtures/flight-training-lessons.json (lesson timelines of the steady, skilled and casual hands, lock ticks and lock frames) and tests/fixtures/training-switch.json (the evaluator's 20-seed attempts), both recorded from `FlightScene` at 6ec6954 | The golden of the parity test can no longer be recorded again: it is the reference. The equal-frame checks of levels-training-data are covered by the golden's routes and straight holds |
| 2026-11-29 | **G2 done.** `TutorialLevelDef`, `FlightMap` (and its vehicle, dog, neon and power-line defs), `kind`, `isDeep`/`isTutorial`, `flightMapOf`, `trainingLevel`, `shiftOf`, `summaryOfAttempt`, `recordOfAttempt` and `choiceOfAttempt` are gone (`PENDING_ENGINE` 1 → 0, then removed: the guard fails on any second engine). `LevelDef` is `DeepLevelDef`; L1/L2 are `TRAINING_FARM`/`TRAINING_TOWN` in `LEVELS`. A training level is data: `card: 'training'` (the Work Orders card, and `isTraining` for the evaluator's training tier and the deep-only guards, which keep the same level sets). The memo goals follow `secondStar`; the star labels are named by star (`starLabels.delivered/deliveredAll/asleep/ghost/nightOwl`); `ctx.tutorial` is `ctx.firstPlay`. The debug report plays one flight and room into a real run (`runOfAttempt`) | Save format unchanged: every level keeps its `LevelProgress` under its id; `backfillSpecimens` gives the same specimen and room for L1/L2 from the target as it did from the ring list. Same levels covered by every guard. The pole rule: `wirePoles` in src/flight/views/sky.ts draws a shared pole once, by the last span that ends there (above every wire it holds); tests/flight-wire-poles.test.ts walks every map; captures in review/engine-merge/poles |
