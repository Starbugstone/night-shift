// C36: a solo delivery goes straight to the report. On a return flight, the people left
// behind get a turn to speak once the delivery banner has cleared.
import './pixi-headless';
import type { Container } from 'pixi.js';
import { afterEach, expect, it } from 'vitest';
import { readSeconds } from '../src/core/read-time';
import { DeepFlightScene } from '../src/flight/deep-scene';
import { getLang, LANGS, setLang, tr } from '../src/i18n';
import { LEVELS } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import { SIM_BUDGET } from './budget';
import { textsIn } from './pixi-text-cache';
import { flightContext } from './training-flight-harness';

const initial = getLang();
afterEach(() => setLang(initial));

function shown(label: Container): boolean {
  for (let c: Container | null = label; c; c = c.parent) if (!c.visible || c.alpha <= 0) return false;
  return true;
}

for (const lang of LANGS) {
  it(`${lang}: all return flights show personal reactions clear of the banner and target chips`, () => {
    setLang(lang);
    const { missed } = tr().flight;
    const names = new Set<string>(), jokes = new Set<string>();
    for (const [li, level] of LEVELS.entries()) {
      if (level.map.targets.length < 2) continue;
      const ctx = flightContext();
      const scene = new DeepFlightScene({ ctx, level, run: new DeepRun(level, li), onLocked() {}, onSunrise() {}, onQuit() {} });
      scene.bannerT = 0;
      const view = scene['look'].get();
      for (const [i, { short, building }] of level.map.targets.entries()) {
        names.add(short);
        const lines = missed[short as keyof typeof missed];
        expect(lines.length, short).toBeGreaterThanOrEqual(2);
        const labels = textsIn(view['targets'][i]!.bubble);
        scene.sim.place(building.x, building.y + 60);
        scene.sim.markDelivered(i);
        scene.deliveredIdx = i;
        scene.deliverT = 1;
        ctx.time += 1;
        scene.render();
        const replies = lines.map(line => {
          const key = line.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
          expect(key, short).not.toBe('');
          expect(jokes.has(key), line).toBe(false);
          jokes.add(key);
          const label = labels.find(l => l.text.replaceAll('\n', ' ') === line)!;
          expect(label, line).toBeDefined();
          expect(shown(label), line).toBe(false);
          expect(label.scale.x, line).toBe(1);
          expect(label.text.split('\n').length, line).toBeLessThanOrEqual(2);
          return label;
        });
        scene.deliverT = 0;
        // Sample a full cycle, including the pauses. Each reaction must get its own reading time.
        const step = 0.2;
        const duration = lines.map(() => 0);
        const limit = lines.reduce((total, line) => total + readSeconds(line) + 5, 0);
        for (let frame = 0; frame * step < limit; frame++) {
          ctx.time += step;
          scene.render();
          const q = replies.findIndex(shown);
          if (frame === 1) expect(q, short).toBe(0);
          if (q < 0) continue;
          if (q === 0 && duration.at(-1)! > 0) break;
          if (duration[q] === 0) {
            const box = replies[q]!.parent!.getBounds();
            for (const h of view['hud'].avoid) {
              if (box.x < h.x + h.w && box.x + box.width > h.x) expect(box.y, lines[q]).toBeGreaterThan(h.y + h.h);
            }
          }
          duration[q]! += step;
        }
        lines.forEach((s, j) => expect(duration[j], s).toBeGreaterThanOrEqual(readSeconds(s) - step - 1e-6));
      }
      scene.dispose();
    }
    expect(names).toEqual(new Set(Object.keys(missed)));
  }, SIM_BUDGET);
}
