import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Audio } from '../src/contracts';
import { canVibrate, withBuzz } from '../src/core/haptics';
import { resetSave } from '../src/core/reset';
import { defaultSave, validateSave } from '../src/levels/save';

afterEach(() => vi.unstubAllGlobals());

function rig(on = true) {
  const vibrate = vi.fn(() => true);
  vi.stubGlobal('navigator', { vibrate });
  const played: string[] = [];
  let t = 0;
  const audio = withBuzz({ sfx: (name) => void played.push(name) } as Audio, () => on, () => t);
  return { vibrate, played, audio, wait: (ms: number) => (t += ms) };
}

describe('vibration (Options)', () => {
  it('buzzes on bumps, catches and sightings, and stays still for everything else', () => {
    const { vibrate, audio, played, wait } = rig();
    for (const name of ['bonk', 'pickup', 'wake', 'spotted', 'lock_on'] as const) {
      audio.sfx(name);
      wait(500);
    }
    expect(vibrate).toHaveBeenCalledTimes(5);
    for (const name of ['snore', 'beam_on', 'mumble', 'stamp'] as const) audio.sfx(name);
    expect(vibrate).toHaveBeenCalledTimes(5);
    expect(played).toHaveLength(9);
  });

  it('skips a soft brush and a burst of bumps', () => {
    const { vibrate, audio, wait } = rig();
    audio.sfx('bonk', 0.3);
    expect(vibrate).not.toHaveBeenCalled();
    audio.sfx('bonk');
    wait(50);
    audio.sfx('bonk');
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('is off when switched off, and never throws where the browser has none', () => {
    const { vibrate, audio } = rig(false);
    audio.sfx('spotted');
    expect(vibrate).not.toHaveBeenCalled();
    vi.stubGlobal('navigator', {});
    expect(canVibrate()).toBe(false);
    expect(() => withBuzz({ sfx() {} }, () => true).sfx('spotted')).not.toThrow();
  });

  it('is on for older saves, remembered once off, and kept by a progress reset', () => {
    expect(validateSave({ version: 3, glorbs: 1 }).vibration).toBe(true);
    const off = validateSave({ ...defaultSave(), vibration: false });
    expect(off.vibration).toBe(false);
    expect(resetSave(off).vibration).toBe(false);
  });
});
