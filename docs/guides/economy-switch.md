# Economy switch: helpers or the Beam Shop

Use this guide when you are asked to "switch back to the shop", "make helpers permanent", retune a helper or add a
cosmetic. `docs/GDD-15-helpers-and-saucer-bay.md` holds the design and the user's decisions. The guards are rows L24
and G1 to G3 of `docs/REGRESSIONS.md`.

The user, 2026-11-28: "This may either be temporary or definitive depending on testing and player feedback so leave
the options to change back." So both economies stay in the code, and every test run covers both.

## The switch

The switch is one line in `src/levels/economy.ts`:

```ts
export const ECONOMY: Economy = 'helpers'; // or 'shop'
```

| | `'helpers'` (shipped 2026-11-28) | `'shop'` (the v0.1 game) |
| --- | --- | --- |
| Gameplay aids | Free toggles in Options › Helpers (`SaveData.helpers`), off by default | Bought once in the Beam Shop (`SaveData.upgrades`, 25 / 35 / 80 Glorbs) |
| Work Orders amber button | Saucer Bay (`toBay`) | Beam Shop (`toUpgrades`), which has a Saucer Bay link |
| `toUpgrades()` | opens the Saucer Bay instead | the Beam Shop |
| Options | sound, language, Helpers with the disclaimer | sound, language, a line pointing at the Beam Shop |
| Lower Town Detection | a helper (fuse ×1.5) | does not exist |
| Hush Drive | rooms only | rooms + flight fuse 1.25 s (`hush_flight`) |
| Saucer Bay | yes | yes |
| Refund note on Work Orders | once, after a migration | never |

