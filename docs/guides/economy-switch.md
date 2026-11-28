# Economy switch: helpers or the Beam Shop

For agents asked to "switch back to the shop", "make helpers permanent", retune a helper, or add a cosmetic.
Design and the user's decisions: `docs/GDD-15-helpers-and-saucer-bay.md`. Rows: `docs/REGRESSIONS.md` L24, G1–G3.

The user, 2026-11-28: "This may either be temporary or definitive depending on testing and player feedback so leave
the options to change back." So both economies stay in the code, tested on every run.

## The switch

One line, `src/levels/economy.ts`:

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

Dev and e2e builds also take `?economy=shop` or `?economy=helpers` in the URL (`Game.economy`;
`window.__nightShift.economy` says which runs). Production builds ignore it and use `ECONOMY`. Tests pick the economy
per call (`activeAids(save, economy)`, `canBuy(save, id, economy)`, a fake shell's `economy`), so both economies are
tested whatever `ECONOMY` says.

## Save rules in each direction

`settleEconomy(save, economy)` runs on every load (`Game` constructor) and is idempotent. Never write another
migration path; extend this one.

- **shop → helpers:** every upgrade in `save.upgrades` is refunded at its `UPGRADES` price, removed from `upgrades` and
  its helper switched on. `economyNote` adds up the Glorbs and names; Work Orders shows it once (`EconomyNoteCard`)
  and `dismissEconomyNote` clears it.
- **helpers → shop:** nothing changes. Helpers stay in the save, unused; nothing is granted or charged. The player buys
  again with the refunded Glorbs.
- **No double pay:** only a purchase puts an upgrade in `upgrades`, and only a refund takes it out, so each refund
  matches one purchase. If you ever change an upgrade's price, record the price paid with the purchase first, or
  old saves get refunded the new price.
- **Afterburner** (withdrawn in v2) is still refunded by `validateSave` itself (`RETIRED_UPGRADES`).
- Cosmetics are the same in both economies. A progress reset clears purchases and helpers, keeps sound and language.
- `upgrades` stays readable: old saves and the shop economy need it. Never drop the field.

## What must never change

- **The balanced game has no helpers.** `npm run difficulty`, `difficulty:release`, the beeline gate, the every-ring
  matrix, the lock-window and entrance guards all run with `new Set()` / `[]` aids. Never pass helpers or upgrades
  to them, in either economy.
- **Helpers never touch a detector.** Cones, barks, beams, edges and timings are the same with every helper on.
  In flight an aid may change only `suspicionMultiplier` (the fuse fill rate); `tests/levels-helpers-beeline.test.ts`
  lists the only modules allowed to read an aid.
- **Cosmetics never touch gameplay.** Looks reach views through `GameContext.saucerLook`; no sim, autopilot, room or
  level-run module may import `src/levels/cosmetics.ts` or read `saucerLook` (`tests/flight-cosmetics.test.ts`).
  Hitboxes, speed and every gameplay value stay put.
- **Tell-safe looks.** No paint or trail colour reads as red or amber (`readsAsTell`), no cosmetic glows (no
  additive blend), the stock glows (mint aura, rim lamps, shield) stay, and every draw has a primitive fallback.
- **Nothing gameplay has a price in the helpers economy** (REGRESSIONS G1).
- **The rank badge is earned, never sold.**

## Helpers and the obvious path (read before retuning a helper)

Measured 2026-11-28 with every aid on: any fuse stretch (×1.1 and up; the old Hush Drive's 1.25 s too) lets a
naive beeline or a straight hold win on 10+ of 14 levels, and Beam Dampener alone lets a direct drag deliver
asleep in two rooms (with Hush Drive, seven). A drain-only flight helper (the meter recovering 1.5–2× faster out of
sight) keeps 13 of 14 shut (L8's itinerary still wins). So the helpers-on game is pinned, not shut:
`HELPERS_ON_OPEN` in `tests/levels-helpers-beeline.test.ts` lists what every aid on opens, per economy.

- A helper change, a retune or a new level that changes the table fails the test. Run it, read what changed, and
  update the table on purpose, saying so in your report. Never touch the helpers-off guards to make room.
- The user has not yet decided between these helpers and weaker, shut-tight ones (GDD-15, open question).

## Commands

Run all of these for each economy you ship, and both when you change the switch, a helper or the save:

```bash
npm run typecheck
npm test                       # includes npm run difficulty (6 seeds) and both economies' guards
npm run difficulty:release     # 20 seeds, every level, helpers off
npm run build
```

Tests that cover the economy: `tests/levels-economy.test.ts` (switch, migration both ways, the random walk),
`tests/ui-economy-screens.test.ts` (both economies' Options, Work Orders, Beam Shop, Saucer Bay, note, copy fit),
`tests/levels-helpers-beeline.test.ts`, `tests/flight-cosmetics.test.ts`, `tests/ui-bay-prices.test.ts`,
`tests/levels-save*.test.ts`. Browser check: `npm run build -- --mode e2e`, then open
`/?unlock=1&economy=shop` and `/?unlock=1` and follow `.claude/skills/verify-night-shift/SKILL.md`.

## Before you ship a switch

1. Change `ECONOMY`, and the `ECONOMY` expectation in `tests/levels-economy.test.ts` ("ships the helpers economy").
2. Run every command above. Both economies' tests must pass.
3. Capture at 375×690, EN and FR: Options, Work Orders, the Beam Shop or the Saucer Bay, and the refund note on an
   old save that owned upgrades (helpers economy), into `review/<task>/`.
4. Update the docs: this guide's table if behaviour changed, `docs/GDD-15-helpers-and-saucer-bay.md`, the
   REGRESSIONS rows L24 and G1–G3, `docs/NEW-LEVEL-CHECKLIST.md`, and the release notes (EN and FR,
   `docs/RELEASE-NOTES-*.md`). Say plainly what players get back: "Your Glorbs are refunded and those helpers start
   switched on" (to helpers), or "Helpers are gone; the Beam Shop sells the upgrades again; nothing you bought is
   lost" (to shop).
5. Copy: new strings go in EN and FR under a `// v0.2 helpers & bay` (or newer) anchor; Neon reviews them.

## Adding a cosmetic

Add it to `COSMETICS` (`src/levels/cosmetics.ts`) with a price, EN+FR name and description in `tr().bay.items`, and
for an ornament an art key in the `src/art-manifest.ts` APPEND section plus its painted fallback in
`src/flight/views/saucer-paint.ts`. Keep `tests/ui-bay-prices.test.ts` green; when the season's pay changes,
re-measure `CASUAL_SEASON` from the release sweep.
