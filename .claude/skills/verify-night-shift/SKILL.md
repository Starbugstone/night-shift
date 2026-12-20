---
name: verify-night-shift
description: Drive the Night Shift mobile web game (PixiJS / WebGL canvas) with real browser pointer input and verify Work Orders, flight, abduction, reports, films, saves, helpers, Saucer Bay purchases and the trophy room. Use to prove gameplay and progression changes in a local checkout.
---

# Verify Night Shift

Read the [feature map](features/README.md) before choosing a journey. Night Shift v0.3 runs on one PixiJS 8 WebGL canvas (`#game`). The fourteen orders include two tutorials and six story films. Options offers four free helpers. Glorbs buy cosmetics in Saucer Bay. The trophy room has three collections. Each run starts a private loopback Vite server and a fresh Chromium context. No account or seed data is needed.

## Launch

From the repository root, install the lockfile's dependencies if they are absent (in a `.t3/worktrees` checkout, link them with `ln -s /home/stone/dev/night-shift/node_modules node_modules`). The runner uses the same Vite configuration as `npm run dev`. It uses the media tooling's Playwright module if configured and otherwise resolves `playwright` from the checkout. Chromium must already be installed for the module in use.

```bash
source ~/.local/share/claude-media-tools/env.sh
ss -ltnp
.claude/skills/verify-night-shift/scripts/verify.mjs 5297 doctor-01 doctor
```

Choose a free loopback port and a fresh run ID. The runner binds that exact port. It holds the virtual clock during art decoding, then waits for the title transition to settle. `Doctor passed` reports the revision, artwork count and economy.

## Doctor

Every drive runs the same doctor first. It checks server ownership, HTTP 200, the visible canvas, the title scene, an empty save, a complete art preload and no browser errors. It records `provenance.art`, the economy and the Git revision in `trace.json`. Read that file and the command output before retrying a failed drive.

`game.stored()` follows the game's `isPreprodSite` check. The runner reads the current keys from `src/levels/save.ts` and `src/core/storage.ts`. Vite scans only `index.html` for dependencies, excluding old builds in `review/`. `LOAD_SECONDS` (default 90) bounds navigation, canvas readiness and loading.

The virtual clock protects normal journeys from racing image decoding. To test real startup speed or a stalled download, use an optimized build on a real-time clock and record when the loading scene appears and when the art arrives.

The context runs at 375×690 CSS px and DPR 1. `DSF=2` gives crisper captures but can stall software GL on pointer moves. To turn rendering off between evidence frames, `open()` sets `window.__nightShift.drawing = false` and `capture()` redraws the frame it reads. `DRAW=1` draws every stepped frame, for timing-sensitive visual checks.

## Drive

Run Farmer Doyle's chimney from the actual title → Work Orders → the opening film (skipped at (454, 53)) → memo → flight entry. The runner steers to the chimney ring, releases to hover, and drags Doyle out through the flue.

```bash
.claude/skills/verify-night-shift/scripts/verify.mjs 5297 chimney-01 farm_chimney --from-orders
```

An isolated room command opens `?room=`, checks the room identity and drives through pointer events. It verifies the report and saved result on a final delivery. When other specimens remain, as in `nora_side`, it verifies that flight resumes without a report. To try the laundry skylight, start a fresh run.

```bash
.claude/skills/verify-night-shift/scripts/verify.mjs 5297 skylight-01 laundry_skylight
```

For other features, save an ES module with a default `async (game) => { … }` export in `review/night-shift-verify/`. Run the relevant feature recipe in that function with Node's `node:assert/strict`.

```bash
.claude/skills/verify-night-shift/scripts/verify.mjs 5297 orders-01 ./review/night-shift-verify/orders.mjs
```

