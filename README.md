# Night Shift — Abductions Dept.

A mobile-first web game about a junior alien intern on the night shift,
abducting sleeping humans with a tractor beam that is far too powerful to use
gently. Fly the saucer through a sleeping town, pick your way in, then float a
floppy, snoring human out past ceiling fans, cats and prize-cow portraits
without waking them.

**Play:** https://starbugstone.github.io/night-shift/ (production, built from `main`)

**Preprod:** https://starbugstone.github.io/night-shift/preprod/ (built from the `preprod` branch,
to try changes before they reach `main`)

**How it's made:** [60 fps explainer videos](https://starbugstone.github.io/night-shift/how-its-made.html)
covering flight and detection, hazards, deep shifts, the ragdoll interiors, sleepers and noise,
the autopilot proofs and progression ([page source](public/how-its-made.html), [media](public/media/README.md)).

## Develop

```sh
npm ci
npm run dev      # http://localhost:5173
npm run test:area -- tests/flight-handling.test.ts tests/abduct-handling.test.ts
npm run test:fast
```

Before a push, follow the [release gate](AGENTS.md#git-and-committing-shared-checkout)
on the commit you will push. `npm run test:full` runs the full Vitest suite once,
clears test filters and serializes heavy runs. Gameplay tuning also needs
`npm run difficulty:release` for all levels at 20 seeds. `npm run build` checks
types incrementally before bundling. Changes to pictures, text or docs only need the
short check described there: the build and the related tests, with CI running the rest.

Read the v0.3 release notes in [English](docs/RELEASE-NOTES-0.3.md) or
[French](docs/RELEASE-NOTES-0.3.fr.md).

## Deploy

GitHub Pages still serves both addresses above. [The o2switch guide](docs/deployment.md)
covers the two installations, release checks, rollback and the later Pages redirect.
Test changes on `preprod` before promoting them to `main`. Preprod writes its own save.
Browser progress stays on the origin where it was earned.

Design: [docs/GDD.md](docs/GDD.md) · Art brief: [docs/ART_BRIEF.md](docs/ART_BRIEF.md) · Agent guide: [AGENTS.md](AGENTS.md)
