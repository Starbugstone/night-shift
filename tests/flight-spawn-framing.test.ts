import { describe, expect, it } from 'vitest';
import { VIEW_H, VIEW_W } from '../src/contracts';
import { DeepFlightSim, SAUCER_CLEAR, cameraRange } from '../src/flight/deep-sim';
import { FLIGHT_HUD } from '../src/flight/sim';
import { FIELD_CHECK } from '../src/levels/field-check';
import { LEVELS } from '../src/levels/levels';

/** What the HUD covers: the name chips' row across the screen, the minimap in the right-hand corner, Zib's speech card. */
const CHIPS_BOTTOM = 130;
const MINIMAP = { left: 430, bottom: 240 };
const SPEECH_TOP = 830;

describe('Zib is in plain sight when a shift starts (F24)', () => {
  for (const level of [...LEVELS, FIELD_CHECK]) {
    it(`${level.id}: the saucer starts between the name chips and the speech card`, () => {
      const sim = new DeepFlightSim(level.map, new Set(), 0);
      sim.place(level.map.start.x, level.map.start.y, 0.4);
      const x = sim.saucer.x - sim.camX;
      const y = sim.saucer.y - sim.camY;
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(VIEW_W);
      expect(y - FLIGHT_HUD.saucer / 2, 'top of the saucer').toBeGreaterThan(x + FLIGHT_HUD.saucer / 2 > MINIMAP.left ? MINIMAP.bottom : CHIPS_BOTTOM);
      expect(y + FLIGHT_HUD.saucer / 2, 'bottom of the saucer').toBeLessThan(SPEECH_TOP);
    });
  }

  it('looks past a map edge only as far as the start needs', () => {
    expect(cameraRange({ h: 2200, start: { y: 1000 } })).toEqual({ top: 0, bottom: 2200 - VIEW_H });
    expect(cameraRange({ h: 2200, start: { y: 150 } }).top).toBe(150 - SAUCER_CLEAR.top);
    expect(cameraRange({ h: 2200, start: { y: 2150 } }).bottom).toBe(2150 - SAUCER_CLEAR.bottom);
  });
});
