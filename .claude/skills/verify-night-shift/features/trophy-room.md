# Trophy room

The Bureau Evidence Locker has 113 exhibits across three tabs (see `docs/GDD-9-trophy-room.md`).
The 65 room souvenirs, including the Field Check catalogue, fill two pages of up to 48 exhibits.
The Field finds tab holds the 13 town pickups. The Specimen Archive has a photo and a dossier for each of the 35 sleepers.
The title shows the combined count as `Trophy room · found/113`.

## Sub-features

- `trophies-open` — From the title (270, 777) or the Work Orders trophy icon (492, 48). Back at (48, 45) returns where it opened.
- `trophies-tabs` — **Souvenirs · n/65** (103, 112), **Field finds · n/13** (270, 112), **Specimens · n/35** (437, 112). Wing arrows at (68, 238) and (472, 238).
- `trophies-locks` — An unowned exhibit of a locked, never-flown order shows a padlock, `#????` and classified text (**Classified**), with no silhouette, name, route or hunt. An open or already attempted order shows the silhouette and its memo hint. Owned exhibits always show.
- `trophies-detail` — Tap an exhibit for its card (name, catchy description, provenance). Swipe or use the side chevrons (28, 480) and (512, 480) to move between exhibits. The card's close button and **Go get it** move with the card's content. Read `active.closeBtn` and `active.huntBtn` (`x`, `y`, `w`, `h`) to locate them.
- `trophies-specimens` — A filed specimen shows its photo (the first capture's room backdrop, or a night sky for outdoor specimens), age, height, weight, biography and capture history. Compare the personal notes at zero, one and multiple probes in both languages. The **PROBED** stamp starts at one. Check a tenth visit with zero probes too. Both visit addenda should fit alongside the pending note. Swipe to the next file and check that the joke changes. Open silhouettes get a clue. Locked files stay classified.
- `trophies-hunt` — A missing souvenir or field find whose order is open shows **Go get it**, which opens that order's memo with the hunt target marked on the souvenir's entry ring or the town pickup. The flight keeps its normal spawn. A field find filed on a failed shift offers **Bring it home for ★** until its star is earned. Specimens and locked orders have no hunt.

## How to get to it (user POV)

- Title → **Trophy room**, or Work Orders → trophy icon.
- Reports file souvenirs from completed rooms, town pickups even on failed reports and specimens on each delivery.

## Driving it with Playwright

- **Open and tabs.** `await game.tap(270, 777); await game.expectScene('trophies')`, then tap each tab and capture. On a fresh save every count is 0. L1 exhibits show silhouettes or **Not yet collected** with the memo hint, and L2 onwards (locked, never flown) show padlocks.
- **Locked card.** On Field finds tap a locked order's card and capture the padlock and **Classified** status with no **Go get it** (`active.huntBtn.visible === false`).
- **After a delivery.** Deliver a room through a journey (for example `game.pilotRoom('farm_chimney')`), open the trophy room and check Doyle's archive card and photo (Specimens, then his slot), with `(await game.stored()).specimens.doyle` (`count`, `room`, `first`, `probes`, `probed`). Check a souvenir only when the run's `itemsStolen` named one. Reload and check the counts stay.
- **Go get it.** Open a missing exhibit whose order is open. Call `await game.capture('hunt-card')` to render the layout, then tap the centre of `active.huntBtn` and expect `memo` for that order, then **Start shift** and capture the hunt marker on the ring or pickup.
- **Inspect without a long run.** `window.__nightShift.goto('trophies')`, then `active.debug.setRoom('town')`, `debug.select(itemId)`, `debug.selectTown(id)` or `debug.selectSpecimen(id)` open a wing or a card directly; `debug.foundCount`, `townFoundCount` and `specimensFound` read the counts.
- **Headless proofs.** `tests/ui-trophies*.test.ts` walk every room and level to check that every souvenir, town pickup and specimen has a slot with EN and FR text. The hunt checks live in `tests/ui-trophies-hunt*.test.ts`. The preprod preview checks live in `tests/ui-trophies-preview.test.ts`.

## Gotchas

- Probes have no effect on stars, Glorbs or unlocks. `recordSpecimens` in `src/levels/progress.ts` rolls on every delivery (about 50%) and keeps the **PROBED** stamp after the first hit. AGENTS.md describes a single roll on first delivery. Record the observed counts on repeat visits.
- A field find seen on a failed report still counts as found. The fourth star needs the pickup on a successful run.
- Field Check practice files no trophy.
- On the preprod host or the local `/preprod/` path, **Preprod · show all** at (418, 910) previews every exhibit as found, display only and never saved.
