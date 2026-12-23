// REGRESSIONS E31: nothing reaches Playgama unless this host offers ads and the player said yes.
import { describe, expect, it, vi } from 'vitest';
import { LAST_AD_KEY } from '../src/ads/ads';
import { AD_HOSTS, PLAYGAMA_CLID, PLAYGAMA_SDK, PREVIEW_SDK, adMode } from '../src/ads/config';
import { CHOICE_LASTS_MS, ConsentStore, choiceKey } from '../src/ads/consent';
import { createAds } from '../src/ads';
import { GAME_PREFIX, forgetTrackers } from '../src/ads/forget';
import { SaveSession } from '../src/core/save-session';
import { PREPROD_SAVE_KEY } from '../src/core/storage';
import { LEGACY_SAVE_KEY, SAVE_KEY, V2_SAVE_KEY, type SaveData } from '../src/levels/save';
import { adsRig, memory } from './ads-fixtures';
import htaccess from '../public/.htaccess?raw';
import privacy from '../public/privacy.html?raw';

const src = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const files = Object.keys(import.meta.glob('../public/site/*')).map((p) => p.split('/').pop()!);
const PRODUCTION = { hostname: 'nightshift.starbugstone.com', pathname: '/' };
const PREPROD = { hostname: 'preprod.nightshift.starbugstone.com', pathname: '/' };

