# Night Shift — agent guide

Read `docs/GDD.md` (what to build), `src/contracts.ts` (shared types) and
`src/art-manifest.ts` + `docs/ART_BRIEF.md` (art keys and sizes) first.

## Stack

Vite + TypeScript (strict), rendered with PixiJS 8 (`pixi.js`, pinned; WebGL) driven by our own
loop, input and scene manager; the only other runtime dependency is our own `playgama-consent` (ads, below). How rendering works and the rules
for views: `docs/PIXI-MIGRATION.md`. Custom verlet ragdoll physics. Vitest for logic tests
(`tests/**/*.test.ts`, node environment — keep physics/logic free of DOM so it
is testable). Commands: `npm run dev`, `npm test`, `npm run typecheck`,
`npm run build`; while you work `npm run test:area -- <files>` and `npm run test:fast`, and before a push the
release gate (`npm run test:full`, `npm run difficulty:release`) in "Git and committing"; pictures, text and docs take
the short check there instead.

## Player experience priorities

Mobile first: portrait, one thumb, 540×960 logical canvas letterboxed into the
viewport; tune for a 375×690 CSS px phone. 60 fps, no per-frame allocations in
physics/render hot paths, devicePixelRatio-aware backing store (cap DPR at 2).
Comedy and feel beat realism. Instant restart.

## Code ownership (parallel agents share one checkout)

| Area | Owner |
| --- | --- |
| `src/main.ts`, `src/core/**`, `src/flight/**`, `src/ui/**`, `src/levels/**`, `src/audio/**` | shell & flight implementer |
| `src/abduct/**` (ragdoll, beam, rooms, wake meter, abduction HUD) | abduction implementer |
| `public/art/**` | art |
| `src/contracts.ts`, `src/art-manifest.ts`, `docs/**`, `AGENTS.md`, config | coordinator (additive edits allowed, report them) |

Edit only your area. Tests go in `tests/<area>-*.test.ts`. Commit only as
"Git and committing" at the end of this file says. Do not run `npm install`
of new packages without saying why in your report.

## Shared rendering helpers (use these before drawing your own)

Read `docs/PIXI-MIGRATION.md` first: a scene keeps its logic and draws through a view class built
lazily with `ViewSlot`; views build display objects once and `sync()` only properties.
Rebuilding Pixi geometry every frame is several times dearer than Canvas 2D was.

