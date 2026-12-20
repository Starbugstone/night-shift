# Story films

Six illustrated, captioned films (`src/ui/films.ts`, frames in `public/film/<id>/`, storyboards in
`docs/story/films.md`) carry the season story between shifts. Each plays once at its point in the season and can be
watched again from that level's memo.

| Film | Plays | Level |
| --- | --- | --- |
| `opening` | before the first memo if unseen, outside a hunt, while L1 is undelivered | L1 |
| `probation` | on delivery if unseen | L2 |
| `missing_exhibit` | on delivery if unseen | L4 (Downtown) |
| `prior_art` | on delivery if unseen | L7 (cruise) |
| `adequate` | on delivery if unseen | L8 |
| `outro` | on delivery if unseen, then Work Orders | L12 (2199) |

## Sub-features

- `film-play` — The scene (`film`, `active.id`) shows **Loading film…** until all frame requests finish or 6 s of game time pass, then plays shot by shot. A tap moves on to the next shot once the caption has had a fair read. After the last shot, the end card fades in over 0.6 s and waits for a fresh tap or **Skip**.
- `film-skip` — **Skip** at (454, 53) ends the film at once and continues where the film was going.
- `film-roll` — When a delivery unlocks an unseen film, the [report](specimen-report.md) offers **Roll the film**. It starts automatically once the player has had time to read Vrell's comment.
- `film-replay` — Once seen (or once the level is delivered), the level's memo shows **Watch film** at (88, 894). The film returns to that memo.
- `film-seen` — A film is stored in `filmsSeen` when it starts, so a skipped film counts as seen. `outro` also sets the legacy `dispatch2199Finale` flag, and a save with that flag counts `outro` as seen. A reset clears both.

## How to get to it (user POV)

- On a fresh save, clock in, tap Farmer Doyle, and the opening plays before the memo.
- Deliver L2, L4, L7, L8 or L12 for the first time. Or open a delivered level's memo and tap **Watch film**.
- The review fixture `/?film=<id>` plays one film and goes to the title without marking it seen.

## Driving it with Playwright

- **Opening and skip.** From the title, `await game.tap(270, 686); await game.expectScene('workorders'); await game.tap(270, 364); await game.expectScene('film')`. Check `active.id === 'opening'`, capture once the frames are in (below), tap (454, 53), expect `memo`, and check `(await game.save()).filmsSeen` (and `(await game.stored()).filmsSeen`) includes `opening`.
- **Replay.** On that memo, tap (88, 894), expect `film`, tap (454, 53), and expect `memo` again.
- **Shot taps.** Inside a film, tap (270, 480) and check `active.shotIndex` moves on only after the caption has been readable. Capture a caption in EN and FR (`?lang=fr`).
- **Fixture.** `await game.open('/?film=outro', 'film')`, skip, expect `title`, and check `(await game.save()).filmsSeen` is unchanged.

Frames load from separate files, so on the virtual clock a film can start before they arrive. Right after `expectScene('film')`, wait in real time (without stepping) until every frame has settled, check every shot's frame, then step until the first caption is fully visible before capturing.

```js
const frames = await game.observe(async () => {
  const { filmReady, filmFrame } = await import('/src/ui/film-art.ts');
  const film = window.__nightShift.active;
  for (let i = 0; i < 600 && !filmReady(film.id); i++) await new Promise((done) => setTimeout(done, 50));
  return { ready: filmReady(film.id), missing: film.film.shots.filter((shot) => !filmFrame(film.id, shot.id)).map((shot) => shot.id) };
});
assert.deepEqual(frames, { ready: true, missing: [] });
const captionUp = () => game.observe(async () => {
  const { captionAlpha } = await import('/src/core/film-time.ts');
  const film = window.__nightShift.active;
  const shot = film.clock.shots[film.shotIndex];
  return film.playing && captionAlpha(shot, film.t - shot.start) >= 0.99;
});
for (let i = 0; i < 600 && !(await captionUp()); i++) await game.step(2);
assert(await captionUp(), 'first caption visible');
await game.capture('film-first-caption');
```

## Gotchas

- A slow connection or a virtual clock running ahead of downloads can trigger the six-second timeout. The readiness check includes failed requests. Verify every frame and report any placeholder you see.
- `tests/ui-films.test.ts` checks the cadence (never more than four shifts without a film) and the caption reading times. Inspect the captured frames for visual defects.
- Use a fresh tap to leave the end card. Stepping frames alone leaves the journey in `film`.
- Use the play route or `?film=` to reach a film. `goto` has no film target.
