// Test files the fast tier leaves out (`npm run test:fast`, vitest.fast.config.ts): the ones over 30 s in a full
// run on the dev host (2026-11-29, preprod 5dfb722, 7 workers, load 3–7; seconds in the comments).
// `npm run test:area` takes the heavy lock when it selects one (scripts/heavy.sh). `npm test` and
// `npm run test:full` still run every file. A file missing from this list runs in the fast tier, so the list fails
// safe; re-measure when the fast tier grows slow.
export const HEAVY = [
  // the 6-seed difficulty suite (tests/difficulty/band-suite.ts): 668 s as one file, now six parts of 24–147 s
  'tests/levels-difficulty.p0.test.ts',
  'tests/levels-difficulty.p1.test.ts',
  'tests/levels-difficulty.p2.test.ts',
  'tests/levels-difficulty.p3.test.ts',
  'tests/levels-difficulty.p4.test.ts',
  'tests/levels-difficulty.p5.test.ts',
  'tests/levels-helpers-beeline.test.ts', // 162 before sharing identical room runs between economies
  'tests/audio-repeats.test.ts', // 137 before reusing recordings for the audibility check
  'tests/flight-pill-view.test.ts', // 121
  'tests/abduct-deep.test.ts', // 106
  'tests/ui-reset-title-damaged.test.ts', // 75
  'tests/flight-ring-average-entry.test.ts', // 74
  'tests/levels-difficulty-clock.test.ts', // 51
  'tests/abduct-souvenir-reach.test.ts', // 45
  'tests/abduct-room-tips.test.ts', // 44
  'tests/abduct-beam-cue.test.ts', // 44
  'tests/levels-difficulty-touch.test.ts', // 33
  'tests/shell-data-couplings.test.ts', // 32
  'tests/levels-difficulty-settle.test.ts', // 30
];
