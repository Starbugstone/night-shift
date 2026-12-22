// Localisation: both tables complete and consistent, French typeset and not left in English,
// every name the game data shows has a translation, language choice resolves and persists.
import { afterEach, describe, expect, it } from 'vitest';
import { ROOMS } from '../src/abduct/rooms';
import { AbductSimulation, HUMAN_NAMES } from '../src/abduct/simulation';
import { measure, wrapLines } from '../src/core/gfx/text';
import { VIEW_W } from '../src/contracts';
import { readSeconds } from '../src/core/read-time';
import { en } from '../src/i18n/en';
import { fmt, getLang, gt, isSingular, langFromLocale, localArt, placeholders, plural, resolveLang, setLang, TABLES, tr } from '../src/i18n';
import { ART } from '../src/art-manifest';
import { abductFailLine, abductWakeCaption, deepComment, itemsPhrase, sunriseMemo, vrellComment } from '../src/levels/humor';
import { LEVELS, isTraining, levelRooms, roomRulesOf } from '../src/levels/levels';
import { RANKS, UPGRADES } from '../src/levels/progress';
import { defaultSave, loadSave, validateSave, writeSave, type KeyValueStore } from '../src/levels/save';

/** `keys` is the path into the table (some keys contain dots, e.g. "Mrs. Pruitt"). */
type Leaf = { keys: readonly (string | number)[]; path: string; value: string };

function leaves(v: unknown, keys: readonly (string | number)[] = []): Leaf[] {
  if (typeof v === 'string') return [{ keys, path: keys.join(' › '), value: v }];
  if (Array.isArray(v)) return v.flatMap((x, i) => leaves(x, [...keys, i]));
  if (typeof v === 'object' && v !== null) return Object.entries(v).flatMap(([k, x]) => leaves(x, [...keys, k]));
  return [];
}

/** Object keys at every level (array indices excluded: line lists may differ in length). */
function shape(v: unknown, path = ''): string[] {
  if (Array.isArray(v)) return [`${path}[]`, ...(v.length && typeof v[0] === 'object' ? shape(v[0], `${path}[]`) : [])];
  if (typeof v === 'object' && v !== null) return Object.entries(v).flatMap(([k, x]) => [path ? `${path}.${k}` : k, ...shape(x, path ? `${path}.${k}` : k)]);
  return [];
}

function at(root: unknown, keys: readonly (string | number)[]): unknown {
  let cur: unknown = root;
  for (const k of keys) cur = (cur as Record<string | number, unknown> | undefined)?.[k];
  return cur;
}

/** Strings that read the same in French: names, brands, symbols, loan words. */
const SAME_IN_FRENCH = new Set([
  'PAUSE', 'Vibration',
  '‹', '—', ' — ', ', ', 'Zzz', 'Zz', 'Glorbs', 'SPIN CITY', 'CAM 03', 'BURGERS', 'Zib', 'Vrell',
  'Krix', 'Larry', 'Gary', 'Dave', 'Barb', 'Nigel', 'Brenda', 'Biscuit', 'Coach Barb', 'Aquarium', 'lasers',
  'Ptérodactyle', 'Pterodactyl', '{n}/3', '{n}/3  ({names})', '{name} · {route}', '★ {n}/{max}', '+{n} Glorbs', 's',
  '{total}  (fly {fly} · beam {beam})',
  // engine merge (F5): a name
  'Doyle',
  // L5 pier code
  'Pete', 'Sal', 'Kipper',
  // v4 1122
  'Rodney', 'Tom',
  // L6 clinic code
  'Hank', 'Osei', 'Pemberton', 'Gladys', 'Roland',
  // L7 cruise code
  'Greg', 'Marco', 'CASINO', 'Doris',
  // v4 openings: the 1953 sky-watch volunteer
  'Edna Pruitt',
  // v4 Birch Lane: names, archive ages and the localized quota fractions
  'Mabel', 'Nora', 'Len', 'Nora Finch', 'Len Briggs', '{n}/{total}', '{n}/{total}  ({names})',
  'Artie Duvet', 'Penny Thumb', 'Moe Dread', 'Artie', 'Penny', 'Moe', 'Grimsby · 2199',
  // v4 L9 1955: names and a loanword
  'Doc', 'Buff', 'Buff Tanner', 'Marvin', 'Marvin Cherry', 'Lyle', 'Jukebox',
  // v4 1953: local names
  'Clive', 'Clive Forester', 'Sylvie', 'Sylvie Van Bell', 'Matt',
]);

afterEach(() => setLang('en'));

