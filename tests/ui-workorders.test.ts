import './pixi-headless';
import { describe, expect, it } from 'vitest';
import { ART } from '../src/art-manifest';
import type { Shell } from '../src/core/shell';
import { measure } from '../src/core/gfx/text';
import { LANGS, setLang, tr } from '../src/i18n';
import { LEVELS, isTraining } from '../src/levels/levels';
import { defaultSave } from '../src/levels/save';
import { targetHeadKey } from '../src/ui/draw';
import { WorkOrdersScene } from '../src/ui/workorders';

for (const level of LEVELS) {
  if (isTraining(level) || level.map.targets.length !== 3) continue;

  it(`resolves three distinct Work Orders portraits for ${level.id}`, () => {
    const keys = level.map.targets.map(targetHeadKey);
    expect(new Set(keys).size).toBe(3);
    for (const key of keys) expect(ART[key], key).toBeDefined();
  });
}

// council R9 (Neon P3): the EN "Saucer Bay" caption was squeezed to 0.83× on its button. The amber button and the gear
// beside it fit their captions at their own size (ButtonView squeezes past w - 20) in EN and FR, in both economies.
describe('the Work Orders header buttons', () => {
  const shell = (economy: 'helpers' | 'shop'): Shell => ({
    ctx: { pointer: { x: 0, y: 0, down: false, pressed: false, released: false }, assets: { get: () => undefined }, audio: { sfx() {} }, upgrades: new Set(), time: 0, reducedMotion: true },
    save: defaultSave(), economy, preprod: false, audio: { sfx() {} }, input: { wheelDy: 0 }, assets: { get: () => undefined },
  } as unknown as Shell);

  for (const lang of LANGS) {
    it(`${lang}: the Saucer Bay / shop button caption is never squeezed, and the button stays clear of the gear`, () => {
      setLang(lang);
      try {
        for (const economy of ['helpers', 'shop'] as const) {
          const { upgrades: b, options } = new WorkOrdersScene(shell(economy));
          expect(b.label, `${lang} ${economy}`).toBe(economy === 'helpers' ? tr().bay.button : tr().workOrders.upgrades);
          const w = measure(b.label, b.size, 800);
          expect(w, `${lang} ${economy}: "${b.label}" at ${b.size} px is ${w.toFixed(1)} px on a ${b.w} px button (scale ${Math.min(1, (b.w - 20) / w).toFixed(2)})`).toBeLessThanOrEqual(b.w - 20);
          expect(b.x + b.w, `${lang} ${economy}: clear of the gear`).toBeLessThan(options.x);
        }
      } finally {
        setLang('en');
      }
    });
  }
});
