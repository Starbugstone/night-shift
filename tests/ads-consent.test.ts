// REGRESSIONS E31: nothing outside the game is contacted unless this host offers ads and the player said yes. What counts
// as consent, and how the ad host is kept apart, is tested in the playgama-consent package.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOTICE_VERSION, choiceKey, createAds, createPreference } from '../src/ads';
import { LAST_AD_KEY } from '../src/ads/ads';
import { AD_HOSTS, adSetup } from '../src/ads/config';
import { FramePlace, WAY_OUT_MS } from '../src/ads/frame';
import { PREPROD_SAVE_KEY } from '../src/core/storage';
import { LEGACY_SAVE_KEY, SAVE_KEY, V2_SAVE_KEY } from '../src/levels/save';
import { adsRig, agree, memory, settle } from './ads-fixtures';
import htaccess from '../public/.htaccess?raw';
import packageJson from '../package.json?raw';
import privacy from '../public/privacy.html?raw';

const src = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const PRODUCTION = { hostname: 'nightshift.starbugstone.com', pathname: '/' };
const PREPROD = { hostname: 'preprod.nightshift.starbugstone.com', pathname: '/' };
const MONTH = 30 * 24 * 60 * 60 * 1000;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('where ads run', () => {
  it('ships with no ad host at all', () => {
    expect(AD_HOSTS).toEqual([]);
    for (const at of [PRODUCTION, PREPROD, { hostname: 'starbugstone.github.io', pathname: '/night-shift/' }]) {
      expect(adSetup({ ...at, search: '' }, false)).toEqual({ mode: 'off' });
    }
  });

  it('only a listed host is live, and listing preprod leaves production off', () => {
    const hosts = [{ host: PREPROD.hostname, frame: 'https://breaks.example/' }];
    expect(adSetup({ ...PREPROD, search: '' }, false, hosts)).toEqual({ mode: 'live', frame: 'https://breaks.example/' });
    expect(adSetup({ ...PRODUCTION, search: '' }, false, hosts).mode).toBe('off');
  });

  it('the preview works on preprod and in test builds, never in production', () => {
    const search = '?ads=preview';
    expect(adSetup({ ...PREPROD, search }, false).mode).toBe('preview');
    expect(adSetup({ hostname: 'localhost', pathname: '/', search }, true).mode).toBe('preview');
    expect(adSetup({ ...PRODUCTION, search }, false).mode).toBe('off');
  });

  it("the game's code holds no ad address, SDK call or consent signal: those belong on the ad host", () => {
    const naming = (what: RegExp) => Object.entries(src).filter(([, code]) => what.test(code)).map(([p]) => p.replace('../', ''));
    expect(naming(/https:\/\/[\w.]*playgama\.com|pgAds|__tcfapi|playgama-consent\/host/)).toEqual([]);
    expect(naming(/from 'playgama-consent(\/pretend)?'/).every((p) => p.startsWith('src/ads/'))).toBe(true);
  });

  it('the shared package is pinned to one release file', () => {
    expect(JSON.parse(packageJson).dependencies['playgama-consent'])
      .toMatch(/^https:\/\/github\.com\/Starbugstone\/playgama-consent\/releases\/download\/v(\d+\.\d+\.\d+)\/playgama-consent-\1\.tgz$/);
  });

  it("ads.txt goes to the account's list, before the HTTPS redirect", () => {
    const rule = 'RewriteRule ^ads\\.txt$ https://ads.playgama.com/ads-txt/p_ec3f24d8-b7b1-4f3d-940e-56b2b819d71d.txt [R=301,L]';
    expect(htaccess).toContain(rule);
    expect(htaccess.indexOf(rule)).toBeLessThan(htaccess.indexOf('RewriteCond %{HTTPS}'));
  });
});

