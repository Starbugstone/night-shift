# Storytelling rules

Use these rules for memos, reports, Zib's bubbles, sleepers' mumbles, Gazette headlines, loading tips,
trophy text, films and interludes. [REGRESSIONS.md](../REGRESSIONS.md) lists the tests.

Follow the canon in the [story bible](../GDD-6-story.md#1-story-bible), [story decisions](decisions.md)
and [continuity review](continuity-review.md).

## 1. Canon and continuity

- Follow the character descriptions in the story bible. Zib is keen, polite and a magpie. Vrell is tired, dry and secretly cares.
  Krix is the toaster intern who went to OBELISK™. Rewrite any scene that depends on a character acting out of character.
- Facts change only in the order the season sets them. A lore term, such as OBELISK™, Temporal Dispatch,
  Form 88-MPH, the parking ring or Bubbles, never appears before the level that sets it up. No screen spoils a
  later payoff. `tests/ui-copy-continuity.test.ts` guards both (C8, C11).
- Every new lore term, payoff or deadline word gets a token in `tests/ui-copy-continuity.test.ts`.

## 2. Cause and effect

- Each beat follows from the one before it. If two beats can swap places without changing the story, revise or cut one.
- Write down what changes in each beat. For example, a character learns something or gets into trouble.
- Set up the level's story in the memo. Resolve it in the report and lead into the next order.
  Tie the arrival on the map to the story (`AGENTS.md`, "vary the openings").

## 3. Readable by everyone

- Show what happens so a player who skips every memo can follow the story. Use the words for the joke.
  See the [Three-Depth Rule](../GDD-6-story.md#the-three-depth-rule-respecting-text-skippers).
- **Text stays up long enough to read.** Anything that leaves the screen on its own stays up for
  `readSeconds()` (`src/core/read-time.ts`), never a fixed duration. Failure cards wait for a tap.
  `tests/shell-speech-timers.test.ts` (C5) and `tests/flight-spotted-tap.test.ts` (F6) guard this.
- **Text fits at phone size**, in English and French, at 1×. REGRESSIONS C4 guards it.

## 4. Humour

- Keep the tone PG-13, leaning 16. Innuendo, butt and probe jokes, and mild swearing are welcome. Write nothing
  sexually explicit, use no slurs and mock nobody real.
- Use references that are instantly obvious and known worldwide. Use one reference per line and quote it
  correctly. French may use the French dub's wording of the same reference, never a France-only one.
  REGRESSIONS C7, C10 and C12 guard this.
- Mix personal gags with film references. Vary the wording and setup. REGRESSIONS C6 guards it.
- Keep two or three running jokes at most in any level or screen. Set a running joke up plainly before paying it
  off. Retired gags stay retired ([GDD-6 §6](../GDD-6-story.md#6-running-jokes)).
- Grimsby levels stay generic with at most one-line references. Era levels are built on one film, with at most one
  outside reference.
- Each level makes one or two callbacks to people, objects or events the player has met. A callback must work
  cold, that is, for a player who never saw the original, and should feel natural. If none fits, start a small
  new arc.

## 5. Levels

- Each level after L1 has one town pickup, hinted in its memo in EN and FR (C1).
- Every souvenir, pickup and specimen has a trophy slot with EN and FR text (C2).
- Teach a new mechanic with a memo line or prompt that has a reason in the story
  (`tests/abduct-mechanic-taught.test.ts`).
- **Season flow (hard rule, user, 2026-11-28).** A delivered shift goes straight on: report, then its story film if one
  follows it, then the next order's memo. It never goes back to Work Orders in the middle of the season. The next
  order is the next open one in season order that is still to deliver. If none is open ahead, it is the era the
  player skipped (1122 after 1953). Return to Work Orders only when the season ends. Every route goes through
  `continueIndex` (`src/levels/progress.ts`), and `tests/levels-season-flow.test.ts` walks the whole season in both
  era orders (C24).
- **Film cadence (hard rule, user, 2026-11-28).** A story film plays every 2 to 4 levels. Counted in season order,
  never more than 4 shifts pass without a film. Films can sit closer when the story needs them. Write the reason
  next to the pair. For example, Prior Art and Hired sit one shift apart because they are Act III's setup and
  payoff. `tests/ui-films.test.ts` counts the gaps (C25).

## 6. Films and interludes

The first intro cut (2026-11-27) had no storyboard. It used UI pieces as rough art and the shots did
not follow from one another. The approved cut tells one story with illustrated keyframes.

### Storyboard before rendering

Write the storyboard as a table before making any picture or code. One row per shot:

| Column | What it holds |
| --- | --- |
| Shot | Number and a two- or three-word title ("The Zap"). |
| We see | What the frame shows, concretely: who, where, doing what. |
| What changes | The one beat this shot adds. |
| Why now | How it follows from the previous shot. |
| Line (EN / FR) | At most one caption: who speaks, and the words. |
| Camera and sound | The move and the cut into the next shot, plus any sound cue. |

Review the storyboard before rendering. Follow the approved table.

### Structure

- One film tells one small story with a start, a turn and an end. It has 4 to 8 shots, with one beat per shot.
- The last shot hands over to what the player does next. For example, the intro irises in on the L1 farmhouse.
- Each shot reads with the captions off. Check it with the Clean toggle.

### Pictures

- Use concrete illustrated keyframes of the real cast and places. Don't build shots from UI pieces, icons or
  placeholder shapes.
- The cast looks the same in every film and in the game: Zib small, green and wide-eyed; Vrell a tired purple blob
  with glasses and a clipboard; the patched saucer with its bandage. Places match the map (Route 9, Doyle's farm).
- Drift to reveal what's off screen, push in on a detail and cut on the action. Use consistent easing
  and keep the image edges outside the frame.

### Captions and reading time

- Show one caption at a time and label who speaks. Put speech in quotes (“…” EN, « … » FR) and leave narration
  plain.
- A caption wraps to at most three lines at the caption font (27 px bold, 476 px wide; about 90 characters).
  Shorter is better, because the picture tells the beat. Never squeeze an end-card title. Give a long title a
  smaller size, down to 34 px.
- **A caption is fully visible for at least `readSeconds()` of its longer language (EN or FR).** Fade-in and
  fade-out don't count toward that time. The game gives a line one second plus one second per 15 characters, with a minimum of 2.4 s and
  a maximum of 7 s.
- A caption never crosses a cut and never overlaps the next one. If a line needs more time than the action, slow
  the calm end of the shot so the camera keeps creeping. Don't cut the line short or speed up the reading.
- In the game, a film plays its captions for their full reading time. A tap jumps to the next shot only once
  the line has been fully visible for its reading time or 2.4 s (`FRESH_LINE_SECONDS`), whichever is shorter.
  The end card waits for a tap. **Skip** is always available. Each film plays once automatically and can be
  replayed from its level's memo.
- Playback is in `src/ui/film.ts` and timing is in `src/core/film-time.ts`. See `src/ui/films.ts` for
  film definitions and triggers, and [films.md](films.md) for the storyboards. Keyframes are 896×1200 webp files in
  `public/film/<film>/<shot>.webp`, loaded on demand rather than through the art manifest.
  `?film=<id>` plays one film.

### Sound and motion

- Sound cues are soft and cartoony, with no UI clicks. Sound is off until the viewer turns it on in a preview.
- With reduced motion, use gentle dissolves and no shake or flash. The reading times stay the same.

### Who does what

- Fable directs films: the storyboard, the shot choices and the render (user, 2026-11-28).
- Evidence is the film itself, previewed at phone size in EN and FR, along with the storyboard table and each
  caption's time on screen.

## 7. Check before you ship story work

1. Does each beat follow from the last, and is it clear what changes?
2. Does it work with no text, and does every line stay up for `readSeconds()` in both languages?
3. Is it in character and in canon, with no spoiler and no lore before its setup?
4. Is every reference obvious and worldwide, with no more than three running jokes?
5. Films: is there a storyboard table, with concrete images, one beat per shot, captions inside their shots, and
   a hand-off to play?
6. Have you run the guards in §1–§5 (`npm test`)?
