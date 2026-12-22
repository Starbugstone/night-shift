// REGRESSIONS C30 (council round 8, Fable F5): under unfound exhibits the French caption "Boulangerie du chemin des
// Bouleaux" was squeezed to about 5 px at 1×, and the order-4 section header ("#0004 · Chemin des Bouleaux, angle de
// l'allée des Érables") was squeezed too. A level line that would not fit uses the short location (`levelLine`), and a
// card caption wraps to two lines. Every shelf section and card (souvenirs, field finds, specimens) is built in EN and
// FR after every prefix of LEVELS (locked, open and delivered exhibits) and in the all-found preview, page by page: no
// text in a section or card is squeezed below `TROPHY_FIT_FLOOR` of its size.
import './pixi-headless';
import { Container } from 'pixi.js';
import { afterEach, describe, expect, it } from 'vitest';
import { Label } from '../src/core/gfx/text';
import type { Shell } from '../src/core/shell';
import { LANGS, setLang } from '../src/i18n';
import { LEVELS } from '../src/levels/levels';
import { defaultSave, type LevelId, type SaveData } from '../src/levels/save';
import { probedSummaryText, TROPHY_FIT_FLOOR, TROPHY_SHELF_LABEL, TrophiesScene } from '../src/ui/trophies';
import trophiesSource from '../src/ui/trophies.ts?raw';
import { buildShelfState, buildSpecimenShelfState, previewSave, specimenDetailState, specimenUnfiledText } from '../src/ui/trophy-data';
import { SIM_BUDGET } from './budget';

afterEach(() => setLang('en'));

function shell(save: SaveData): Shell {
  return {
    ctx: { pointer: { x: 0, y: 0, down: false, pressed: false, released: false }, assets: { get: () => undefined }, audio: { sfx() {} }, upgrades: new Set(), time: 0, reducedMotion: true },
    save, preprod: true, audio: { sfx() {} }, input: { wheelDy: 0 }, assets: { get: () => undefined },
    setSave() {}, toTitle() {}, toWorkOrders() {}, toTrophies() {}, toUpgrades() {}, toFlight() {}, toMemo() {},
  } as unknown as Shell;
}

function clearedThrough(k: number): SaveData {
  const save = defaultSave();
  for (let i = 0; i <= k; i++) {
    const id = LEVELS[i]!.id as LevelId;
    save.levels[id] = { ...save.levels[id], delivered: true, attempts: 1, stars: [true, false, false, false] };
  }
  return save;
}

/** Every label in a shelf section or card, with its squeeze. */
function shelfLabels(root: Container, out: Label[] = [], inShelf = false): Label[] {
  const shelf = inShelf || root.label === TROPHY_SHELF_LABEL;
  if (shelf && root instanceof Label && root.text) out.push(root);
  for (const c of root.children) shelfLabels(c as Container, out, shelf);
  return out;
}

/** Builds each page of each room, after picking an exhibit on it (that opens its page), and returns what it saw. */
function walk(save: SaveData, preview: boolean, where: string, bad: string[]): number {
  const shown = preview ? previewSave(save) : save;
  const visits: { room: 'souvenirs' | 'town' | 'specimens'; select?: (s: TrophiesScene) => boolean }[] = [{ room: 'town' }];
  for (const page of buildShelfState(shown).pages) {
    const id = page.sections[0]!.slots[0]!.slot.itemId;
    visits.push({ room: 'souvenirs', select: (s) => s.debug.select(id) });
  }
  for (const page of buildSpecimenShelfState(shown).pages) {
    const id = page.sections[0]!.slots[0]!.slot.id;
    visits.push({ room: 'specimens', select: (s) => s.debug.selectSpecimen(id) });
  }
  let seen = 0;
  for (const visit of visits) {
    const scene = new TrophiesScene(shell(save), 'workorders', { preview, room: visit.room });
    void scene.view;
    if (visit.select) {
      expect(visit.select(scene), `${where}: page opens`).toBe(true);
      scene.debug.close();
    } else scene.debug.setRoom(visit.room);
    scene.update(0.5);
    scene.render();
    for (const label of shelfLabels(scene.view)) {
      seen++;
      if (label.scale.x < TROPHY_FIT_FLOOR) bad.push(`${where} ${visit.room}: "${label.text}" (${String(label.style.fontSize)} px) at ${label.scale.x.toFixed(2)}×`);
    }
    scene.dispose();
  }
  return seen;
}

