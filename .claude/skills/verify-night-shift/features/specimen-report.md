# Specimen Report and save

A shift ends when the last target is aboard or the deadline passes. Its report shows the stamp, statistics, stars, Glorbs, Vrell's verdict and a cover story. His portrait moves when he speaks unless reduced motion is enabled. Check for promotions, unlocks and a tabloid headline after two or more sightings. A failed or abandoned room opens the choice card and leaves the shift in progress.

## Sub-features

- `report-stamp` appears in `active.model.stamp` while the scene is `report`. Expect `delivered`, `failed` or the deadline that expired (`storm` in 1955, `demolition` in 2199, otherwise `sunrise`).
- `report-stars` uses `computeStars(level, summary)` in `src/levels/progress.ts`. Compare the report with `DeepRun.summary()` for every order, including both tutorials.
  1. **Delivered** requires every specimen before the deadline. Prior Contact uses a quota.
  2. **Still asleep** requires Doyle or Larry to sleep through the tutorial. Other orders award **Ghost** for no sightings and no failed rooms. Prior Contact counts sightings only.
  3. **Night owl** requires finishing within `elapsedParSec` on the tutorials and Birch Bakery, or with at least `parMarginSec` left otherwise.
  4. Collect the named town pickup and deliver the order. Doyle has no pickup, so his report shows three stars.
- `report-pay` awards zero Glorbs on failure. Delivery pays `(5 + 10 × new stars + 2 × stars earned again) × multiplier`. The tutorials pay ×1 and the other orders pay ×2.
- `report-save` increases `reports` and the level's `attempts` by one. The save combines stars across attempts and keeps the best delivery time including fractions. Work Orders rounds up. Even a failed deadline files the souvenirs, town find and specimens already aboard.
- `report-actions` offers **Retry** at (140, 888) for a fresh flight. The right button at (394, 888) follows the first applicable row.

| Condition | Button and destination |
| --- | --- |
| Delivery with an unseen film (L2, L4, L7, L8 or L12) | **Roll the film**. The report also rolls it automatically after Vrell's comment. Continue below after the film. |
| Larry delivered and the practice offer still due | **Field Check**, then the bakery memo |
| Delivery with another eligible order | **Next** opens the memo chosen by `continueIndex`, including the eras. |
| Failure or end of season | **Work orders** |

## How to get to it (user POV)

- Finish a tutorial room, or the last specimen of a deep shift, or let a deep shift's clock run out.
- A room fixture (`?room=<id>`) runs the room in a fresh shift, with zero flight time and sightings. On L1/L2 it files the one-specimen (training) report.

## Driving it with Playwright

- **Capture and score.** Run `await game.pilotRoom(id, { keepReport: true })` from an active room, or let `scripts/e2e-playthrough.cjs` finish a shift. While the scene is `report`, read `active.model.stamp`, `active.model.delivered` and `active.outcome.stars` (this attempt's stars). `pilotRoom()` already waits through the transition and reveal, then captures the report. On a manual run you can also tap (270, 430) to skip the reveal.
- **Check the save.** Compare `await game.stored()` with `await game.save()`. Check that `reports` and the level's `attempts` each went up by one, and the Glorb change matches the pay rule above.
- **Reload.** Run `await game.open(); await game.tap(270, 686); await game.expectScene('workorders')`, then compare the level record and capture the card's stars and best time. `pilotRoom()` does this unless you set `keepReport`. The full e2e runner compares the save after a reload without opening Work Orders.
- **Navigation.** After the reveal, tap Retry and expect `flight` (a new attempt of the same shift). In another run, tap Next and expect the next memo or `workorders`. On Larry's first delivery, follow `?room=laundry_skylight`, `pilotRoom('laundry_skylight', { keepReport: true })`, tap (394, 888) → `film` (`active.id === 'probation'`), Skip (454, 53) → `field-check`, Skip the practice (270, 876) → `memo` (the bakery), with `filmsSeen` and `fieldCheckSeen` stored and no extra report.
- **Abort side effects.** Record `await game.stored()`, tap a room's Restart at (474, 47), and check the room-choice card (`choice`) leaves storage unchanged.

## Gotchas

- The Work Orders stars are cumulative. The report's are this attempt's. A delivered level stays delivered after a later failed attempt.
- The deep run (`__nightShift.run`) is cleared when the report opens. Read the report model.
- Capture a report with a film due before Vrell finishes. The 2199 `outro` leads back to Work Orders.
- `goto('report', …)` shows demo statistics and writes no save unless `persist: true`. Use real play for scoring and persistence checks.