- `await game.open(path, scene)` opens a relative URL, waits for loading and transitions, then checks the scene. The defaults are `'/'` and `'title'`. Each journey begins at the usable title following doctor.
- `await game.tap(x, y)` sends a mouse press and release with a game frame for each event. `await game.drag(x1, y1, x2, y2, frames)` moves a held pointer over the specified frames and releases it. `down(x, y)`, `move(x, y, frames)`, and `up()` let you control the gesture directly. Values are logical pixels in the 540×960 canvas. The helper maps them through the canvas's 375×690 viewport and its letterbox.
- `await game.step(frames)` advances 1/60 s per frame. `await game.expectScene(name, settleFrames)` checks a transition and allows it to settle. Use the canvas's visible labels and geometry to pick input coordinates.
- `await game.flyRing(roomId)` uses the tutorial routes in `scripts/tutorial-approaches.cjs`. When spotted, it releases the pointer, waits one second and taps to respawn.
- `await game.pilotRoom(roomId)` verifies the active target and holds a real pointer at the pilot's suggested coordinates. It requires an asleep delivery and returns `{ result, next }`.
  - For a final delivery it checks the stamp and exactly one new saved report, captures it, reloads and opens Work Orders. Pass `{ keepReport: true }` to stay on the report. An unseen story film may start automatically once Vrell finishes.
  - For an intermediate delivery it checks that only this target was delivered, the active room cleared, flight resumed and neither report count changed.
  - A failed room produces a choice-card capture and a failed journey.
- `await game.nextScene(['report', 'flight'], maxFrames)` waits for any of several scenes, settles the transition and returns the one reached.
- `await game.goto(scene, arg, expected)` navigates inside the loaded page through `__nightShift.goto`, for example `goto('flight', 12)` or `goto('abduct', 'nora_side')`. It knows `title`, `workorders`, `upgrades` (the Saucer Bay in the helpers economy, so pass `'bay'` as `expected`), `options`, `bay`, `trophies`, `memo`, `flight`, `abduct`, `report` (demo statistics, unsaved without `persist: true`), `field-check` and `choice`. Films are reached with `?film=<id>` or by play. `memo` and `flight` skip the unlock check. Prefer it to a second `open()` on a busy host, where `page.goto` can time out.
- `await game.observe(() => …)` reads browser state through `window.__nightShift.scene`, `active`, and `save`. `game.save()` reads the live save and `game.stored()` reads the browser's localStorage. Use debug data for observation and pilot suggestions. Exercise navigation, movement, and purchases with pointer input.
- In dev and e2e builds, `?level=N` and `?flight=N` enter a memo or flight directly. N is the play order from 1 to 14 in `window.__nightShift.workOrders`. `?room=<id>` starts a fresh shift in the chosen room. `?film=<id>` plays a [story film](features/story-films.md) and returns to the title without marking it seen. `?economy=shop|helpers` selects the economy for that load. The default is `helpers`.
- Use `?reset=1` and `?unlock=1` only with disposable dev or e2e saves. The latter sets `allUnlocked` and raises the balance to at least 999 Glorbs. The flag persists on reload and invalidates lock checks. Use normal navigation to verify progression.
- Release builds ignore those fixtures and strip `allUnlocked` from the save. The language override `?lang=fr` or `?lang=en` works in all builds until the player selects a language.
- On `preprod.nightshift.starbugstone.com` or a local `/preprod/` path, Options has **Preprod: open all levels** for the session and the trophy room has a **Preprod · show all** preview. Both leave stored progress alone. The regular dev root and the production host hide these controls.

## Evidence

Artifacts go to `review/night-shift-verify/<run-id>/`, ignored by Git. Use `await game.capture('step-name')` for a PNG from `window.__nightShift.capture()`, which renders the frame and reads the WebGL canvas in one step. Never read `canvas#game` with `toDataURL` or `drawImage` on its own. A WebGL canvas is blank outside the frame that drew it. If you must read it directly, call `window.__nightShift.redraw()` first in the same `evaluate`. On WSL, a Playwright compositor screenshot can hang or fail under hardware GL. Software GL worked for a pre-launch capture before WebGL was ready. The PNG includes the visible game canvas and letterbox. Capture the entry, the meaningful in-progress action and the end state. For mutations, pair the visible result with the stored value and a fresh view after reload in the same context.

The helper keeps the checkout revision, URL entry point, virtual-time pointer actions, selected state and browser errors in `trace.json`. Use `game.record('observation', { … })` to add a feature-specific assertion payload. Expected navigation that lands on a different scene automatically produces `unexpected-entry.png` and fails. Report the entry point used and each unmet precondition. For a room opened directly, report that flight has zero simulated time and zero sightings.

## Cleanup

The runner closes its own browser and Vite instance, deletes its temporary profile and Vite cache, and writes the trace even if a check fails. It leaves the run's PNGs and trace in the evidence directory. After exit, check that `ss -ltnp "sport = :5297"` shows no listener for the chosen port and that `review/night-shift-verify/<run-id>/trace.json` and the captures still exist. If a process was forcibly terminated, remove only the matching runtime directory once its process is gone. Keep the evidence directory.