- `src/core/gfx/` — the kit: `textures.ts` (`artTexture`, `paintedTexture` for static drawing painted
  once with Canvas 2D, `ownedTexture` for big per-scene bitmaps you free yourself, `silhouetteTexture`),
  `glow.ts` (`Glow`, `ScreenTint.vignette/edge/wash`, light textures), `text.ts` (`Label`, `Paragraph`,
  `wrapLines`, `measure`), `shapes.ts` (`Shape` + `keyOf`: geometry rebuilt only when its key
  changes; `roundRect`, `panelPath`, `ellipseArc`), `particles.ts` (`ParticleView` for a `Particles` pool),
  `scene.ts` (`ViewSlot`, `SceneView`), `host.ts` (renderer, letterbox, `captureFrame`).
  `sparkle.ts` (`SparkleCrown`, `glintTexture`, `twinkle`: the mint-and-white glint for "this one is special"; the
  trophy hunt's `HuntMarker` in `src/flight/views/hunt-marker.ts` uses it, REGRESSIONS F19).
- `src/core/fx.ts` — `Particles` (one fixed-size pool per scene: stars, puffs, sparks, rings,
  twinkles; simulation only), `GLOW` colours, `rgbOf`, easing.
- `src/ui/views/` — `artSprite` / `artTex` / `artShadow` (manifest art, null when missing),
  `ButtonView`, `NightSky`, `Skyline`, icons, portraits, and the one in-game HUD kit in `hud.ts`
  (`HudPanel`, `HudMeter`, `HudTimer`, `HudButton`, `HudPrompt`, `HudFuse`, `HudSunClock`) on the
  shared `HUD_ROW` from `src/ui/hud.ts`. Both phases use it; don't hand-draw HUD boxes.
- Flight speech (house quips, barks, pills over the map) goes in the world's `FLIGHT_BUBBLES` layer
  (`src/flight/views/overlays.ts`): above every map object, under the saucer (`abovePlayer`).
  `node scripts/pixi/check-bubbles.mjs <e2e build URL>` checks every flight level. Speech timers use
  `readSeconds()` (`src/core/read-time.ts`), never a fixed duration. Road junctions get their kerbs from
  `drawJunctions`; `tests/flight-roads.test.ts` checks every level's road corners.
- Canvas 2D only runs inside texture painters; `tests/shell-pixi-only.test.ts` enforces that no code
  makes its own canvas or draws on one per frame.
- `SceneManager.go(name, make, instant, transition)` — `fade` (default), `iris`, `flash`.
- Context loss (2026-11-28): Android Chrome can drop a background tab's GPU, losing the WebGL context and blanking the
  2D canvases textures are painted in (REGRESSIONS E24). On restore the host resets Pixi's GL state, repaints every
  texture made in `src/core/gfx/textures.ts`, re-rasterises every Text and runs the `onGraphicsRestore` restorers, so make
  textures through the kit and give any other texture source (a `generateTexture` snapshot, a `FillGradient`, a canvas or
  image source) a restorer that you unregister in `dispose()`. Pixi shares and counts text textures; its
  `renderer.prepare` leaked them on big views, which blanked labels after a loss (E27, fixed by `patchTextPrepare` in
  `src/core/gfx/pixi-fixes.ts`), so never take a text texture outside a Text. `tests/shell-gl-restore*.test.ts`,
  `tests/ui-back-buttons.test.ts` and `node scripts/pixi/gl-restore.mjs <e2e build URL>` guard it.
- Every animated effect checks `ctx.reducedMotion`. Gameplay tells (cone edge, bark ring, neon
  on/off) must stay honest: decorate them, don't move them.
- Tell language (v2): **mint** = you and your goals, **amber** = about to happen (ghost cones, arming
  arcs, charging lasers), **red** = it has you right now (the fuse ring round the saucer or the
  specimen, the edge of the detector that sees you). A detector always has a hard edge; decor
  (`src/flight/ambient.ts`, room light pools) never draws an edged pool of light.
- Room zones that are none of those wear their own colours (2026-11-29, REGRESSIONS A12): **pale blue** `AIR` = a
  draught, **lilac** `SOUND` = a place that makes noise (creaky floors, speaker rings). A zone's arrows point the way
  its force pushes and drift at its strength, and its prompt says the same way (`src/abduct/zone-tells.ts`,
  `src/abduct/views/zones.ts`); `tests/abduct-zone-tells.test.ts` checks every room.

## Art

Load art by manifest key through `ctx.assets.get(key)`; files are at
`public/art/<key>.svg`, served from `import.meta.env.BASE_URL + 'art/'`.
Every draw must have a primitive fallback (art may be missing or still
being made): `artSprite` returns null for missing art, so build the fallback then. Draw sprites
into a rect of the manifest size.

## v2 "Deeper Shift" (2026-11-23)

Design: `docs/GDD-2-deeper.md` (it overrides `docs/GDD.md` where they differ).
New shared types in `src/contracts.ts`: the extended `RoomId`, `AbductRules`,
`AbductFailReason`, the v2 `SfxName`s, the `snooze_ray` upgrade (the `afterburner` was withdrawn), and
the autopilot intents. The art keys for v2 are in `src/art-manifest.ts` under the
v2 banner. Code owners may append keys in their own marked APPEND section and must
always draw a primitive fallback.

Proof of solvability: every abduction route and every deep-level flight map must
have a headless vitest autopilot run that completes it without failing. Each scene
also exposes `debug.autopilot()` (see contracts) so that `scripts/e2e-playthrough.cjs`
can play the game through real pointer input.

**Hard rule: no straight-line win.** On every level, a naive beeline must be caught or fail at
every start time the difficulty evaluator tests. The challenge sits on the obvious path. Ghost may
be hard but must stay reachable for the casual (average human) model, more generously in early
levels. `npm run difficulty` enforces both. The two tutorials (L1, L2) are exempt (user, 2026-11-30): they teach the
beam before any timing is asked, so the beeline rule starts at the Birch Lane shifts.

**Hard rule: no spawn gate, and vary the openings (2026-11-26).** Meet the beeline rule on the way:
a patrol crossing the route, traffic, a guard at the door, a timed burst mid-map. Don't do it by
parking a fixed detector across every straight line out of the spawn. At most two levels may keep a
spawn gate, each with a written story reason (L1's yard dog is one: the first detector a new pilot meets). Each spawn sits in a zone (an edge third, or the
centre). Neighbouring levels in `LEVELS` order use different zones, and the game uses at least four.
Tie the arrival to the level's story. `tests/levels-spawn-variety.test.ts` enforces both rules. Its
`PENDING_*` lists name the levels still waiting for their rework and may only shrink.

**Hard rule: every town pickup is hinted in the shift memo.** Each level after L1 has exactly one
optional map collectible (docs/GDD-8-map-collectibles.md), and that level's shift memo mentions it in
English and French. If a memo already names an object or person, that thing is the collectible. L1 has
none. `tests/flight-collectible*.test.ts` checks every level in `LEVELS`, so a new level fails until it
has its pickup and its memo hint.

**Hard rule: every souvenir has a place in the trophy room.** Each item any room can yield (room items
and `SOUVENIR_SWAPS`, Field Check included) has a trophy-room slot, a name in `tr().items` and a catchy
description in EN and FR. When you add a level or a room, add its souvenirs to the trophy room.
`tests/ui-trophies*.test.ts` walks every room, so a new souvenir fails until it is on the shelf. When the
shelves outgrow a room, the design (docs/GDD-9-trophy-room.md) opens another wing. Town pickups have
their own room in the trophy room: a level's map collectible needs a slot there too, with an EN and FR
name and description (the same test walks `LEVELS`). Abducted specimens have a third room (the Specimen
Archive): every room's `human` needs an entry with an EN and FR name, age, height, weight and funny
description (`tests/ui-trophies-specimens.test.ts`). The "probed" stamp is rolled once at first delivery
and is cosmetic only: it never touches stars, Glorbs or unlocks.

**Hard rule: the season flows straight on (user, 2026-11-28).** A delivered shift always continues: report, then the
story film that follows it if any, then the next order's memo, the same way for every level and era. Only the end of the
season returns to Work Orders. Route every report and after-level film through `continueIndex`
(`src/levels/progress.ts`). `tests/levels-season-flow.test.ts` walks the whole season in every era order.

**Hard rule: one pickup presentation (user, 2026-11-28).** Anything picked up straight from a flight map (a town object
or person, an ape, a car, any new kind) puts its art in the shared `PickupLook` (`src/flight/views/pickup-look.ts`) and is
caught with `pickupCaught` (`src/flight/pickup-look.ts`). The segmented mint lock ring fills while the saucer hovers. On
the catch frame, the pickup is gone with the mint burst and the `pickup` cue. No kind gets its own ring, lock pause,
lift, slide, shrink or beam. Hold times stay gameplay data. `tests/flight-pickup-look.test.ts` flies a real catch of
every pickup on every level in `LEVELS` (`docs/REGRESSIONS.md` F18).

**Hard rule: every entrance is accessible for an average player (user, 2026-11-28).** With no upgrades, the evaluator's
casual hand waits beside each entry ring and goes in one reaction after the ring looks clear. A ring looks clear when no
live detector is on its centre and no amber tell is about to cover it. Whatever moment the hand arrives, it must lock on
the first try for at least 2/3 of arrivals. The ring must look clear for at least 1.53 s (lock + casual reaction +
wobble) at least once in 40 s. No arrival may wait more than 6 s for the ring to look clear.
`tests/flight-ring-average-entry.test.ts` walks every deep level in `LEVELS` and every entry ring
(`docs/REGRESSIONS.md` L23). To fix a failure, change the hazard's timing, sweep or aim and keep its tell honest. Never
change the fuse, the lock or the guard.

**Hard rule: a film every 2 to 4 levels (user, 2026-11-28).** Counted in season order, never more than 4 shifts play
without a story film. Films may sit closer when the story needs it. Write the reason next to the pair. For example,
Prior Art after L7 and Hired after L8 are Act III's setup and payoff. A new level that stretches a gap past 4 needs a film.
`tests/ui-films.test.ts` counts the gaps (C25).

**Hard rule: levels unlock in order (user, 2026-11-29).** A level opens only once the level before it in season order
is delivered (`requires` lets both eras open after Crest Valley), and a delivered level stays open. `isLevelUnlocked`
(`src/levels/progress.ts`) is the one check: Work Orders, the trophy room's "Go get it" and `Game.toMemo`/`toFlight`
use it. No build, path or save flag opens more; preprod unlocks like production. The one exception is preprod's
opt-in "Preprod: open all levels" switch in Options (user, 2026-11-30): preprod build only, off on every load, session
only and never saved; it opens levels through `isLevelUnlocked` itself, never a second path. The trophy room shows a locked,
never-flown level as a locked work order: no name, order number, item, silhouette or route, and no "Go get it".
`tests/levels-unlock-order.test.ts` walks every level in `LEVELS` (C27).

**Hard rule: one engine (user, 2026-11-28).** "Merge them into one engine and a hard rule to not duplicate engines,
add to the existing engine if extra elements or gameplay needs something." Every phase of play has one scene, one view,
one simulation and one report builder: the deep flight (`DeepFlightScene`, `DeepFlightSim`, `DeepFlightView`), the room
(`createAbductScene`, `AbductSimulation`, `DeepAbductView`), the room choice, and the report (`deepReport`,
`applyDeepRun`). A level that needs new gameplay or new elements adds a level-data field or a module the engine calls,
never its own scene, view or simulation. Every level is one shape (`DeepLevelDef`). L1 and L2 have been ordinary level
data (`src/levels/training.ts`) since the merge (`docs/ENGINE-MERGE.md`, done 2026-11-29). `tests/shell-one-engine.test.ts`
guards it (`docs/REGRESSIONS.md` E25) and fails on any second scene, view, simulation, builder or level shape.

**Hard rule: Glorbs buy looks, never gameplay (user, 2026-11-28).** In the shipped helpers economy (`ECONOMY` in
`src/levels/economy.ts`), Beam Dampener, Hush Drive, Snooze Ray and Lower Town Detection are free helper toggles in
Options, off by default. Glorbs buy only Saucer Bay cosmetics. A cosmetic never reaches a sim (views read
`ctx.saucerLook`), never glows and never uses a red or amber tell colour. Every difficulty band and hard-rule guard runs
with no helpers and no upgrades. Helpers never change a detector. `HELPERS_ON_OPEN`
(`tests/levels-helpers-beeline.test.ts`) pins what every helper on opens. The user may switch back to the priced shop
after player feedback. To switch back or make helpers permanent, follow `docs/guides/economy-switch.md` (REGRESSIONS
L24, G1–G3).

**Hard rule: ads never get in the player's way (user, 2026-12-23).** "We need to earn money but also not be invasive to
the player." Ads are off on every host until it is listed in `AD_HOSTS` (`src/ads/config.ts`), and nothing contacts an
ad service without the player's yes and the signal of a consent platform registered with IAB Europe. That platform,
Playgama's SDK and the ad run on an ad host of their own, never in the game's page. The code both games share for this is
the public package [playgama-consent](https://github.com/Starbugstone/playgama-consent), pinned to one release: change
it there, never here. The only placement is a delivered shift's report, after it has been read, and Next
and Retry never wait for it. Read `docs/guides/ads.md` before changing anything about ads. Turning on production needs
the user's word (REGRESSIONS E31).

**Hard rule: what you can hit, you can see (user, 2026-12-22).** Everything solid in a room wears the shared cream rim
from `SolidRims`: furniture, moving hazards, and the walls, floors, ceilings and chimney brickwork themselves. The wall
rims come from the areas the simulation collides with, so the line is the edge the specimen hits. A passage is the clear
gap between two outlined ends, and nothing is drawn across it. A new kind of solid fails
`tests/abduct-solid-rims.test.ts` until it has its rim (`docs/REGRESSIONS.md` A3, A16).

**Hard rule: no bump on start.** Every room spawn must sit 10 s without input with zero bonks and
zero wake (`tests/abduct-spawn.test.ts`); fix the spawn pose or position, never the wake rules.

Solvable is not the same as fair: the autopilot plays perfectly. Every deep level also has a
difficulty band for human-model players (reaction delay, wobble, human drag speed), checked by
`npm run difficulty` (part of `npm test`). Use
[.claude/skills/evaluate-difficulty/SKILL.md](.claude/skills/evaluate-difficulty/SKILL.md) when
tuning a level or adding one.

Use [.claude/skills/verify-night-shift/SKILL.md](.claude/skills/verify-night-shift/SKILL.md)
for browser verification recipes, the feature map, and evidence capture.

## v3 "New Shifts" (2026-11-23)

Design: `docs/GDD-3-new-shifts.md` (L5 Pier Pressure, L6 Probe Compliance, L7 A Whole Cruise Ship,
plus report additions). Art keys are in `src/art-manifest.ts` under the v3 banner.

Ownership while the v3 agents run (one checkout, several agents):

| Area | Owner |
| --- | --- |
| `src/levels/deep-pier.ts`, `src/abduct/rooms/deep-pier.ts`, dolphin body plan + moisture (`src/abduct/body-plan.ts`, `src/abduct/moisture.ts`), `src/flight/lighthouse.ts`, `tests/*-pier*.test.ts` | pier code |
| `src/levels/deep-clinic.ts`, `src/abduct/rooms/deep-clinic.ts`, `src/abduct/probe.ts`, `src/flight/ambulance.ts`, `tests/*-clinic*.test.ts` | clinic code |
| `src/levels/deep-ship.ts`, `src/abduct/rooms/deep-ship.ts`, `src/abduct/swell.ts`, `src/flight/photographer.ts`, `tests/*-ship*.test.ts` | cruise code |
| `src/ui/report.ts`, `src/ui/report-*.ts`, `tests/ui-report*.test.ts` | report code |
| `public/art/**` for L5 + L7 keys | art (Fable) |
| `public/art/**` for L6 + v3 UI keys | art (Astra) |

Shared engine files (`src/abduct/interior.ts`, `src/abduct/rooms/interior.ts`, `src/abduct/deep-view.ts`,
`src/abduct/draw.ts`, `src/abduct/simulation.ts`, `src/abduct/autopilot.ts`, `src/abduct/ragdoll.ts`,
`src/flight/hazards.ts`, `src/flight/deep-sim.ts`, `src/flight/deep-scene.ts`, `src/flight/autopilot.ts`,
`src/levels/humor.ts`, `tests/difficulty/*`, the shared test files, `src/i18n/en.ts` + `fr.ts`): put new
mechanics in your own module and add only small hook lines here. Re-read a shared file right before
each edit, keep edits small, never reformat it, never undo another agent's lines. Registries carry
`// L5 pier code` style anchor comments: add your lines directly under your own anchor.

## v4 "Deeper Jokes" (2026-11-24)

Work now lands on the `develop` branch first (it deploys to preprod.nightshift.starbugstone.com), then merges into
`main`. The tone goes up to **PG-13, leaning 16**: innuendo, butt and probe jokes, mild swearing,
pop-culture and sci-fi references. Nothing sexually explicit, no slurs, nobody real mocked.
References must be internationally known (any film or genre, not only sci-fi): English is the
main audience and French a small part. French text may adapt a pun or use the French dub's wording
of the same international reference, but levels, characters and jokes aren't built on French-only
references.

Ownership while the v4 agents run (one checkout, several agents):

| Area | Owner |
| --- | --- |
| `src/abduct/souvenir.ts`, `src/levels/humor.ts`, `src/ui/report*.ts`, new souvenir items in the existing rooms (small hook lines), `tests/*-souvenir*.test.ts`, `tests/ui-report*.test.ts` | items & recap humour |
| existing lines of `src/i18n/en.ts` + `fr.ts` (wording, references, French readability) | translation review (Neon) |
| L8 primates & monolith: `src/levels/deep-monolith.ts`, `src/abduct/rooms/deep-monolith.ts`, new L8 modules, `docs/GDD-4-monolith.md`, `tests/*-monolith*.test.ts` | L8 level (Astra; art Fable; spatial review Neon) |
| the saucer and its pilot: `src/flight/views/craft.ts`, new `src/flight/pilot*.ts`, saucer/pilot art keys, `tests/flight-pilot*.test.ts` | UFO pilot |
| `docs/research/**` | sci-fi research (Sol) |
| `.claude/skills/evaluate-difficulty/**`, `tests/difficulty/**`, star tuning values and placements in `src/levels/deep-*.ts` + `src/flight/*` (listed in its report) | star difficulty (Sol) |
| `docs/GDD-5-progression.md`, `tests/difficulty/progression*` (design pass; no level edits) | difficulty progression (Sol) |
| L8 time-trial rework: the L8 files above plus new `src/flight/roam*.ts` (roaming targets) | L8 time trial (Astra) |
| `docs/GDD-6-story.md` tiers 1–2: level memo/headline/tagline strings, memo sign-offs (`src/ui/memo.ts`), Zib shift openers, Vrell first-clear lines, loading tips (small hooks in `src/ui/report.ts`, `src/levels/humor.ts`, `src/ui/loading.ts`, `src/flight/deep-scene.ts`) | story build (Neon) |
| `docs/GDD-5-progression.md` build, plus Ghost softening on L4/L5: level tuning and first encounters in `src/levels/*.ts`, `src/abduct/rooms/*.ts` (not L8), unlocks and save migration in `src/levels/save.ts` / `progress.ts`, `src/ui/workorders.ts` | progression build (Sol) |
| `docs/GDD-7-eras.md`, `docs/research/film-references.md` | eras and film references (Sol) |
| alien voices: `src/audio/voice.ts` (WebAudio engine), `src/audio/voice-plan.ts` (text → syllables, `VOICES`), `tests/audio-voice*.test.ts`; `speak`/`hush` hooks marked `// v4 voices` in `src/audio/sfx.ts`, `src/contracts.ts` (`VoiceId`, `SpeakOptions`), the memo, report, abort, deep-choice and both flight scenes | alien voices |

New strings: add them to both `en.ts` and `fr.ts` under a `// v4 <area>` anchor comment; the
translation review only rewrites existing lines and will do a second pass on the new ones. The v3
rules for shared files still apply: re-read right before each edit, keep edits small, never reformat,
never undo another agent's lines. Commit only as "Git and committing" says.

## Regression guards (2026-11-26)

`docs/REGRESSIONS.md` lists every bug class the player or a review has reported, its rule and the test that
guards it. Read the rows your change touches before you finish, and run their guards.

- **A reported bug gets a guard.** When the user reports a new kind of bug, add a row to `docs/REGRESSIONS.md`
  and a test that walks every level in `LEVELS` and every room in `ROOMS`, never a fixed list.
- **New level or room: walk the checklist (user, 2026-11-27).** `docs/NEW-LEVEL-CHECKLIST.md` maps every problem the
  v0.2 release council found (difficulty bands, straight lines to every ring, teaching, deadline wording and clock
  look, repeating sounds, reading time, stretched or orphan art, copy registries, rank payoffs, trophy slots, save
  shape, e2e run) to its rule and guard. Every row must pass before a new level or room ships, and a council finding
  that has no row yet gets one with its guard. Views read level data (`clockMode`, hazards, targets), never a list of
  level ids. `tests/shell-level-branches.test.ts` allows only the story-specific branches it already names.
- **Difficulty: 6-seed sanity, 20-seed release (user, 2026-11-27).** `npm test` runs the 6-seed difficulty check with
  a sample-size margin. `npm run difficulty:release` checks the strict bands (20 seeds, every level). It must pass
  before every `develop` push that touches a level, room, hazard, wake, suspicion or star tuning, and it runs in CI.
- **Never narrow a guard to pass.** If a test fails, fix the level or the code, not the assertion. Covering
  fewer levels, rings, start delays, seeds or rooms needs the user's OK, and your report gives the before
  and after numbers.
- **PENDING lists only shrink.** Never add an entry for content you are adding; fix the content. When a pending
  entry starts passing, take it off the list.
- **A new mechanic is taught.** A new room field or hazard kind fails `tests/abduct-mechanic-taught.test.ts`
  until it is registered with the level that introduces it and the EN+FR memo line or prompt that teaches it,
  with a reason the story gives.
- **Copy follows the story.** A new lore term, payoff or deadline word gets a token in
  `tests/ui-copy-continuity.test.ts`. Repeated phrases and France-only references fail
  `tests/ui-copy-repeats.test.ts`.
- **Prove failures are not yours.** Name every failing file. Before calling a failure another agent's, show it
  fails without your change, for example on your staged snapshot.
- **Evidence shows the change.** Capture on a fresh build after the change, at 1× phone size, in EN and FR for
  text, after the memo typewriter has finished. The final report lists the tests run and what is still pending.

## Storytelling rules (2026-11-28)

`docs/story/rules.md` holds the rules for every story surface: canon, cause and effect, readability, humour and
films. Read it before writing story copy or making a film. Films start as a storyboard table and use concrete
illustrated keyframes. Every caption stays fully on screen for `readSeconds()` of its longer language and never
crosses a cut. Fable directs films.

## Git and committing (shared checkout)

Several sessions edit this checkout at once, with uncommitted hunks in the same files (`en.ts`, `fr.ts`,
`deep-view.ts`...), and some keep local commits they have not pushed yet. (2026-11-26, advised by Neon and Sol.)

- **Who commits.** Delegated children never run `git add`, `git commit`, `git stash`, `git checkout` or
  `git reset`: they report their files and hunks, and the parent commits. **Hard rule (user, 2026-11-26):** a
  top-level thread commits and pushes every finished change to `develop` without asking, once its checks pass.
- **Never in the shared checkout:** `git stash` (it takes other sessions' edits off the disk), `git checkout`,
  `git switch`, `git restore` or `git reset` on files that aren't yours, `git add -A`, `git add .`,
  `git commit -a`, and force-pushing.
- **Stage only your own hunks.** Add new files by name, and use `git add -p` in shared files. Read the whole
  `git diff --cached` and run `git diff --cached --check`: no hunk from another session.
- **Fast loop while you work (2026-11-29).** `npm run typecheck` (incremental: its build info sits in the
  gitignored `.cache/`), `npm run test:area -- <the guard files your REGRESSIONS rows name>`, and `npm run test:fast`
  before you hand off (every file except the `HEAVY` list in `scripts/heavy-tests.mjs`; set
  `NIGHT_SHIFT_WORKERS=4` on a busy host). When tuning, `DIFFICULTY_LEVELS=<ids> npm run difficulty` (6 seeds) or
  `DIFFICULTY_LEVELS=<ids> npm run difficulty:subset` (20 seeds). All of this is feedback, never the gate. A
  selection that matches no test fails.
- **Short check for pictures, text and docs (user, 2026-12-22).** When every outgoing commit changes only art or film
  images, wording (docs, or the strings in `en.ts`/`fr.ts`) or the source comments beside them, don't run the full
  suite here: run `npm run build` (it includes the typecheck) and the related tests (`npm run test:area -- <files>`,
  the guards your REGRESSIONS rows name), look at the result, and push. CI runs the full suite on that commit, and the
  site updates only if it passes, so wait for CI and check the live copy before you call it done. If CI fails, fix it
  with a new commit straight away. Anything else in the push (code, level or room data, sizes in `art-manifest.ts`,
  config, tests) takes the release gate below. `main` still needs the user's word.
- **Release gate for everything else: one full check of the exact commit you push (2026-11-29).** Commit your hunks,
  `git fetch origin`, then build a scratch checkout of the commit you will push (`git worktree add <scratchpad>/check HEAD`, link
  `node_modules` into it, and `git merge origin/develop` there, or cherry-pick as the next bullet says). In it run
  `npm run typecheck`, `npm run test:full` and, when the change touches a level, room, hazard, wake, suspicion,
  star tuning or the evaluator, `npm run difficulty:release`; then `npm run build` and the verify recipe when the
  change needs game evidence. Push that SHA with `git push origin HEAD:develop`. If something fails, fix it with a
  new commit; if the push is rejected, merge the new tip and gate the new SHA. Report the SHA with the results as
  evidence; a recorded pass is never a reason to skip a run.
- **Gate runs walk everything, one at a time.** `test:full` and `difficulty:release` clear every subset override
  (`DIFFICULTY_LEVELS`, `DIFFICULTY_SEEDS` and the others in `scripts/gate-env.mjs`) and refuse file filters. They
  wait for the host-wide heavy lock (`scripts/heavy.sh`: one heavy run at a time, `nice`, a 45 min watchdog, wait
  and run times in `/tmp/night-shift-heavy.log`); `test:area` takes the lock when it selects a heavy file. Run the
  full suite and the sweeps only through these scripts. `NIGHT_SHIFT_WORKERS` sets vitest's workers (default
  min(CPUs − 1, available RAM ÷ 0.5 GB)). A slow synchronous sim test takes `SIM_BUDGET` from `tests/budget.ts` as
  its time limit, never a number of its own (`tests/shell-test-budget.test.ts`); async tests keep the 5 s default.
  CI runs the same checks per pinned commit as parallel jobs (`.github/workflows/pages-leg.yml`,
  `scripts/ci-shards.mjs`) and builds only after they add up to every discovered case and level.
- **Push only what is yours.** `git fetch origin`, then read `git log --oneline origin/develop..HEAD`. Push
  when every outgoing commit is yours, or the user asked to ship it. Otherwise, or if the push is rejected,
  don't rebase the shared checkout: cherry-pick your commits onto `origin/develop` in a scratch worktree, run
  the checks there, `git push origin HEAD:develop`, and tell the user the shared branch needs reconciling.
- **Branches.** Work ships to `develop`, the preprod branch. Merge or push to `main` only when the user says so: that is the only
  push that needs asking.
- **Report** the pushed SHA, what it contains and the checks you ran.

## End-of-task housekeeping (required for every agent)

- Before marking a task complete, preserve intended changes through the repository's normal commit, push and review workflow. Verify the remote contains the work; retain open PR branches, unique commits, uncommitted changes, and any checkout still needed for review or another agent. Never force-delete or discard uncertain work.
- Stop only task-owned test servers and processes. Remove task-owned temporary containers, networks and disposable volumes using their project-specific teardown; never prune shared Docker resources or touch real data, shared services, deployment resources or another agent’s workspace.
- Remove one-off helper scripts, scratch files, temporary fixtures, generated build/test artifacts, temporary downloads and task-local dependencies that are no longer needed. Keep intentionally maintained, tracked, referenced or reusable scripts and evidence required for review. Do not remove unrelated ignored or untracked files.
- Remove your own disposable Git worktree only after verifying it is clean, inactive and all meaningful commits are safely retained remotely; delete a task branch only when its work is merged or otherwise safely retained and no review depends on it. Use normal non-forced Git housekeeping. Never remove the primary checkout, long-lived branches, or another agent's worktree.
- If a task cannot be safely cleaned, leave the affected resources in place and explain why. Include a short cleanup summary in your final handoff, listing resources removed and anything intentionally retained. The coordinating agent checks this for each subagent, including failed or cancelled tasks.