describe('trophy shelves: no caption or header squeezed below the floor (C30)', () => {
  for (const lang of LANGS) {
    it(`${lang}: every section and card, after every prefix of LEVELS and in the all-found preview`, () => {
      setLang(lang);
      const bad: string[] = [];
      let seen = 0;
      for (let k = -1; k < LEVELS.length; k++) seen += walk(clearedThrough(k), false, `after ${k}`, bad);
      seen += walk(defaultSave(), true, 'preview', bad);
      expect(seen, 'shelf labels checked').toBeGreaterThan(500);
      expect(bad, 'squeezed shelf text').toEqual([]);
    }, SIM_BUDGET);
  }
});

// C36: verify the rendered text too. A single-line Label used to fit by shrinking the French note to 67%.
function visibleText(root: Container, text: string): Label | undefined {
  if (!root.visible) return;
  if (root instanceof Label && root.text.replace(/\s+/gu, ' ') === text) return root;
  for (const child of root.children) {
    const hit = visibleText(child as Container, text);
    if (hit) return hit;
  }
}

for (const lang of LANGS) {
  it(`${lang}: every open dossier wraps its clue and every probe tier at full size (C36)`, () => {
    setLang(lang);
    for (const probes of [null, 0, 1, 4]) {
      const save = clearedThrough(LEVELS.length - 1);
      if (probes !== null) {
        for (const { slot } of buildSpecimenShelfState(save).slots) {
          save.specimens[slot.id] = { first: 0, count: 10, probes, probed: probes > 0 };
        }
      }
      const scene = new TrophiesScene(shell(save), 'workorders', { preview: false, room: 'specimens' });
      void scene.view;
      for (const item of scene.specimenShelf.slots) {
        const { slot } = item;
        const expected = item.found ? specimenDetailState(item).probeNote : specimenUnfiledText(slot, false);
        expect(scene.debug.selectSpecimen(slot.id)).toBe(true);
        scene.update(1);
        scene.render();
        const label = visibleText(scene.view, expected.replace(/\s+/gu, ' '));
        const where = `${lang} ${slot.id} probes=${probes}`;
        expect(label?.scale.x, where).toBe(1);
        expect(label!.text.split('\n').length, where).toBeLessThanOrEqual(item.found ? 2 : 4);
      }
      scene.dispose();
    }
  }, SIM_BUDGET);
}

// council R9 (Neon P3): the Specimen Archive read « 1 sondés · 3 en attente »
describe('the Specimen Archive summary agrees with its count', () => {
  it('reads "1 sondé", "0 sondé" and "2 sondés" in French, and "{n} probed" in English', () => {
    const want: Record<string, string[]> = {
      en: ['0 probed · 3 pending', '1 probed · 2 pending', '2 probed · 1 pending'],
      fr: ['0 sondé · 3 en attente', '1 sondé · 2 en attente', '2 sondés · 1 en attente'],
    };
    try {
      for (const lang of LANGS) {
        setLang(lang);
        expect([0, 1, 2].map((p) => probedSummaryText(p, 3 - p)), lang).toEqual(want[lang]);
      }
    } finally {
      setLang('en');
    }
    // the shelf prints it through the helper, never the raw table entry
    expect(trophiesSource).toMatch(/\? probedSummaryText\(probedCount, unprobedCount\)/);
    expect(trophiesSource).not.toMatch(/fmt\([^)]*probedSummary/);
  });
});
