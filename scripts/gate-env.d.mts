// Types for scripts/gate-env.mjs, read by tests/shell-gate-env.test.ts.
export const SUBSET_ENV: readonly string[];
export const OUTPUT_ENV: readonly string[];
export function gateEnv(env: Record<string, string | undefined>): { env: Record<string, string | undefined>; dropped: string[] };