## Rendering checks

Use these when a change touches how something looks or how fast it draws. Rendering rules are in `docs/PIXI-MIGRATION.md`. Software GL (SwiftShader) is fine for the journeys above because the runner drives a virtual clock. For looks and frame times, use the real GPU on this WSL host: `GALLIUM_DRIVER=d3d12 LD_LIBRARY_PATH=/usr/lib/wsl/lib:$LD_LIBRARY_PATH GPUARGS='--use-angle=gl --ignore-gpu-blocklist --enable-gpu'`. The GL line printed by the bench shows which one you got.

Build the optimized test version with `npm run build -- --mode e2e --outDir review/e2e-build`. Serve it with `npm run preview -- --outDir review/e2e-build --port 5311 --strictPort`. Use that URL for the frame-time bench and full playthrough. The verification runner starts a dev server and already has access to fixtures.

- **Before/after looks.** Serve the base commit and the change on two ports, then run `node scripts/pixi/shots.mjs <url> <out-dir> name=/?room=dave_roof@1500 ...` against each. Open both PNGs. `/?room=<id>`, `/?unlock=1&flight=<n>` and `/?level=<n>` reach most screens; `__nightShift.goto(...)` reaches the rest.
- **Frame time.** `THROTTLE=1,6 PAGES=flight=3,room=dave_roof node scripts/pixi/bench-frames.mjs <url>` reports fps and `workP95`, the main-thread milliseconds per frame from the game's own `__nightShift.frameMs` ring. Run it on a quiet machine. Parallel browsers and test runs share the GPU and skew both numbers. At throttle 6, expect about 60 fps with `workP95` well under 16 ms.
- **Full playthrough.** `BASE=<url> node scripts/e2e-playthrough.cjs` plays the four tutorial routes, then every deep order in `workOrders`, through real pointer input. `ONLY=` takes a comma list of `tutorial`, `deep`, level ids or short names (`ONLY=birch_bakery,L10,L11,L12`). `PICKUP=1` takes each town pickup first where the runner has a driver (Birch Lane, the 1955 time car, the 1953 tripod leg) and then requires all four stars. A SPOTTED card is closed with a real tap (`FORCE_SPOT=1` raises one sighting per deep flight to prove that path). Each shift passes only with a report stamped *delivered* whose own Delivered star is lit, one more report and attempt in the save, and the same level record after a reload. A full run must play every registered order. Any failure, page error or console error exits 1 and is listed under `failures` in the JSON on stdout. Rendering is off between captures (`DRAW=1` to keep it), which keeps software GL near real time. Give a whole run the real GPU through `GPUARGS` where you can.
- **Context loss.** Run `node scripts/pixi/gl-restore.mjs <e2e build URL> review/gl-restore` on a static build. It checks the title, Work Orders, flight, both room layouts and the report. It also checks Work Orders, trophies, a memo and the report-to-memo path reached by real taps. The four modes exercise plain WebGL loss, Android-style background loss with blank canvases, canvases firing `contextrestored`, and `canvas2d` loss alone. Require matching frames and headers, no leftover text textures and a frozen game clock during loss (REGRESSIONS E24, E27).
- **Guard.** `tests/shell-pixi-only.test.ts` fails if code makes its own canvas or draws on one per frame.

## Helpers

[`scripts/verify.mjs`](scripts/verify.mjs) is executable. The commands above cover doctor, room entry, flight-to-room entry, and custom journey modules. `scripts/tutorial-approaches.cjs` supplies the tutorial flight approaches to both runners. `scripts/e2e-playthrough.cjs` plays whole shifts. Use it (against an e2e preview build) when a check needs a complete shift, and `verify.mjs` for menus, single rooms and virtual-clock evidence.

## Under load

When other agents share the host (load average 15–35), a cold Vite load can take minutes. Raise `LOAD_SECONDS` (it bounds the navigation, the canvas wait and the loading scene), navigate in-page with `game.goto(...)`, keep rendering off between captures (the default), and retry a run whose doctor timed out. Never `pkill -f` a pattern that also appears in your own command line. Kill by PID.

Use `/maintain-verification-skill` to update the map and rerun the affected paths when the game changes.