describe('string tables', () => {
  it('French has every key English has, and nothing else', () => {
    expect(shape(TABLES.fr).sort()).toEqual(shape(en).sort());
  });

  it('no empty strings or empty line lists', () => {
    for (const lang of ['en', 'fr'] as const) {
      for (const { path, value } of leaves(TABLES[lang])) expect(value.trim().length, `${lang}:${path}`).toBeGreaterThan(0);
      const lists = (v: unknown, p: string): void => {
        if (Array.isArray(v)) expect(v.length, `${lang}:${p}`).toBeGreaterThan(0);
        if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) lists(x, `${p}.${k}`);
      };
      lists(TABLES[lang], '');
    }
  });

  it('placeholders match between English and French', () => {
    const fr = TABLES.fr;
    for (const { keys, path, value } of leaves(en)) {
      const parent = keys.slice(0, -1);
      if (typeof keys[keys.length - 1] === 'number') {
        // a list of alternative lines: French uses the same set of placeholders overall
        const union = (arr: unknown) => [...new Set((arr as string[]).flatMap(placeholders))].sort();
        expect(union(at(fr, parent)), path).toEqual(union(at(en, parent)));
        continue;
      }
      const other = at(fr, keys);
      expect(typeof other, path).toBe('string');
      expect([...new Set(placeholders(other as string))].sort(), path).toEqual([...new Set(placeholders(value))].sort());
    }
  });

  it('French is not left in English (apart from names and symbols)', () => {
    const fr = TABLES.fr;
    const leftovers: string[] = [];
    for (const { keys, path, value } of leaves(en)) {
      const other = at(fr, keys);
      if (typeof other !== 'string') continue;
      // the French table is typeset on load, so compare against the typeset English too
      if ((other === value || other === value.replace(/'/g, '’')) && !SAME_IN_FRENCH.has(value) && keys[0] !== 'meta') leftovers.push(`${path}: ${value}`);
    }
    expect(leftovers).toEqual([]);
  });

  it('French is typeset: no-break spaces before ? ! : ; and %, inside « », curly apostrophes', () => {
    for (const { path, value } of leaves(TABLES.fr)) {
      expect(value, path).not.toMatch(/ [?!:;%»]/);
      expect(value, path).not.toMatch(/« /);
      expect(value, path).not.toContain("'");
      expect(value, path).not.toMatch(/[A-Za-zÀ-ÿ0-9}][?!;%]/);
    }
    expect(TABLES.fr.memo.to).toBe('À : Stagiaire Zib');
  });

  it('line lists that are picked by index have the same length', () => {
    for (const id of Object.keys(en.mumbles) as (keyof typeof en.mumbles)[]) {
      expect(TABLES.fr.mumbles[id].length).toBe(en.mumbles[id].length);
    }
    expect(TABLES.fr.ranks.length).toBe(en.ranks.length);
    expect(TABLES.fr.missionConcepts.length).toBe(en.missionConcepts.length);
    expect(TABLES.fr.memo.deepGoals.length).toBe(3);
    expect(TABLES.fr.memo.tutorialGoals.length).toBe(3);
    expect(Object.keys(TABLES.fr.starLabels).sort()).toEqual(['asleep', 'delivered', 'deliveredAll', 'ghost', 'nightOwl']);
  });
});

describe('game data is covered', () => {
  it('keeps French titles, route descriptions and missed souvenirs in agreement (C34)', () => {
    const fr = TABLES.fr;
    expect(fr.trophies.specimens.entries.osei.name).toBe('Docteure Osei');
    for (const lv of LEVELS) {
      for (const { path, value } of leaves(fr.levels[lv.id])) {
        expect(value, `${lv.id}.${path}`).not.toMatch(/\b(?:le|du) Dr Osei\b/i);
      }
    }
    // Only a leading adjective describes the entrance itself. In « porte · détour plus sûr »,
    // « sûr » describes the detour. Keep both genders covered when new routes use these words.
    const feminine = /^(?:Aération|Arche|Baie|Bouche|Cage|Chambre|Cheminée|Descente|Entrée|Fenêtre|Galerie|Goulotte|Imposte|Lucarne|Mezzanine|Portes?|Tour|Trappe|Verrière)(?!\p{L})/u;
    const masculine = /^(?:Accès|Auvent|Balcon|Combles|Conduit|Escalier|Grenier|Guichet|Hublot|Héliport|Pont|Quai|Rabat|Store|Toit|Trou|Tunnel|Vide-linge)(?!\p{L})/u;
    for (const id of Object.keys(ROOMS) as (keyof typeof ROOMS)[]) {
      const { route, difficulty } = fr.routes[id];
      expect(feminine.test(route) || masculine.test(route), `Add the gender of « ${route} » for ${id}`).toBe(true);
      if (feminine.test(route)) expect(difficulty, id).not.toMatch(/^(?:court|long|plein|inondé|(?:rapides? et )?risqué)s?(?!\p{L})/u);
      if (masculine.test(route)) expect(difficulty, id).not.toMatch(/^(?:courte|longue|pleine|inondée|(?:rapides? et )?risquée)s?(?!\p{L})/u);
    }
    for (const [item, lines] of Object.entries(fr.souvenirs.items)) {
      for (const line of lines.missed) {
        expect(line, item).not.toMatch(/^Resté sur place\s*:\s*(liste|coupelle|sonnette|boîte)\b/u);
        expect(line, item).not.toMatch(/^La .+ est resté(?!\p{L})/u);
      }
    }
  });

  it('every name, room, hazard, exit, caption and mumble the rooms show has a translation', () => {
    const data = en.data as Record<string, string>;
    const missing = new Set<string>();
    const need = (s: string) => {
      if (!(s in data)) missing.add(s);
    };
    for (const room of Object.values(ROOMS)) {
      expect(room.item.name in en.items, room.item.name).toBe(true);
      const it = room.interior;
      if (!it) continue;
      need(it.caption);
      need(it.exitName);
      for (const m of it.mumbles) need(m);
      for (const r of it.building.rooms) need(r.name);
      for (const h of it.building.hazards) need(h.name);
      for (const s of it.building.sleepers) need(s.name);
    }
    expect([...missing]).toEqual([]);
  });

  it('every target, watcher and sign on the flight maps has a translation', () => {
    const data = en.data as Record<string, string>;
    const missing: string[] = [];
    const walk = (v: unknown, key = ''): void => {
      if (typeof v === 'string') {
        if ((key === 'short' || key === 'human' || key === 'name' || key === 'text') && !(v in data)) missing.push(`${key}: ${v}`);
        return;
      }
      if (Array.isArray(v)) v.forEach((x) => walk(x, key));
      else if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) walk(x, k);
    };
    for (const lv of LEVELS) {
      walk(lv.map);
      // engine merge (F5): a training shift's deep form names its target for the flight HUD
      if (isTraining(lv)) walk(lv.map);
    }
    expect(missing).toEqual([]);
  });

  it('the English table matches the English left in level data (no drift)', () => {
    for (const lv of LEVELS) {
      const t = en.levels[lv.id];
      expect(lv.title, lv.id).toBe(t.title);
      expect(lv.location, lv.id).toBe(t.location);
      expect(lv.human, lv.id).toBe(t.human);
      expect(lv.memo, lv.id).toEqual({ re: t.re, body: t.body, joke: t.joke });
      const entries = lv.map.targets.flatMap((tg) => tg.entries);
      for (const e of entries) expect({ route: e.route, difficulty: e.difficulty }, e.roomId).toEqual(en.routes[e.roomId]);
    }
    expect(RANKS.map((r) => r.title)).toEqual(en.ranks.map((r) => r.title));
    for (const u of UPGRADES) expect(u.name).toBe(en.shop.upgrades[u.id].name);
  });

  for (const lang of ['en', 'fr'] as const) {
    it(`${lang}: each sleeper has their own sleep talk and wake caption on every route (C36)`, () => {
      setLang(lang);
      const owner = new Map<string, string>();
      const checkLine = (line: string, id: string) => {
        const key = line.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
        expect(key, id).not.toBe('');
        expect(owner.get(key) ?? id, line).toBe(id);
        owner.set(key, id);
      };
      for (const room of Object.values(ROOMS)) {
        const { human, interior } = room;
        const pool = interior?.mumbles ?? tr().mumbles[human as keyof typeof en.mumbles];
        // SpeechBubble leaves 22 px at either edge of the screen and 18 px on each side of the text.
        for (const source of pool) {
          const text = gt(source);
          expect(measure(text, 16, interior ? 650 : 600), text).toBeLessThanOrEqual(VIEW_W - 44 - 36);
        }
        let draws = 0;
        const sim = new AbductSimulation(room, new Set(), { sfx() {} }, () => draws++ % 2 ? 0.99999 : 0);
        const propLine = sim['propCue']?.line;
        if (propLine) {
          expect(pool).toContain(propLine);
          sim['sleepTalk'](propLine);
          expect(sim.mumble).toBe(propLine);
          checkLine(gt(sim.mumble), human);
          expect(sim.mumbleFor).toBe(readSeconds(gt(propLine)));
        }
        const expected = pool.filter(s => s !== propLine).map(s => interior ? gt(s) : s);
        expect(expected.length, human).toBeGreaterThan(0);
        for (let cycle = 0; cycle < 2; cycle++) {
          const seen = new Set<string>();
          for (let i = 0; i < expected.length; i++) {
            const last = gt(sim.mumble);
            sim['sleepTalk']();
            const shown = gt(sim.mumble);
            if (expected.length > 1) expect(shown, human).not.toBe(last);
            expect(seen.has(shown), shown).toBe(false);
            expect(sim.mumbleFor).toBe(readSeconds(shown));
            checkLine(shown, human);
            seen.add(shown);
          }
          expect(seen, human).toEqual(new Set(expected));
        }
        expect(draws).toBe(expected.length * 2);
        if (!interior) continue;
        const caption = gt(interior.caption);
        expect([gt(interior.exitName), gt(sim.subjectName), ...pool.map(gt)], human).not.toContain(caption);
        checkLine(caption, human);
        for (const { name } of interior.building.sleepers) {
          const { sleeperCaptions, sleeperShouts } = tr().abduct;
          checkLine(sleeperCaptions[name as keyof typeof sleeperCaptions], name);
          const shout = sleeperShouts[name as keyof typeof sleeperShouts];
          checkLine(shout, name);
          expect(measure(shout, 19, 900), shout).toBeLessThanOrEqual(240);
        }
      }
    });

    it(`${lang}: Vrell has a full retry rotation for every target and light sleeper who can wake (C36)`, () => {
      setLang(lang);
      const { wakeReplies } = tr().humor;
      const actors = new Set<string>();
      const jokes = new Set<string>();
      for (const level of LEVELS) {
        for (const roomId of levelRooms(level)) {
          const { human, interior } = ROOMS[roomId];
          expect(abductWakeCaption('alarm', undefined, interior?.caption)).toBe('');
          expect(abductWakeCaption(undefined, undefined, interior?.caption)).toBe('');
          const check = (reason: 'woke' | 'sleeper', by: string) => {
            const caption = abductWakeCaption(reason, by, interior?.caption);
            const { sleeperCaptions } = tr().abduct;
            expect(caption, by).toBe(reason === 'woke' ? gt(interior!.caption) : sleeperCaptions[by as keyof typeof sleeperCaptions]);
            expect(wrapLines(caption, 356, 14, 650).length, caption).toBeLessThanOrEqual(2);
            expect(wrapLines(caption, 468, 17, 600).length, caption).toBeLessThanOrEqual(2);
            const pool = wakeReplies[by as keyof typeof wakeReplies];
            expect(pool, by).toHaveLength(3);
            if (!actors.has(by)) {
              actors.add(by);
              for (const template of pool) {
                const joke = template.replace('{by}', '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
                expect(jokes.has(joke), template).toBe(false);
                jokes.add(joke);
              }
            }
            // Both the scene rotation and failedAbductions advance on each retry.
            const lines = [1, 3, 5].map(seed => abductFailLine(reason, by, roomId, seed));
            const name = gt(by);
            expect(new Set(lines), roomId).toEqual(new Set(pool.map(s => fmt(s, { by: name }))));
            for (const line of lines) {
              expect(line, roomId).toContain(name);
              expect(wrapLines(line, 290, 19, 600, true).length, line).toBeLessThanOrEqual(6);
            }
          };
          if (roomRulesOf(level).wakeFails) check('woke', HUMAN_NAMES[human]);
          for (const { name } of interior?.building.sleepers ?? []) check('sleeper', name);
        }
      }
      expect(actors).toEqual(new Set(Object.keys(wakeReplies)));
    });
  }
});

describe('lookups', () => {
  it('fills placeholders and picks plurals (French: 0 and 1 are singular)', () => {
    expect(fmt('{a} and {b} and {a}', { a: 1, b: 'x' })).toBe('1 and x and 1');
    expect(fmt('{missing}', {})).toBe('{missing}');
    const forms = { one: '{n} chausson', other: '{n} chaussons' };
    expect(plural(0, forms, {}, 'fr')).toBe('0 chausson');
    expect(plural(1, forms, {}, 'fr')).toBe('1 chausson');
    expect(plural(2, forms, {}, 'fr')).toBe('2 chaussons');
    expect(isSingular(0, 'en')).toBe(false);
    expect(isSingular(1, 'en')).toBe(true);
  });

  it('data strings show in the current language and fall back to their source', () => {
    setLang('fr');
    expect(gt('Grandfather clock')).toBe('Horloge comtoise');
    expect(gt(en.birch.mabelMumble)).toBe(TABLES.fr.birch.mabelMumble);
    expect(gt('Not in any table')).toBe('Not in any table');
    setLang('en');
    expect(gt('Grandfather clock')).toBe('Grandfather clock');
  });

  it('jokes come out in French with their numbers and names filled', () => {
    setLang('fr');
    expect(itemsPhrase(['slipper', 'slipper', 'coffee mug'])).toBe('2 chaussons, 1 tasse à café');
    expect(itemsPhrase([])).toBe('aucun');
    const line = abductFailLine('alarm', "Gary's laser", 'gary_skylight', 0);
    expect(line).toContain('Laser de Gary');
    expect(line).not.toMatch(/\{|\}/);
    expect(abductFailLine('woke', 'Dentist Dave', 'dave_roof', 0)).toContain('Dave le dentiste');
    const comment = vrellComment(
      {
        abduct: { delivered: true, woke: false, timeSec: 20, bonks: 6, dignity: 60, snores: 3, itemsStolen: [], aborted: false },
        flight: { timeSec: 10, spotted: 0, roomId: 'farm_window' },
        parSec: 99,
        stars: 2,
      },
      0,
    );
    expect(tr().report.bonked).toBe('Nombre de chocs');
    expect(comment).toContain('6 chocs');
    for (const line of [...tr().humor.vrell.bonks, ...tr().humor.vrell.clean]) {
      expect(line).not.toMatch(/\bgnons?\b/i);
    }
    expect(deepComment({ levelId: 'level3', stars: 1, spotted: 4, failed: 0, bonks: 3, remaining: 50, order: [0, 1, 2] }, 0)).toContain('4');
    expect(TABLES.fr.humor.sunriseMemos).toContain(sunriseMemo(1));
  });
});

describe('language choice', () => {
  it('follows the browser by default, the save when chosen, the URL above both', () => {
    expect(langFromLocale('fr-FR')).toBe('fr');
    expect(langFromLocale('fr_CA')).toBe('fr');
    expect(langFromLocale('FR')).toBe('fr');
    expect(langFromLocale('en-GB')).toBe('en');
    expect(langFromLocale('frisian')).toBe('en');
    expect(langFromLocale(undefined)).toBe('en');
    expect(resolveLang('auto', 'fr-BE')).toBe('fr');
    expect(resolveLang('en', 'fr-BE')).toBe('en');
    expect(resolveLang('fr', 'en-US')).toBe('fr');
    expect(resolveLang('fr', 'en-US', 'en')).toBe('en');
    expect(resolveLang('auto', 'en-US', 'nonsense')).toBe('en');
  });

  it('is saved, and old saves without it load as auto', () => {
    expect(defaultSave().lang).toBe('auto');
    expect(validateSave({ glorbs: 3 }).lang).toBe('auto');
    expect(validateSave({ lang: 'fr' }).lang).toBe('fr');
    expect(validateSave({ lang: 'de' }).lang).toBe('auto');
    const mem = new Map<string, string>();
    const store: KeyValueStore = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) };
    writeSave(store, { ...defaultSave(), lang: 'fr' });
    expect(loadSave(store).lang).toBe('fr');
  });

  it('has French art for every lettered sprite, and the manifest lists it', () => {
    const report = TABLES.fr.report;
    const stamps = import.meta.glob('../public/art/ui/stamp_*_fr.svg', { query: '?raw', import: 'default', eager: true });
    for (const [stamp, caption] of [['delivered', report.stampDelivered], ['failed', report.stampRejected], ['sunrise', report.stampSunrise]]) {
      const svg = stamps[`../public/art/ui/stamp_${stamp}_fr.svg`];
      expect(svg).toContain(`<title>${caption}</title>`);
    }
    for (const key of ['ui/logo', 'ui/stamp_delivered', 'ui/stamp_failed', 'ui/stamp_sunrise', 'ui/stamp_spotted']) {
      expect(ART[`${key}_fr`], key).toEqual(ART[key]);
      setLang('fr');
      expect(localArt(key)).toBe(`${key}_fr`);
      setLang('en');
      expect(localArt(key)).toBe(key);
    }
  });

  it('switches the table everything reads', () => {
    expect(getLang()).toBe('en');
    expect(tr().title.clockIn).toBe('Clock in');
    setLang('fr');
    expect(tr().title.clockIn).toBe('Pointer');
    expect(tr().meta.docTitle).toContain('Équipe de nuit');
    expect(tr().title.logo).toBe('ÉQUIPE DE NUIT');
  });
});
