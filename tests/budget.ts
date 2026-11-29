// The one time budget for synchronous simulation tests (review/dev-speed-joint.md S3, user decision D2 = A).
//
// Vitest cannot stop a synchronous test: it only compares the elapsed time once the test returns. So a short limit
// on a sim never stops a hang; it only fails a correct sim on a busy host. SIM_BUDGET is about ten times the slowest
// synchronous sim measured in a full run (the 6-seed band case of level4, 71 s at 7 workers under load, 2026-11-29),
// so a timeout here is never a load signal. What stops a real hang is the watchdog around the run: `timeout` in
// scripts/heavy.sh and `timeout-minutes` on every CI job. Track speed with the run times scripts/heavy.sh logs, not
// with test failures.
//
// Use it as the third argument of a synchronous sim test (`it('…', () => { … }, SIM_BUDGET)`). Async tests keep
// vitest's 5 s default, so a missing callback still fails fast. tests/shell-test-budget.test.ts keeps every
// per-test limit on this constant.
export const SIM_BUDGET = 12 * 60_000;
