# GDD-15 · Helpers and the Saucer Bay (v0.2, 2026-11-28)

The user's decisions are quoted in `review/helpers-bay/decisions.md` (not in git). In short: the Beam Shop sold three
gameplay upgrades for Glorbs, which changed a balance nobody tuned for. They become free **helpers** in an Options
screen, and Glorbs buy **visual-only** saucer looks in the **Saucer Bay**. The change must be reversible (user,
2026-11-28: "This may either be temporary or definitive depending on testing and player feedback"), so one config
line switches back to the old shop: `docs/guides/economy-switch.md` says how and what to run.

## Economy switch

`ECONOMY` in `src/levels/economy.ts` is `'helpers'` (the default) or `'shop'`. In the shop economy the helpers
disappear (Options keeps sound and language and points at the Beam Shop) and the old shop sells the upgrades as in
v0.1. The Saucer Bay stays in both economies: Work Orders opens it in the helpers economy, the Beam Shop links to it
in the shop economy. Table and save rules: the guide.

## Helpers (helpers economy)

Options › Helpers opens with Vrell's disclaimer: every shift is balanced to be beaten without helpers; stars and
Ghost still count. Four free toggles, all off by default, saved in `SaveData.helpers` (a setting: stored like sound
and language, cleared by a progress reset):

| Helper | Where | Effect |
| --- | --- | --- |
| Beam Dampener | rooms | specimens' limbs swing about 30% less (the old upgrade, unchanged) |
| Hush Drive | rooms | wake meters fill 25% slower, indoor cameras 20% slower. Its old flight part (fuse 1.25 s) is **dropped** in the helpers economy: Lower Town Detection is the flight helper |
| Snooze Ray | rooms | once per building, a double-tap takes 40 off every wake meter (the old upgrade, unchanged) |
| Lower Town Detection | flight | the spotting fuse lasts 1.5× as long (`LOW_DETECTION.fuse` in `src/flight/sim.ts`). Cones, barks, beams, edges and timings never move |

The earlier proposal also said "suspicion ×0.75". The game has one flight meter, the fuse, so this build applies
the ×1.5 fuse only: stacking ×0.75 on it would make it ×2 and contradict the "1.5×" the toggle shows.

Every band and guard is measured with no helpers and no upgrades in both economies: `npm run difficulty`,
`difficulty:release`, the beeline gate, the every-ring matrix, the lock-window and entrance guards. "No straight-line
win" and "every entrance accessible" hold exactly as before.

### Helpers and the obvious path (open question for the user)

