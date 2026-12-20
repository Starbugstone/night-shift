import { expect, it } from 'vitest';
import { vrellPose } from '../src/ui/views/portrait';
import { LEVELS } from '../src/levels/levels';
import { en } from '../src/i18n/en';
import art from 'virtual:night-shift-art';

it('keeps Vrell still with reduced motion and stops talking when each memo finishes', () => {
  for (const { id } of LEVELS) {
    const level = en.levels[id];
    const poses = new Set<string>();
    for (let frame = 0; frame < 240; frame++) {
      const t = frame / 60;
      const reading = frame < level.body.length + level.joke.length;
      poses.add(vrellPose(t, false, reading));
      expect(vrellPose(t, true, reading)).toBe('rest');
      expect(vrellPose(t, false, false)).not.toBe('speaking');
    }
    expect(poses).toEqual(new Set(['blink', 'speaking', 'rest']));
  }
  const frames = ['portrait', 'blink', 'speaking', 'pleased', 'furious'].map(name => art['ui/vrell_' + name]);
  expect(frames.every(frame => frame?.includes('viewBox="0 0 200 200"'))).toBe(true);
  expect(new Set(frames).size).toBe(frames.length);
});
