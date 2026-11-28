/** Longest step handed to scenes; slower frames run in slow motion instead of tunnelling. */
export const MAX_DT = 1 / 20;

export interface LoopHandle {
  readonly paused: boolean;
}

/**
 * requestAnimationFrame loop with a clamped variable dt (scenes may sub-step
 * internally). Stops while the tab is hidden and resumes without a dt spike.
 * `held` holds the game the same way while it returns true (the GPU context is lost:
 * nothing can be drawn, so the run must not go on unseen).
 */
export function startLoop(
  frame: (dt: number) => void,
  onVisibility?: (visible: boolean) => void,
  held?: () => boolean,
): LoopHandle {
  let last: number | null = null;
  let raf = 0;
  let paused = false;

  const tick = (now: number): void => {
    raf = requestAnimationFrame(tick);
    if (held?.()) {
      last = null;
      return;
    }
    const dt = last === null ? 1 / 60 : Math.min(MAX_DT, Math.max(0, (now - last) / 1000));
    last = now;
    frame(dt);
  };

  const onVis = (): void => {
    if (document.hidden) {
      if (!paused) {
        paused = true;
        cancelAnimationFrame(raf);
        onVisibility?.(false);
      }
    } else if (paused) {
      paused = false;
      last = null;
      raf = requestAnimationFrame(tick);
      onVisibility?.(true);
    }
  };
  document.addEventListener('visibilitychange', onVis);
  raf = requestAnimationFrame(tick);

  return {
    get paused() {
      return paused;
    },
  };
}