Dev and e2e builds also take `?economy=shop` or `?economy=helpers` in the URL (`Game.economy`).
`window.__nightShift.economy` says which economy is running. Production builds ignore the URL and use `ECONOMY`.
Tests pick the economy per call (`activeAids(save, economy)`, `canBuy(save, id, economy)`, a fake shell's `economy`),
so both economies are tested whatever `ECONOMY` says.

## Save rules in each direction

`settleEconomy(save, economy)` runs on every load (`Game` constructor) and is idempotent. Never write another
migration path. Extend this one.

- **Shop to helpers.** `settleEconomy` refunds every upgrade in `save.upgrades` at its `UPGRADES` price, removes it
  from `upgrades` and switches its helper on. `economyNote` records the refunded Glorbs and the helper names. Work
  Orders shows the note once (`EconomyNoteCard`), and `dismissEconomyNote` clears it.
- **Helpers to shop.** Nothing changes. Helpers stay in the save, unused. Nothing is granted or charged. The player
  buys again with the refunded Glorbs.
- **No double pay.** Only a purchase puts an upgrade in `upgrades`, and only a refund takes it out, so each refund
  matches one purchase. Before you change an upgrade's price, record the price paid with each purchase. Otherwise
  old saves are refunded at the new price.
- `validateSave` itself still refunds the Afterburner, which was withdrawn in v2 (`RETIRED_UPGRADES`).
- Cosmetics are the same in both economies. A progress reset clears purchases and helpers, and keeps sound and
  language.
- Old saves and the shop economy need `upgrades`, so it stays readable. Never drop the field.

## What must never change

- **The balanced game has no helpers.** `npm run difficulty`, `difficulty:release`, the beeline gate, the every-ring
  matrix, and the lock-window and entrance guards all run with empty aids (`new Set()` or `[]`). Never pass helpers
  or upgrades to them, in either economy.
- **Helpers never touch a detector.** Cones, barks, beams, edges and timings are the same with every helper on.
  In flight, an aid may change only `suspicionMultiplier` (the fuse fill rate).
  `tests/levels-helpers-beeline.test.ts` lists the only modules allowed to read an aid.
- **Cosmetics never touch gameplay.** Looks reach views through `GameContext.saucerLook`. No sim, autopilot, room or
  level-run module may import `src/levels/cosmetics.ts` or read `saucerLook` (`tests/flight-cosmetics.test.ts`).
  Hitboxes, speed and every other gameplay value stay the same.
- **Tell-safe looks.** No paint or trail colour reads as red or amber (`readsAsTell`). No cosmetic glows,
  so none uses an additive blend. The stock glows (mint aura, rim lamps, shield) stay. Every draw has a primitive
  fallback.
- **Nothing gameplay has a price in the helpers economy** (REGRESSIONS G1).
- **The rank badge is earned, never sold.**

## Helpers and the obvious path

Read this section before you retune a helper. These results were measured on 2026-11-28 with every aid on:

- Any fuse stretch lets a naive beeline or a straight hold win on 10 or more of the 14 levels. That covers every
  stretch from ×1.1 up, and the old Hush Drive's 1.25 s.
- Beam Dampener alone lets a direct drag deliver the specimen asleep in two rooms. With Hush Drive as well, it is
  seven rooms.
- A drain-only flight helper, where the meter recovers 1.5 to 2 times faster out of sight, keeps 13 of 14 levels
  shut. L8's itinerary still wins.

So the game with helpers on is not shut against naive play. The test pins it instead: `HELPERS_ON_OPEN` in
`tests/levels-helpers-beeline.test.ts` lists what every aid on opens, per economy.

- A helper change, a retune or a new level that changes the table fails the test. Run the test, read what changed,
  update the table on purpose, and say so in your report. Never loosen the helpers-off guards to fit a helper.
- The user has not yet decided between these helpers and weaker ones that keep every naive win shut (GDD-15, open
  question).

## Commands

Run all of these for each economy you ship. Run them for both economies when you change the switch, a helper or the
save:

```bash
npm run typecheck
npm test                       # includes npm run difficulty (6 seeds) and both economies' guards
npm run difficulty:release     # 20 seeds, every level, helpers off
npm run build
```

These tests cover the economy:

- `tests/levels-economy.test.ts`: the switch, the migration both ways and the random walk.
- `tests/ui-economy-screens.test.ts`: both economies' Options, Work Orders, Beam Shop, Saucer Bay, refund note and
  copy fit.
- `tests/levels-helpers-beeline.test.ts`
- `tests/flight-cosmetics.test.ts`
- `tests/ui-bay-prices.test.ts`
- `tests/levels-save*.test.ts`

For the browser check, run `npm run build -- --mode e2e`. Then open `/?unlock=1&economy=shop` and `/?unlock=1`, and
follow `.claude/skills/verify-night-shift/SKILL.md`.

## Before you ship a switch

1. Change `ECONOMY`, and the `ECONOMY` expectation in `tests/levels-economy.test.ts` ("ships the helpers economy").
2. Run every command above. Both economies' tests must pass.
3. Capture these screens at 375×690 in EN and FR, into `review/<task>/`: Options, Work Orders, and the Beam Shop or
   the Saucer Bay. In the helpers economy, also capture the refund note on an old save that owned upgrades.
4. Update the docs: this guide's table if behaviour changed, `docs/GDD-15-helpers-and-saucer-bay.md`, the
   REGRESSIONS rows L24 and G1 to G3, `docs/NEW-LEVEL-CHECKLIST.md`, and the release notes in EN and FR
   (`docs/RELEASE-NOTES-*.md`). Say plainly what players get back. For a switch to helpers: "Your Glorbs are
   refunded and those helpers start switched on." For a switch to the shop: "Helpers are gone. The Beam Shop sells
   the upgrades again. Nothing you bought is lost."
5. Put new strings in EN and FR under a `// v0.2 helpers & bay` anchor, or a newer one. Neon reviews them.

## Adding a cosmetic

1. Add the cosmetic to `COSMETICS` (`src/levels/cosmetics.ts`) with a price.
2. Add its EN and FR name and description to `tr().bay.items`.
3. For an ornament, add an art key to the APPEND section of `src/art-manifest.ts` and a painted fallback to
   `src/flight/views/saucer-paint.ts`.
4. Run `tests/ui-bay-prices.test.ts`. It must pass. When the season's pay changes, re-measure `CASUAL_SEASON` from
   the release sweep.