describe('where ads run', () => {
  it('ships with no ad host at all', () => {
    expect(AD_HOSTS).toEqual([]);
    for (const at of [PRODUCTION, PREPROD, { hostname: 'starbugstone.github.io', pathname: '/night-shift/' }]) {
      expect(adMode({ ...at, search: '' }, false)).toBe('off');
    }
  });

  it('only a listed host is live, and listing preprod leaves production off', () => {
    const hosts = [PREPROD.hostname];
    expect(adMode({ ...PREPROD, search: '' }, false, hosts)).toBe('live');
    expect(adMode({ ...PRODUCTION, search: '' }, false, hosts)).toBe('off');
  });

  it('the preview works on preprod and in test builds, never in production', () => {
    const search = '?ads=preview';
    expect(adMode({ ...PREPROD, search }, false)).toBe('preview');
    expect(adMode({ hostname: 'localhost', pathname: '/', search }, true)).toBe('preview');
    expect(adMode({ ...PRODUCTION, search }, false)).toBe('off');
    expect(files).toContain(PREVIEW_SDK.split('/').pop());
  });

  it('only src/ads/config.ts knows an ad address, and only src/ads/playgama.ts talks to the SDK', () => {
    const naming = (what: RegExp) => Object.entries(src).filter(([, code]) => what.test(code)).map(([p]) => p.replace('../', ''));
    expect(naming(/https:\/\/[\w.]*playgama\.com\/ads/)).toEqual(['src/ads/config.ts']);
    expect(naming(/requestOutOfPageAd\(/)).toEqual(['src/ads/playgama.ts']);
    expect(naming(/interstitial_preroll|interstitial_on_return|requestPageAd|requestStickyBanner|'rewarded'/)).toEqual([]);
  });

  it('ads.txt, the SDK address and the account agree, and ads.txt comes before the HTTPS redirect', () => {
    expect(PLAYGAMA_SDK).toBe(`https://playgama.com/ads/v0.3.js?clid=${PLAYGAMA_CLID}`);
    const rule = `RewriteRule ^ads\\.txt$ https://ads.playgama.com/ads-txt/${PLAYGAMA_CLID}.txt [R=301,L]`;
    expect(htaccess).toContain(rule);
    expect(htaccess.indexOf(rule)).toBeLessThan(htaccess.indexOf('RewriteCond %{HTTPS}'));
  });
});

describe('the answer', () => {
  it('is unknown until given, lasts six months either way, then is asked again', () => {
    for (const choice of ['granted', 'denied'] as const) {
      let now = 1_000;
      const store = memory();
      const consent = new ConsentStore(store, 'k', () => now);
      expect(consent.choice).toBeNull();
      consent.choose(choice);
      now += CHOICE_LASTS_MS - 1;
      expect(new ConsentStore(store, 'k', () => now).choice).toBe(choice);
      now += 1;
      expect(consent.choice).toBeNull();
    }
  });

  it('anything unreadable, older than the notice, or dated in the future is no answer', () => {
    const now = 1_000_000;
    for (const bad of ['', '{', 'null', '[]', '"granted"', '{"choice":"granted"}', '{"choice":"yes","at":1,"notice":1}',
      `{"choice":"granted","at":${now},"notice":0}`, `{"choice":"granted","at":${now + 1},"notice":1}`]) {
      const store = memory();
      store.setItem('k', bad);
      expect(new ConsentStore(store, 'k', () => now).choice, bad).toBeNull();
    }
  });

  it('is kept for the visit when storage is missing or full, and a refusal in another tab counts here', () => {
    const none = new ConsentStore(null, 'k');
    none.choose('granted');
    expect(none.choice).toBe('granted');
    const full = new ConsentStore({ ...memory(), setItem() { throw new Error('quota'); } }, 'k');
    full.choose('denied');
    expect(full.choice).toBe('denied');
    const store = memory();
    const here = new ConsentStore(store, 'k');
    here.choose('granted');
    new ConsentStore(store, 'k').choose('denied');
    expect(here.choice).toBe('denied');
  });

  it('is never in the save, and a preview answer is not an answer to real ads', () => {
    expect(choiceKey('preview')).not.toBe(choiceKey('live'));
    for (const key of [choiceKey('live'), choiceKey('preview'), SAVE_KEY, V2_SAVE_KEY, LEGACY_SAVE_KEY, PREPROD_SAVE_KEY]) {
      expect(key.startsWith(GAME_PREFIX), key).toBe(true);
    }
    expect(new Set([choiceKey('live'), choiceKey('preview'), SAVE_KEY, PREPROD_SAVE_KEY]).size).toBe(4);
  });
});

describe('asking and withdrawing', () => {
  it('holds the game while asking; closing the first question is a refusal, closing it in Options changes nothing', async () => {
    const rig = adsRig();
    expect(rig.ads.unanswered).toBe(true);
    const asking = rig.ads.askFirst();
    expect(rig.ads.holding).toBe(true);
    await asking;
    expect(rig.ads.holding).toBe(false);
    expect(rig.holds).toEqual([true, false]);
    expect(rig.consent.choice).toBe('denied');
    rig.answer = 'granted';
    await rig.ads.review();
    rig.answer = null;
    await rig.ads.review();
    expect(rig.consent.choice).toBe('granted');
    expect(rig.asks).toEqual([null, 'denied', 'granted']);
    expect(rig.source.asked).toHaveLength(0);
  });

  it('a question that cannot open is a refusal and lets the game go on', async () => {
    const rig = adsRig({ ask: () => Promise.reject(new Error('no dialog')) });
    await rig.ads.askFirst();
    expect(rig.consent.choice).toBe('denied');
    expect(rig.ads.holding).toBe(false);
  });

  it('a withdrawal stops ads at once and drops a loaded SDK at the next safe point, once', async () => {
    const rig = adsRig();
    rig.consent.choose('granted');
    rig.ads.forReport();
    const adBreak = rig.ads.forReport()!;
    adBreak.update(0.1, 0, 2.4, false);
    rig.source.fill();
    expect(rig.source.asked).toHaveLength(1);
    rig.answer = 'denied';
    await rig.ads.review();
    expect(rig.forgets, 'its storage goes at once').toBe(1);
    expect(rig.reloads, 'the page only on a menu').toBe(0);
    adBreak.update(5, 0, 2.4, false);
    expect(rig.source.shows).toBe(0);
    rig.ads.settle();
    expect(rig.forgets).toBe(2);
    expect(rig.reloads).toBe(1);
  });

  it('a refusal also removes what an earlier visit stored, without a reload', async () => {
    const rig = adsRig();
    rig.answer = 'denied';
    await rig.ads.review();
    rig.ads.settle();
    expect(rig.forgets).toBe(1);
    expect(rig.reloads).toBe(0);
  });

  it('a refusal that cannot be stored still ends the earlier yes, for the next visit too', () => {
    const store = memory();
    new ConsentStore(store, 'k').choose('granted');
    const full = { ...store, setItem() { throw new Error('quota'); } };
    new ConsentStore(full, 'k').choose('denied');
    expect(new ConsentStore(store, 'k').choice).toBeNull();
  });

  it('the same in the real wiring, with a store that is already full when the page loads', async () => {
    const store = memory();
    new ConsentStore(store, choiceKey('preview')).choose('granted');
    vi.stubGlobal('window', {
      location: { ...PREPROD, search: '?ads=preview' },
      localStorage: { ...store, setItem() { throw new Error('quota'); } },
    });
    vi.stubGlobal('document', { hidden: false }); // no DOM: the question cannot open, which is a refusal
    await createAds(false, () => {}, () => false).askFirst();
    vi.unstubAllGlobals();
    expect(new ConsentStore(store, choiceKey('preview')).choice).toBeNull();
  });

  it('a reload is safe only when the whole save is on disk', () => {
    const store = memory();
    const session = new SaveSession(store);
    session.writeProgress({ ...session.save, glorbs: 5 });
    expect(session.stored).toBe(true);
    session.writeProgress(Object.fromEntries(Object.entries(session.save).reverse()) as unknown as SaveData);
    expect(session.stored, 'whatever the key order').toBe(true);
    expect(new SaveSession(null).stored).toBe(false);
    const full = new SaveSession({ ...store, setItem() { throw new Error('quota'); } });
    expect(full.stored).toBe(true);
    full.writeProgress({ ...full.save, glorbs: 6 });
    expect(full.stored).toBe(false);
  });

  it('removes what the SDK stored and leaves every game key alone', () => {
    const area = (keys: string[]) => {
      const m = new Map(keys.map((k) => [k, 'x']));
      return { m, get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, removeItem: (k: string) => void m.delete(k) };
    };
    const kept = [SAVE_KEY, V2_SAVE_KEY, LEGACY_SAVE_KEY, PREPROD_SAVE_KEY, choiceKey('live'), LAST_AD_KEY];
    const local = area(['pg_a', ...kept, 'pg_b']);
    const session = area(['pg_s']);
    const written: string[] = [];
    const document = { get cookie() { return 'pg=1; other=2'; }, set cookie(v: string) { written.push(v); } };
    forgetTrackers({ localStorage: local, sessionStorage: session, document } as unknown as Window);
    expect([...local.m.keys()]).toEqual(kept);
    expect(session.m.size).toBe(0);
    expect(written).toEqual(['pg=; Max-Age=0; Path=/', 'other=; Max-Age=0; Path=/']);
  });
});

it('the privacy page has both languages the question links to, and names who receives the data', () => {
  for (const id of ['en', 'fr']) expect(privacy).toContain(`<article id="${id}"`);
  expect(privacy.match(/LeadToChanges L\.L\.C-FZ/g)).toHaveLength(2);
});
