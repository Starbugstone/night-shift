// How many vitest workers this host can run (review/dev-speed-joint.md S2): NIGHT_SHIFT_WORKERS if set,
// else min(CPUs − 1, available RAM ÷ 0.5 GB), at least 1. A sim worker peaks at about 0.45 GB, so more
// workers than that on a busy host only swap.
import { availableParallelism, freemem } from 'node:os';
import { readFileSync } from 'node:fs';

const WORKER_BYTES = 0.5 * 1024 ** 3;

/** Bytes the kernel can hand out without swapping: MemAvailable on Linux (free counts no page cache), else freemem(). */
function availableBytes() {
  try {
    const kb = /^MemAvailable:\s+(\d+) kB$/m.exec(readFileSync('/proc/meminfo', 'utf8'))?.[1];
    if (kb) return Number(kb) * 1024;
  } catch { /* not Linux */ }
  return freemem();
}

export function testWorkers(env = process.env) {
  const set = env.NIGHT_SHIFT_WORKERS;
  if (set !== undefined && set !== '') {
    const n = Number(set);
    if (!Number.isSafeInteger(n) || n <= 0) throw new Error(`NIGHT_SHIFT_WORKERS must be a positive integer, got ${set}`);
    return n;
  }
  return Math.max(1, Math.min(availableParallelism() - 1, Math.floor(availableBytes() / WORKER_BYTES)));
}
