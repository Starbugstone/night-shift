# Helpers and Saucer Bay

In the `helpers` economy, the four free helpers in Options start switched off. Glorbs buy only cosmetics in the Saucer Bay. See `src/levels/economy.ts` and `docs/GDD-15-helpers-and-saucer-bay.md`. The older Beam Shop remains available through a dev or e2e fixture (`docs/guides/economy-switch.md`).

| Helper (Options) | Where | Effect |
| --- | --- | --- |
| Beam Dampener (`beam_dampener`) | rooms | specimens swing about 30% less |
| Hush Drive (`hush_drive`) | rooms | wake meters fill 25% slower |
| Snooze Ray (`snooze_ray`) | rooms | once per abduction, a double-tap calms every sleeper |
| Lower Town Detection (`low_detection`) | flight | 50% more time to get out of sight |

Saucer Bay has three shelves (`COSMETICS` in `src/levels/cosmetics.ts`) for **Paint** (Bureau Teal stock, then 90–190 Glorbs),
**Ornament** (Bare Hull, then 70–130) and **Trail** (stock, then 90–110).

## Sub-features

- `helpers-toggle` — Each helper row in Options toggles on a tap anywhere on the row. The state is a setting (`save.helpers`), kept across reloads and cleared by a reset. Helpers never touch stars or detectors.
- `bay-open` — The amber **Saucer Bay** button on Work Orders opens `bay`. Its back returns to Work Orders.
- `bay-try` — Tapping a card tries the look on the big saucer without buying.
- `bay-buy` — The action button reads **Buy · N**, **Need N** (disabled), **Wear it**, **Take it off** or **WORN**. Buying debits Glorbs and owns the item (`save.cosmetics.owned`). Wearing sets `save.cosmetics.equipped`.
- `bay-look` — The worn look shows on the title saucer and in flight (`ctx.saucerLook`), never in a sim.
- `economy-note` — A save that owned Beam Shop upgrades is refunded their price once, has those helpers switched on, and sees **UPGRADES ARE HELPERS NOW** on Work Orders.
- `shop-economy` — With `?economy=shop` the amber button reads **Upgrades** and opens the Beam Shop (`upgrades`). Buy Beam Dampener for 25 Glorbs at (416, 326), Hush Drive for 35 at (416, 510) or Snooze Ray for 80 at (416, 694). The **Saucer Bay ›** link is at (270, 806). Options then shows no helper rows.

## How to get to it (user POV)

- Open Options with the gear at (488, 48) on the title or (488, 216) on Work Orders, or **Options** on the room-choice card. Back at (48, 48). Sound at (404, 140), **Vibration** (404, 212, greyed where the browser has no `navigator.vibrate`), **EN** (358, 284), **FR** (450, 284). Helper rows (whole row is the target) at y = 496, 604, 712, 820 in the table's order.
- Enter Saucer Bay via **Clock in**, then **Saucer Bay** at (396, 216). Back (48, 48). Tabs **Paint** (103, 448), **Ornament** (270, 448), **Trail** (437, 448). Cards in two columns at x = 144 and 396, rows at y = 532, 622, 712, 802. Action button (270, 898).

## Driving it with Playwright

Start the empty-purse check with a fresh context. For a purchase, earn Glorbs through reports, or use `/?unlock=1` (at least 999 Glorbs) solely for shopping setup.

- **Helpers.** `await game.tap(488, 48); await game.expectScene('options')`, capture, tap (270, 496) and check `(await game.stored()).helpers` is `['beam_dampener']`. Tap again and check it is empty. Reload with `await game.open()`, reopen Options and check the switch matches the save.
- **Open the Bay.** `await game.tap(270, 686); await game.expectScene('workorders'); await game.tap(396, 216); await game.expectScene('bay')`. Capture the stage and the Paint shelf.
- **Empty purse.** On a fresh save, tap a priced card (396, 532) and check the button reads **Need 90**. Tap (270, 898) and check `await game.stored()` is unchanged.
- **Buy and wear.** With 999 Glorbs, tap (396, 532) (Moonlight Chrome), tap (270, 898) and check Glorbs went 999 → 909, `cosmetics.owned` holds `moon_chrome` once and `cosmetics.equipped.paint` is `moon_chrome` (a purchase is worn at once). The button now reads **Take it off**. Capture the saucer. Back at (48, 48), check the balance on Work Orders, reload and check the look on the title saucer.
- **Helper effects.** Start two independent runs of the same room, one with the helper on. Send the same timed `game.down`, `game.move`, `game.step` and `game.up` commands to both and compare limb swing (Dampener), the wake meter rise (Hush Drive), the wake meters after a double-tap (Snooze Ray), or the suspicion fuse in flight (Lower Town Detection). Capture both before a meter saturates.
- **Shop fixture.** `await game.open('/?economy=shop&unlock=1')`, open Work Orders, tap (396, 216), expect `upgrades`, buy one card and check `upgrades` in the save. Every reload that should stay in the shop economy needs `?economy=shop` again.

## Gotchas

- `?unlock=1` raises currency to at least 999 every time that URL loads, and `allUnlocked` stays in the save. Navigate to `/` for the persistence check.
- The economy is chosen per load. A plain `/` after a shop-fixture purchase runs the helpers economy, which refunds the shop upgrades and shows the note.
- The Afterburner was withdrawn (2026-11-23). A save that owns it is refunded 60 Glorbs on load.
- `tests/flight-cosmetics.test.ts` checks that cosmetics leave gameplay unchanged.
- Run `tests/levels-economy.test.ts`, `tests/ui-economy-screens.test.ts`, `tests/ui-bay-prices.test.ts`, `tests/levels-helpers-beeline.test.ts`.