The brief asked for a guard that naive beelines still fail with every helper on. Measured on 2026-11-28 (the
evaluator's beeline gate, every-ring matrix and direct room drags, every level in `LEVELS`), no helper that really
helps passes it:

| Aid, alone or as named | Levels or rooms where the obvious path then wins |
| --- | --- |
| Fuse ×1.1 / ×1.25 (the old Hush Drive) / ×1.5 | 10 / 11 / 13 of 14 levels (flight) |
| Drain-only flight helper (the fuse recovers 1.5–2× faster out of sight, no longer fuse) | 1 of 14 (L8's itinerary) |
| Beam Dampener alone / Hush Drive alone / Snooze Ray alone | 2 rooms / 0 / 0 |
| All three room helpers (Beam Dampener at 0.956, 0.97, 0.975 or 0.98 velocity keep) | 7 / 4 / 3 / 2 rooms |

The levels are tuned with the straight line's exposure right at the catch time, so any extra tolerance opens it.
This build keeps the user's helpers as described (the three upgrades unchanged, Lower Town Detection ×1.5) and pins
what every aid on opens (`HELPERS_ON_OPEN`, `tests/levels-helpers-beeline.test.ts`): the helpers-on game is easier on
the obvious path by design, and any change shows. A hard guard in the same file checks that no detector, autopilot,
route or level code reads an aid. The old shop economy already opened 12 levels this way before anyone measured it.
If the user prefers helpers that keep every straight line shut, the shape that comes closest is a drain-only Lower
Town Detection and no Beam Dampener with Hush Drive together; that needs their call.

### Where Options is

The gear at the top right of the title, the gear beside Work Orders' amber button, and an **Options** button on
both "gave up in a room" screens (the tutorial "Shift paused" and the deep "Retry" choice), which return to that
screen: the player who just failed is the one who looks for help. It is not in flight: flight has no pause screen,
and Quit leaves the shift straight to Work Orders. A mid-flight Options would need a pause overlay that freezes the
sim, the sunrise clock and the hazards' clocks, which is its own task.

## Saves and migration

New `SaveData` fields, each in `SAVE_FIELD_TYPES` and `SAVE_FIELD_USABLE` with broken shapes in
`tests/levels-save-shapes.ts`: `helpers: HelperId[]`, `cosmetics: { owned, equipped }` (progress), and
`economyNote?: { glorbs, helpers }` (the one-time refund note). `upgrades` stays: what the shop economy sold; empty
in the helpers economy after the first load. `settleEconomy` (shop → helpers: refund once, switch on, note) runs on
every load and is idempotent; the guide has both directions and the no-double-pay argument.

## Saucer Bay

Visual only. Tap a card to try it on in the preview (the same `SaucerView` flight draws), then **Buy** (it is worn
at once), **Wear it** or **Take it off**. Three shelves: Paint, Ornament, Trail. Equipped looks show in tutorial and
deep flight, in the bay, and on the title's side-view saucer (paint). Trails show only at speed and never with
reduced motion, like the stock trail; in the bay the saucer flies a slow circle on the trail shelf so it shows.

Tell-safe rules (`tests/flight-cosmetics.test.ts`): no paint or trail colour is a saturated red or amber (hue 330°–60°
with HSL saturation above 45%); nothing a look adds glows; the mint aura, rim lamps, shield and fuse ring are drawn
as before; every draw has a primitive fallback. Ornaments are small and matte (a yellow duck's orange beak is the
largest warm area), sit on the rim's top right and never over the fuse ring.

| Shelf | Item | Glorbs |
| --- | --- | ---: |
| Paint | Bureau Teal (stock) | 0 |
| | Moonlight Chrome | 90 |
| | Grape Soda | 110 |
| | Arctic Frost | 110 |
| | Racing Stripes | 140 |
| | Cow Print | 160 |
| | Deep Space | 190 |
| Ornament | Rubber Duck | 70 |
| | Fluffy Slipper | 80 |
| | Chrome Toaster | 100 |
| | Tiny Monolith | 130 |
| Trail | Mint Streaks (stock) | 0 |
| | Stardust | 90 |
| | Bubble Wake | 100 |
| | Lavender Ribbon | 110 |
| | **Total** | **1480** |

Earnings, measured: Season 1 pays 1160 Glorbs for every star on a first pass and 390 for deliveries alone (from the
pay rules over `LEVELS`). The 20-seed release sweep's casual model banks about 712 Glorbs over the twelve deep shifts'
first passes (skilled 789), plus about 60 from the tutorials: about **770** before town pickups and replays. A casual
season buys about half the catalogue, a perfect first pass about 78%, and deliveries alone three looks.
`tests/ui-bay-prices.test.ts` holds those ratios.

The ornament SVGs (`flight/ornament_*`) are placeholder art drawn by the bay code; an art pass may replace them at
the same keys and sizes. The rank badge is earned and never sold.

## Decisions (user, 2026-11-28)

- Helpers make the game easier by design: with every helper on, straight lines win on many levels, and that is accepted.
  Bands and hard rules are always measured with helpers off; `HELPERS_ON_OPEN` pins what every helper on opens, so any
  change shows up in review.
- No pause menu in flight: Quit, then Options from Work Orders, is enough.
