// REGRESSIONS F22 (council round 8, Fable F4): the flight's opening banner rounded the fuse to one decimal while the
// fuse caption in the HUD showed two, so L11 read "Seen for 0.8 s = spotted" under "0.76 s fuse". Both now write the
// fuse through `fuseSeconds` (src/ui/hud.ts). Every level in LEVELS is built as the game shows it, in EN and FR, with
// no helpers and with every flight helper on: the number in the banner's seen rule is the number in the fuse caption,
// and both are the fuse the sim burns (1 / (rate × mult)) to the hundredth.
import './pixi-headless';
import { Container, Text } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import type { AidId, GameContext } from '../src/contracts';
import { LOW_DETECTION, SUSPICION, suspicionMultiplier } from '../src/flight/sim';
import { DeepFlightScene } from '../src/flight/deep-scene';
import { fmt, setLang, tr, type Lang } from '../src/i18n';
import { LEVELS, workOrderNumber } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import { fuseSeconds } from '../src/ui/hud';
import { SIM_BUDGET } from './budget';

function texts(o: Container, out: string[] = []): string[] {
  if (o instanceof Text) out.push(o.text);
  for (const c of o.children) texts(c as Container, out);
  return out;
}

/** The number a template puts where its `{s}` is, or null when no text on screen is that template. */
function numberIn(all: string[], template: string): string | null {
  const [head, tail] = template.split('{s}') as [string, string];
  const hit = all.find((t) => t.startsWith(head) && t.endsWith(tail) && t.length > head.length + tail.length);
  return hit ? hit.slice(head.length, hit.length - tail.length) : null;
}

// council R9 (Neon P3): "every helper" left out Lower Town Detection, the one helper that changes the fuse (1.5×), so
// the 1.5× numbers were never read; the shop economy's `hush_flight` (Hush Drive's old flight half) is read too
const HELPERS: { name: string; upgrades: AidId[] }[] = [
  { name: 'no helpers', upgrades: [] },
  { name: 'every helper', upgrades: ['beam_dampener', 'hush_drive', 'snooze_ray', 'low_detection'] },
  { name: 'every shop aid', upgrades: ['beam_dampener', 'hush_drive', 'snooze_ray', 'hush_flight', 'low_detection'] },
];

describe('the fuse reads the same number in the banner and the HUD (F22)', () => {
  it('one formatter: hundredths, a trailing zero dropped, the language decimal mark', () => {
    setLang('en');
    expect([0.76, 1, 1.25, 1.5, 0.7999].map(fuseSeconds)).toEqual(['0.76', '1.0', '1.25', '1.5', '0.8']);
    setLang('fr');
    expect(fuseSeconds(0.76)).toBe('0,76');
    setLang('en');
  });

  for (const lang of ['en', 'fr'] as Lang[]) {
    it(`${lang}: every level, with and without helpers`, () => {
      setLang(lang);
      const seen: string[] = [];
      /** The fuse each helper set made the sim burn, per level, to compare with no helpers. */
      const fuses = new Map<string, number[]>();
      for (const { name, upgrades } of HELPERS) {
        for (const level of LEVELS) {
          const ctx: GameContext = {
            pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
            assets: { get: () => undefined }, audio: { sfx() {}, speak() {}, hush() {} } as never, upgrades: new Set(upgrades),
            reducedMotion: false, firstPlay: false, time: 0,
          };
          const scene = new DeepFlightScene({ ctx, level, run: new DeepRun(level, workOrderNumber(level.id) - 1), onLocked() {}, onSunrise() {}, onQuotaMet() {}, onQuit() {} });
          void scene.view;
          scene.update(1 / 60);
          scene.render();
          const all = texts(scene.view);
          const where = `${lang} ${level.id} (${name})`;
          const hud = numberIn(all, tr().hud.fuse);
          expect(hud, `${where}: the fuse caption`).not.toBeNull();
          expect(hud, `${where}: the caption is the sim's fuse`).toBe(fuseSeconds(1 / (SUSPICION.rate * scene.sim.mult)));
          fuses.set(name, [...(fuses.get(name) ?? []), 1 / (SUSPICION.rate * scene.sim.mult)]);
          const banner = numberIn(all, tr().flight.seenRule);
          // the time trial's banner gives its hover rule instead of the seen rule
          if (banner === null) expect(all, `${where}: a banner with no seen rule`).toContain(tr().timeTrial.hover);
          else {
            expect(banner, `${where}: banner and HUD`).toBe(hud);
            seen.push(fmt(tr().flight.seenRule, { s: banner }));
          }
          scene.dispose();
        }
      }
      expect(seen.length, 'levels whose banner gives the seen rule').toBeGreaterThan(LEVELS.length);
      // the helper sets really reach the fuse: Lower Town Detection makes every level's fuse LOW_DETECTION.fuse times as long
      const plain = fuses.get('no helpers')!;
      for (const { name, upgrades } of HELPERS.slice(1)) {
        const ratio = LOW_DETECTION.fuse / suspicionMultiplier(new Set(upgrades.filter((id) => id !== 'low_detection')));
        expect(upgrades, name).toContain('low_detection');
        fuses.get(name)!.forEach((f, i) => expect(f / plain[i]!, `${lang} ${LEVELS[i]!.id} (${name}): the fuse lasts ${ratio}× as long`).toBeCloseTo(ratio, 6));
      }
    }, SIM_BUDGET);
  }
});
