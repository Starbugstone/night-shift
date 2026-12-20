# Tutorial flight and abduction

The player steers a saucer to one of two rings on the target building, hovers to lock on, then drags the tractor beam through the room's obstacles to the matching exit. Since the engine merge (docs/ENGINE-MERGE.md F6, 2026-11-29) L1 and L2 fly the one deep engine (`DeepFlightScene` over the level's data, in a `DeepRun`) with the deep HUD: a stopwatch against the par, the minimap, the target chip and the dispatch banner. Their rooms run inside the shift clock (`DeepAbductScene`).

## Sub-features

- `tutorial-flight` steers, brakes on release and locks on at a ring.
- `tutorial-detection` shows suspicion; when spotted, the photo card names the driver or the dog, and a tap respawns the saucer at the launch under the spawn shield while the stopwatch and the world keep running.
- `tutorial-abduct` floats Doyle or Larry to the chosen exit.
- `tutorial-restart`: a failed or abandoned room opens the room-choice card every level uses (`choice`): Retry the room, Back to flight at that ring, or Abandon shift (Work Orders).

## How to get to it (user POV)

- Clock in, select Farmer Doyle or unlocked Laundromat Larry (Larry unlocks after Doyle's delivery), then choose **Start shift** on the memo.
- Hover the saucer in **Window** or **Chimney** at the farm, or **Skylight** or **Loading door** at the laundromat.
- A report's **Retry** starts a new flight from the launch. The room choice's **Back to flight** hovers at the ring that was entered, with the shift's clock, sightings and pickup kept; its **Retry (name)** reopens that room (the card names the specimen by its short name: Doyle, Larry).
- Use `?flight=1` or `?flight=2` for a flight fixture, or a room fixture to drive only the abduction. L2 has a town pickup (the slipper flyer at (616, 496)); L1 has none.

## Driving it with Playwright

Preconditions:

- The L1 journey starts with an empty save. For L2's Work Orders entry, first deliver Doyle in that context.
- The four room IDs are `farm_window`, `farm_chimney`, `laundry_skylight`, and `laundry_loading`.

- **Start and enter a ring.** From the title, run `await game.tap(270, 686); await game.expectScene('workorders')`. Tap `(270, 364)` for L1 or `(270, 588)` for unlocked L2. Run `await game.expectScene('memo'); await game.tap(270, 894); await game.expectScene('flight')`. Run `await game.flyRing(id)` for each of the level's two room IDs in separate attempts. The flight lock capture shows the chosen ring and the next scene is `abduct`.
- **Deliver.** Continue with `await game.pilotRoom(id)`. The room identity must match the ring. The beam moves relative to the finger, the specimen leaves asleep through that exit, and a delivered report is saved. The helper captures room start, drag, result, report, and reloaded Work Orders.
- **Standalone commands.** Run `verify.mjs 5297 chimney-01 farm_chimney --from-orders` using the helper path in the skill. For each isolated room run, omit `--from-orders` and give the room ID and a fresh run ID.
- **Steer and get spotted.** Run `await game.open('/?flight=1', 'flight')` or use L2. Use `game.down(x, y)` and `game.move(x, y, frames)` to steer the saucer into the visible pickup or van headlight cone. Read `active.sim.saucer`, `active.sim.camX`, `active.sim.camY`, and `active.sim.suspicion` through `game.observe` to follow the moving cone. Capture the rising meter and the `spotted` state, release with `await game.up()`, tap, and observe the saucer back at its launch with suspicion cleared and `active.run.spotted` counted. For L1, cover the porch dog's bark radius separately. For L2, steer into and out of the diner neon and fly into a power line to observe briefly scrambled steering and the physical stop, respectively.
- **The SPOTTED card.** It waits for a tap: release, then tap anywhere after 0.9 s. A held pointer never closes it.
- **Restart choices.** From an active room, run `await game.tap(474, 47); await game.expectScene('choice')` (or `game.goto('choice', '<roomId>', 'choice')`). Capture the card. Tap **Retry** at `(270, 598)` and check the same room restarts. Repeat with **Back to flight** at `(270, 714)`, checking `flight` with `active.sim.saucer` on that ring and `active.run.elapsed` kept, and **Abandon shift** at `(270, 802)`, checking `workorders`. **Options** at `(270, 880)` comes back to the card.

## Flight and lift checks for v0.3

- Turn with drawing enabled. Hold to one side for half a second, then steer across the screen. The trail should curve behind the turn. On release the leading rim lights up and the saucer coasts. To brake more firmly at parking speed, hold about 8 logical pixels behind the centre for over 60 ms.
- Use a touch pointer in `farm_chimney` to hold 235 logical pixels above the initial beam for 37 frames. Capture at release and 30 frames later. The reticle stays parked, the strands slacken as the chest catches up and the limbs keep swinging. Check the bonk count. A mouse press exercises a different spring.
- Check the same scenes with reduced motion. The canopy should stay level, the trails and cushion rebound should be off, and the tether should still show the pull.

## Gotchas

- Ring poses are world coordinates. The helper reads the current camera, then translates into screen and pointer coordinates. Releasing near the ring gives the saucer time to brake and hover.
- For the normal L2 journey, build a journey module and deliver L1 first in the same context. The standalone `--from-orders` command assumes an empty save.
- `?room=` starts with zero flight time and sightings. Use memo → flight → room for the combined par and detection statistics.
- An abduction drag starts away from the HUD. You can lift and reposition the pointer while the beam holds its position.
