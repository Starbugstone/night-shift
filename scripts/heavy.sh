#!/usr/bin/env bash
# One heavy run at a time on this host (review/dev-speed-joint.md S2): `scripts/heavy.sh <command…>` waits for the
# host-wide lock, then runs the command under `nice` with a watchdog, and logs how long it waited and ran.
# `npm run test:full`, `npm run difficulty:release` and `npm run test:area` on a heavy file go through it.
#   NIGHT_SHIFT_HEAVY_LOCK=/tmp/night-shift-heavy.lock   the lock (one per host: every worktree shares it)
#   NIGHT_SHIFT_HEAVY_LOG=/tmp/night-shift-heavy.log     one line per run: start, wait, run, exit, load, dir, command
#   NIGHT_SHIFT_HEAVY_TIMEOUT=45m                        the watchdog: vitest cannot stop a synchronous sim that hangs
set -u
if [ $# -eq 0 ]; then
  echo "usage: scripts/heavy.sh <command…>" >&2
  exit 2
fi
# Already inside a heavy run (a gate that starts another): don't wait for our own lock.
if [ -n "${NIGHT_SHIFT_HEAVY_HELD:-}" ]; then exec "$@"; fi

lock=${NIGHT_SHIFT_HEAVY_LOCK:-/tmp/night-shift-heavy.lock}
log=${NIGHT_SHIFT_HEAVY_LOG:-/tmp/night-shift-heavy.log}
limit=${NIGHT_SHIFT_HEAVY_TIMEOUT:-45m}
started=$(date +%s)
stamp=$(date -u +%Y-%m-%dT%H:%M:%SZ)

exec 9>>"$lock"
if ! flock -n 9; then
  echo "heavy: another heavy run holds $lock ($(cat "$lock.holder" 2>/dev/null || echo unknown)); waiting" >&2
  flock 9
fi
got=$(date +%s)
echo "pid $$, $(date -u +%H:%M:%SZ), $PWD: $*" > "$lock.holder"
export NIGHT_SHIFT_HEAVY_HELD=1

# In the background so a Ctrl-C or TERM here reaches the watchdog, which stops the command's whole process group.
timeout -k 30s "$limit" nice -n 5 "$@" &
child=$!
trap 'kill -TERM "$child" 2>/dev/null' INT TERM HUP
wait "$child"
code=$?
while kill -0 "$child" 2>/dev/null; do wait "$child"; code=$?; done
done_at=$(date +%s)
: > "$lock.holder"

wait_s=$((got - started))
run_s=$((done_at - got))
load=$(cut -d' ' -f1-3 /proc/loadavg 2>/dev/null || echo '?')
[ "$code" -eq 124 ] && echo "heavy: stopped by the $limit watchdog: $*" >&2
printf '%s\twait %ss\trun %ss\texit %s\tload %s\t%s\t%s\n' "$stamp" "$wait_s" "$run_s" "$code" "$load" "$PWD" "$*" >> "$log"
echo "heavy: waited ${wait_s} s, ran ${run_s} s, exit ${code} (log: $log)" >&2
exit "$code"