describe('the answer', () => {
  it.each(['granted', 'denied'] as const)('%s lasts six months, then is asked again', (choice) => {
    let now = 1e12;
    const preference = createPreference(memory(), 'live', () => now);
    preference.choose(choice);
    now += 5.9 * MONTH;
    expect(preference.answer?.choice).toBe(choice);
    now += 0.2 * MONTH;
    expect(preference.answer).toBeNull();
  });

  it('is never in the save, and a preview answer is not an answer to real ads', () => {
    expect(new Set([choiceKey('live'), choiceKey('preview'), LAST_AD_KEY, SAVE_KEY, V2_SAVE_KEY, LEGACY_SAVE_KEY, PREPROD_SAVE_KEY]).size).toBe(7);
    const store = memory();
    createPreference(store, 'preview').choose('granted');
    expect(createPreference(store, 'live').answer).toBeNull();
    expect(NOTICE_VERSION).toBeGreaterThan(0);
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
    expect(rig.preference.answer?.choice).toBe('denied');
    expect(rig.breaks.confirms + rig.breaks.forgets, 'a first no contacts nobody, not even our ad host').toBe(0);
    rig.answer = 'granted';
    await rig.ads.review();
    rig.answer = null;
    await rig.ads.review();
    expect(rig.preference.yes()).not.toBeNull();
    expect(rig.asks).toEqual([null, 'denied', 'granted']);
    expect(rig.breaks.confirms).toBe(1);
    expect(rig.breaks.requests).toHaveLength(0);
  });

  it.each(['full', 'dropping'] as const)('a yes that a %s storage does not keep is a no for this visit: no contact, no ad, no second question', async (fault) => {
    const store = memory();
    store.setItem = () => {
      if (fault === 'full') throw new DOMException('full', 'QuotaExceededError');
    };
    const rig = adsRig({ preference: createPreference(store, 'live'), storage: store });
    rig.answer = 'granted';
    await rig.ads.askFirst();
    rig.ads.settle();
    await settle();
    expect(rig.asks).toEqual([null]);
    expect(rig.ads.unanswered).toBe(false);
    rig.ads.forReport();
    expect(rig.ads.forReport()).toBeUndefined();
    expect(rig.breaks.confirms + rig.breaks.forgets + rig.breaks.requests.length).toBe(0);
    await rig.ads.review();
    expect(rig.asks, 'Options says no').toEqual([null, 'denied']);
  });

  it('a question that cannot open is a refusal and lets the game go on', async () => {
    const rig = adsRig({ ask: () => Promise.reject(new Error('no dialog')) });
    await rig.ads.askFirst();
    expect(rig.preference.answer?.choice).toBe('denied');
    expect(rig.ads.holding).toBe(false);
  });

  it("a no in the consent platform's window is a no here too; no answer there is not", async () => {
    const refused = adsRig();
    refused.answer = 'granted';
    refused.breaks.reply = 'refused';
    await refused.ads.askFirst();
    expect(refused.preference.answer?.choice).toBe('denied');
    const silent = adsRig();
    silent.answer = 'granted';
    silent.breaks.reply = 'none';
    await silent.ads.askFirst();
    expect(silent.preference.yes()).not.toBeNull();
    expect(silent.ads.unanswered, 'a blocked platform is not asked for again and again').toBe(false);
  });

  it('a yes while a yes stands keeps it, and asks the platform only when it has not answered', async () => {
    const rig = adsRig();
    await agree(rig);
    const yes = rig.preference.yes();
    rig.answer = 'granted';
    await rig.ads.review();
    expect(rig.breaks.confirms).toBe(1);
    rig.breaks.consent = 'none'; // a later visit
    await rig.ads.review();
    expect(rig.breaks.confirms).toBe(2);
    expect(rig.preference.yes()).toBe(yes);
  });

  it('the way out closes the platform\'s window, and the game goes on', async () => {
    const rig = adsRig();
    rig.answer = 'granted';
    rig.breaks.reply = null;
    const asking = rig.ads.askFirst();
    await settle();
    expect(rig.ads.holding).toBe(true);
    rig.ads.resume();
    await asking;
    expect(rig.ads.holding).toBe(false);
  });

  it('a withdrawal clears the ad host, and tries again on a menu when it could not', async () => {
    const rig = adsRig();
    await agree(rig);
    const forget = vi.spyOn(rig.breaks, 'forget').mockResolvedValue(false);
    rig.answer = 'denied';
    await rig.ads.review();
    await settle();
    expect(forget).toHaveBeenCalledTimes(1);
    forget.mockResolvedValue(true);
    rig.ads.settle();
    await settle();
    rig.ads.settle();
    await settle();
    expect(forget).toHaveBeenCalledTimes(2);
  });

  it('a yes that ran out is cleared from the ad host too', async () => {
    const rig = adsRig();
    await agree(rig);
    rig.ads.settle();
    await settle();
    expect(rig.breaks.forgets).toBe(0);
    rig.now += 7 * MONTH;
    rig.ads.settle();
    await settle();
    expect(rig.breaks.forgets).toBe(1);
  });
});

