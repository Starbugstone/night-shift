# Deep shifts

Every order after the two tutorials is a live shift. Zib usually hovers in a ring to lock on, then
guides each sleeper through a multi-room interior. In **Prior Contact** he has 100 seconds to collect two members
of each roaming troop and extract Echo from the cave. Krix is the optional town pickup. Detectors (cones, cameras,
lights, poets, cows…) fill the Suspicion fuse. When it fills, tap through the SPOTTED card to respawn.
Watch the sunrise, storm or demolition deadline. The bakery instead times the shift against par. Each map
has one optional town pickup, hinted in the memo.

## Sub-features

- `deep-flight` — HUD clock, specimen tracker, rings with route labels, minimap, the pause button at (46, 47).
- `deep-spotted` — The SPOTTED card waits for a tap (skippable after 0.9 s, `SPOT_SKIP`). The clock is charged only for the first 1.35 s (`SPOT_HOLD`).
- `deep-legs` — Delivering a specimen with others still to fetch returns to flight at that ring (a checkpoint) without filing a report. The last delivery files it. In EN and FR, deliver Nora via `nora_side`. Stay by her garage until the delivery banner clears. Check that the neighbours get a full line about her keys, then another about her list. Check the clock tower in 1955 too, where the chips sit close to the roof.
- `deep-rooms` — Scrolling interiors with timed doors, second sleepers, lasers, cameras, moisture (Bubbles), probes (L6), the swell (L7), the 1122 gates and the 1953 Martian probe, inspection lamp and swinging bell clapper.
- `deep-pause` — The pause button (flight (46, 47), room (474, 47)) stops the clock and lays a card over the shift. In flight: **Resume** (270, 464), **Options** (270, 550), **Abandon shift** (270, 636). In a room: **Resume** 464, **Restart room** 550, **Options** 636, **Leave this room** 722, **Abandon shift** 808. The card is the scene manager's `over`, so the reported scene stays `flight` or `abduct`. Hiding the tab opens it too. Abandoning from the retry screen asks first.
- `deep-choice` — After a failed room, or **Leave this room** on the pause card, **Retry** at (270, 598), **Back to flight** at (270, 714), **Abandon** at (270, 802), **Options** at (270, 880). Buttons enable after 0.35 s. A room failure pauses the shift without filing a report.
- `deep-pickup` — Hover on a pickup until the mint lock ring fills (`PickupLook`). The 1955 time car moves. Krix is an outdoor catch on L8.
- `deep-deadline` — Running out of clock files a failed report (stamp `sunrise`, `storm` or `demolition`).
- `deep-practice` — The bakery memo offers the **Field Check** practice and the 2199 memo a recital practice, at (142, 894). On those memos **Start shift** moves to (394, 894). The Field Check card (`field-check`) has its primary button at (270, 785) and **Skip the practice** at (270, 876). It also follows L2's first delivery (after the `probation` film). It ends where it opened (the memo, or the bakery memo after L2) and files no report or trophy.
- `deep-finale` — The first 2199 delivery's report rolls the `outro` film (**Roll the film**, or by itself after Vrell's comment), then Work Orders. Afterwards the 2199 memo shows **Watch film** (88, 894), the recital practice (248, 894) and Start shift (430, 894). The older `dispatch-finale` scene (`src/ui/dispatch-finale.ts`) is no longer routed.

## How to get to it (user POV)

- Clock in, scroll the Work Orders, tap an unlocked deep card, then **Start shift** at (400, 894).
- The first 1955 delivery opens 1122 and 1953. **Next** continues to 1122. Work Orders lets the player choose either era first. Deliver both to unlock 2199.
- `?flight=N` opens order N's flight directly (no unlock check in dev/e2e builds). `?room=<id>` opens one room with zero flight time.

## Driving it with Playwright

Use an e2e preview build (`npm run build -- --mode e2e --outDir review/e2e-build`, then `npm run preview -- --outDir review/e2e-build --port <port> --strictPort`) and the media tooling's Playwright.

- **Whole shift.** `BASE=http://127.0.0.1:<port>/ ONLY=<level id> node scripts/e2e-playthrough.cjs`. It uses the flight autopilot and real pointer input through one route per target, taps through SPOTTED cards and the choice screen, and fails unless the report is stamped *delivered*, the save gains one report and one attempt, and the level record survives a reload. Captures land in `review/e2e/`.
- **Town pickup.** Add `PICKUP=1` for Birch Lane (corridor plus the live pickup position), 1955 (time car pilot) or 1953 (tripod leg pilot). The run must then earn all four stars.
- **One room.** `.claude/skills/verify-night-shift/scripts/verify.mjs <port> <run> <room id>` opens `?room=<id>`, pilots it and checks the report and save. In a multi-specimen shift (for example `nora_side`) it checks the return to flight and that no report was filed. Inside a journey use `game.goto('abduct', '<room id>')` to stay in the loaded page.
- **A failure on purpose.** In a journey, open a room and drive into its hazard (a laser, a camera, a sleeper's wake radius). Read `active.debug.result()` before the scene changes and compare its `failReason` with the warning on screen, then check the choice screen and that `(await game.save()).reports` did not change. Wake Mabel, then Crumb. The caption should follow whoever woke up onto the retry screen, with a matching reply from Vrell. An alarm alone should show no wake caption.
- **Headless proofs.** `tests/flight-autopilot.test.ts` flies every deep map in `LEVELS` (Birch Lane, L8 and L11 have their own drivers, named in the test); `tests/abduct-*.test.ts` and `npm run difficulty` cover rooms, hard rules and difficulty bands.

## Gotchas

- To close the SPOTTED card, release and press again after 0.9 s.
- `run.phase` is gone by the time the report shows (the run is cleared). Read the report's `model.stamp` and `outcome.stars` instead.
- `?unlock=1` opens every order, so it cannot prove era unlocks. Play the prerequisite shift in the same context for that.
- The 1955 time car starts parked and launches at 13 s. Match its velocity for 0.75 s between 15 and 20 s to catch it.
- The L12 practice recital and the Field Check write no report. Field Check marks `fieldCheckSeen` when played or skipped.
