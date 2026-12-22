// Light vibration beside the sound cues: bumps, catches, waking someone and being spotted. A browser without
// `navigator.vibrate` (Safari on iPhone) stays still, and Options says so.
import type { Audio, SfxName } from '../contracts';

/** Milliseconds: a buzz, or buzz / pause / buzz. */
const BUZZ: Partial<Record<SfxName, number | readonly number[]>> = {
  bonk: 22,
  crash: 30,
  lock_on: 16,
  pickup: [16, 45, 24],
  wake: [45, 55, 45],
  spotted: [70, 50, 110],
};
/** A brush against the furniture (`sfx` volume) is too soft to feel. */
const SOFTEST = 0.4;
/** Cues closer together than this share one buzz, so a tumble down the stairs is not a drill. */
const GAP_MS = 120;

export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

/** `audio`, also felt while `on()`: muting the sound does not switch the vibration off. */
export function withBuzz(audio: Audio, on: () => boolean, now: () => number = () => performance.now()): Audio {
  let last = -Infinity;
  return {
    sfx(name: SfxName, volume = 1) {
      audio.sfx(name, volume);
      const buzz = BUZZ[name];
      if (buzz === undefined || volume < SOFTEST || !canVibrate() || !on()) return;
      const t = now();
      if (t - last < GAP_MS) return;
      last = t;
      navigator.vibrate(typeof buzz === 'number' ? Math.round(buzz * Math.min(1, volume)) : [...buzz]);
    },
    speak: audio.speak?.bind(audio),
    hush: audio.hush?.bind(audio),
  };
}
