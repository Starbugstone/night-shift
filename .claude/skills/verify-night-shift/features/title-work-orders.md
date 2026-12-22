# Title, Work Orders and memos

Clock in from the title to choose a shift, inspect your progress, open the Saucer Bay, Options or the trophy room. A
memo introduces the target before each shift.

## Sub-features

- `title-clock-in` lists the work orders. The title also opens the trophy room (`Trophy room · found/113`) and shows the build label (`v0.3 · night shift build`, from `package.json`).
- `title-sound-language` toggles mute and switches EN/FR. Both are remembered. Options (title gear) holds the same two settings and the helpers.
- `title-reset` (**Reset progress**, shown when there is progress or a save warning) opens a confirmation card. Erase preserves sound and language. It turns off helpers and clears Bay looks, films seen and Field Check progress. Keep, or a tap outside the card, closes it.
- `orders-locks` — Delivering an order opens the next. Larry’s locked card reads “Deliver Farmer Doyle to unlock”. A tap shakes it and shows “Deliver Farmer Doyle first.” The 1955 order opens both 1122 and 1953. Complete both to open 2199. A delivered order stays open (`isLevelUnlocked`).
- `orders-scroll` — Fourteen order cards, then three **MISSION CONCEPT · NOT PLAYABLE** cards that ignore taps. The list scrolls itself to the recommended order (NEXT DISPATCH) once that is the fourth card or later.
- `orders-memo` opens a playable order's memo and returns to the list. A film due before the memo (`opening` before L1, while L1 is undelivered and unseen) plays first.
- `orders-note` — A save that bought Beam Shop upgrades in an older build shows **UPGRADES ARE HELPERS NOW** once over the list after the refund and helper activation. Choose **Got it** or **Open Options**.

## How to get to it (user POV)

- On the title, use **Clock in** (270, 686), **Trophy room** (270, 777), Options gear (488, 48), **EN** (324, 902), **FR** (400, 902), mute (482, 902), **Reset progress** (142, 894) when shown. On the reset card choose **Erase** (270, 534) or **Keep** (270, 618).
- From Work Orders, use back (48, 48), trophy room (492, 48), **Saucer Bay** (396, 216), Options gear (488, 216). Card *i* (0-based, play order) is centred at y = 364 + 224·*i* − scroll. That gives Doyle (270, 364), Larry (270, 588), the bakery (270, 812) at zero scroll.
- On a memo, tap the body to finish the typewriter. Back is at (48, 48). **Start shift** at (400, 894) works on every layout, including the [practice memos](deep-abductions.md). A level with a film adds **Watch film** at (88, 894) once the film has played or the level is delivered.

## Driving it with Playwright

Start at the title with an empty save. For later cards, deliver the earlier orders in the same context, or use `?unlock=1` when the lock itself is not under test.

- **Mute and reload.** Run `await game.tap(482, 902)`. Check `(await game.stored()).muted === true`. Run `await game.open()` and confirm the muted icon and `(await game.save()).muted === true`. Tap again and check the stored value becomes false.
- **Clock in.** Run `await game.tap(270, 686); await game.expectScene('workorders')`. A fresh list shows Intern, ★ 0/55, 0 Glorbs, a playable Farmer Doyle marked NEXT DISPATCH, and locked cards below. Capture it.
- **Check a locked card.** Run `await game.tap(270, 588)`. The scene stays `workorders`, the card shakes and the toast says to deliver Farmer Doyle first.
- **Scroll.** Run `await game.drag(270, 850, 270, 330, 30); await game.step(90)` and capture. Repeat to reach 2199 and the three concept cards at the bottom.
- **Open a memo.** Run `await game.tap(270, 364)`. Outside a trophy hunt, if L1 is undelivered and its opening film is unseen, the film plays first. Run `await game.expectScene('film'); await game.tap(454, 53)` to tap **Skip** (see [story films](story-films.md)). Then `await game.expectScene('memo')`. Tap the memo body at (270, 420) to finish the reveal. Capture the memo (it now shows **Watch film**), then tap (48, 48) to return.
- **Options.** Tap (488, 48) on the title or (488, 216) on Work Orders, expect `options`, and back at (48, 48) returns where it opened. Helpers are in [Helpers and Saucer Bay](upgrades.md).
- **Reset.** With progress, tap (142, 894), capture the card, tap (270, 534), and compare `(await game.stored())` with a fresh save carrying the same `muted` and `lang`. The reset button disappears.
- **Era unlocks.** With a save that has delivered 1955 only, check that 1122 and 1953 open a memo and 2199 stays locked. Deliver one era and check 2199 is still locked.

## Gotchas

- Card positions above assume zero scroll. A drag can keep scrolling after release, and the list scrolls itself to the recommended order.
- `?unlock=1` opens every order and adds currency, and the flag stays in that context's save. It invalidates fresh-save lock and rank checks.
- `?level=N` skips Work Orders when opening the memo. **Start shift** still checks the lock. A locked order sends the player back to Work Orders.
- On the preprod host or the local `/preprod/` path, Options shows **Preprod: open all levels** at (270, 908), off on every load and never saved.