describe('the page', () => {
  function page(search: string) {
    const made: Array<Record<string, any>> = [];
    const element = () => {
      const classes = new Set<string>();
      const e: Record<string, any> = {
        children: [], removed: false, listeners: {}, classList: classes,
        append: (...c: unknown[]) => e.children.push(...c), remove: () => { e.removed = true; }, addEventListener: (t: string, fn: () => void) => { e.listeners[t] = fn; },
      };
      Object.defineProperty(classes, 'contains', { value: (c: string) => classes.has(c) });
      made.push(e);
      return e;
    };
    const body = element();
    vi.stubGlobal('window', { location: { ...PREPROD, origin: 'https://preprod.nightshift.starbugstone.com', search }, localStorage: memory() });
    vi.stubGlobal('document', { hidden: false, body, head: element(), createElement: element });
    return { made, body };
  }

  it('off: nothing is added to the page or stored', () => {
    const { made } = page('');
    const before = made.length;
    const ads = createAds(false, () => {});
    ads.settle();
    ads.resume();
    expect(ads.offered || ads.unanswered || ads.holding).toBe(false);
    expect(ads.forReport()).toBeUndefined();
    expect(made).toHaveLength(before);
    expect((window.localStorage as unknown as ReturnType<typeof memory>).data.size).toBe(0);
  });

  it('an ad gets ready without taking touches, then has the screen, with a way out that is late and always the game\'s', () => {
    vi.useFakeTimers();
    const { body } = page('');
    const leave = vi.fn();
    const place = new FramePlace(leave);
    place.open(); // a preview has no frame
    expect(body.children).toEqual([]);
    const frame = document.createElement('iframe') as unknown as Record<string, any>;
    place.mount(frame as never, 'break');
    expect(frame.className).toBe('outside break');
    expect(frame.classList.has('open')).toBe(false);
    place.open();
    expect(frame.classList.has('open')).toBe(true);
    const strip = body.children.at(-1);
    vi.advanceTimersByTime(WAY_OUT_MS - 1);
    expect(strip.children).toEqual([]);
    vi.advanceTimersByTime(1);
    strip.children[0].listeners.click();
    expect(leave).toHaveBeenCalledOnce();
    place.close();
    expect(strip.removed).toBe(true);
    place.mount(document.createElement('iframe'), 'forget');
    expect(body.children.at(-1).className).toBe('outside forget');
    place.mount(document.createElement('iframe'), 'consent');
    place.close();
    vi.advanceTimersByTime(WAY_OUT_MS * 2);
    expect(body.children.at(-1).children, 'no button after the strip has gone').toEqual([]);
  });
});

it('the privacy page has both languages the question links to, and says that ads are off for as long as they are', () => {
  for (const id of ['en', 'fr']) expect(privacy).toContain(`<article id="${id}"`);
  for (const off of ['Night Shift shows no ads.', 'Night Shift n’affiche aucune publicité.']) {
    expect(privacy.includes(off), 'rewrite the page before listing a host').toBe(AD_HOSTS.length === 0);
  }
});
