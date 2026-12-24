// REGRESSIONS E31: one ad chance per report, asked for and shown only while the player is still reading it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AD_GAP_MS } from '../src/ads/ads';
import { ASK_SECONDS, LATE_SECONDS, QUIET_SECONDS } from '../src/ads/ad-break';
import { PlaygamaSource, type AdEvents } from '../src/ads/playgama';
import { adsRig, agree } from './ads-fixtures';

const NOTICE = 2.4;

/** A consented player on the second eligible report, with the report's clock in the test's hands. */
async function ready() {
  const rig = adsRig();
  await agree(rig);
  rig.ads.forReport();
  const adBreak = rig.ads.forReport()!;
  const at = (left: number, touched = false, dt = 0.05) => adBreak.update(dt, left, NOTICE, touched);
  return { ...rig, rig, adBreak, at };
}

describe('an ad break', () => {
  it('loads the SDK when the notice goes up, asks once just before the moment, and shows once the report has been read', async () => {
    const { adBreak, at, source, ads } = await ready();
    at(NOTICE + 0.1);
    expect(source.prepared).toBe(0);
    expect(adBreak.announced).toBe(false);
    at(NOTICE);
    expect(adBreak.announced).toBe(true);
    expect(source.prepared).toBe(1);
    expect(source.asked).toHaveLength(0);
    at(ASK_SECONDS);
    source.fill();
    at(0.1);
    expect(source.shows).toBe(0);
    at(0);
    expect(source.shows).toBe(1);
    expect(ads.holding).toBe(true);
    expect(adBreak.announced).toBe(false);
    source.asked[0]!.closed();
    expect(ads.holding).toBe(false);
    for (let i = 0; i < 100; i++) at(-i);
    expect(source.asked).toHaveLength(1);
    expect(source.shows).toBe(1);
  });

  it('waits for a quiet second after any touch, and gives up when it comes too late', async () => {
    const { at, source } = await ready();
    at(1);
    source.fill();
    at(0, true);
    at(-0.5, false, QUIET_SECONDS - 0.01);
    expect(source.shows).toBe(0);
    at(-0.6, false, 0.02);
    expect(source.shows).toBe(1);
    const late = await ready();
    late.at(1);
    late.at(-LATE_SECONDS - 0.01);
    late.source.fill();
    late.at(-LATE_SECONDS - 0.02);
    expect(late.source.shows).toBe(0);
    expect(late.adBreak.announced).toBe(false);
  });

  it.each(['leaving the report', 'hiding the tab', 'no fill'])('%s ends it, whatever the SDK says later', async (how) => {
    const { adBreak, at, source, ads, holds } = await ready();
    at(1);
    if (how === 'leaving the report') adBreak.cancel();
    else if (how === 'hiding the tab') ads.tabHidden();
    else source.asked[0]!.none();
    source.fill();
    source.asked[0]!.rendered();
    source.asked[0]!.closed();
    at(0);
    at(-1);
    expect(source.shows).toBe(0);
    expect(source.asked).toHaveLength(1);
    expect(holds).toEqual([]);
  });

  it('asks for nothing in a hidden tab, or once consent is gone', async () => {
    const hidden = await ready();
    hidden.rig.hidden = true;
    hidden.at(1);
    hidden.rig.hidden = false;
    hidden.at(0.5);
    expect(hidden.source.prepared + hidden.source.asked.length).toBe(0);
    const gone = await ready();
    gone.consent.choose('denied');
    gone.at(1);
    expect(gone.source.prepared + gone.source.asked.length).toBe(0);
  });

  it.each(['leaving the report', 'hiding the tab', 'refusing'])('%s tells a slow load to stop', async (how) => {
    const { adBreak, at, source, ads, rig } = await ready();
    at(1);
    expect(source.asked[0]!.wanted()).toBe(true);
    if (how === 'leaving the report') adBreak.cancel();
    else if (how === 'hiding the tab') ads.tabHidden();
    else {
      rig.answer = 'denied';
      await ads.review();
    }
    expect(source.asked[0]!.wanted()).toBe(false);
  });

  it('never leaves the game waiting: a show that throws, or a press that reaches the game, ends the wait', async () => {
    const broken = await ready();
    broken.source.onShow = () => { throw new Error('not ready'); };
    broken.at(1);
    broken.source.fill();
    broken.at(0);
    expect(broken.ads.holding).toBe(false);
    broken.source.asked[0]!.rendered();
    expect(broken.ads.holding).toBe(false);
    const stuck = await ready();
    stuck.at(1);
    stuck.source.fill();
    stuck.at(0);
    stuck.ads.gamePressed();
    expect(stuck.ads.holding).toBe(false);
    // the slow ad then opens over whatever the player went on to: the game waits behind it, paused
    stuck.source.asked[0]!.rendered();
    expect(stuck.ads.holding).toBe(true);
    stuck.source.asked[0]!.closed();
    stuck.source.asked[0]!.closed();
    expect(stuck.holds).toEqual([true, false, true, false]);
  });
});

describe('how often', () => {
  it('gives the first report and the one after an ad a rest, and keeps ads eight minutes apart', async () => {
    const rig = adsRig();
    await agree(rig);
    const show = (): boolean => {
      const adBreak = rig.ads.forReport();
      adBreak?.update(0, 1, NOTICE, false);
      if (!adBreak) return false;
      rig.source.fill();
      adBreak.update(1, 0, NOTICE, false);
      rig.source.asked.at(-1)!.closed();
      return true;
    };
    expect([show(), show(), show(), show()]).toEqual([false, true, false, false]);
    // a reload does not bring the next ad sooner
    const reloaded = adsRig({ storage: rig.store });
    await agree(reloaded);
    reloaded.now = rig.now + AD_GAP_MS - 1;
    expect([1, 2, 3].map(() => reloaded.ads.forReport())).toEqual([undefined, undefined, undefined]);
    reloaded.now++;
    expect(reloaded.ads.forReport()).toBeDefined();
    rig.now += AD_GAP_MS;
    expect([show(), show()]).toEqual([true, false]);
  });

  it('an unanswered, refused, unconfirmed or ad-free build never gets a break', async () => {
    const unknown = adsRig();
    const refused = adsRig();
    refused.consent.choose('denied');
    const off = adsRig({ mode: 'off' });
    await agree(off);
    const unconfirmed = adsRig();
    unconfirmed.consent.choose('granted');
    for (const { ads } of [unknown, refused, off, unconfirmed]) for (let i = 0; i < 5; i++) expect(ads.forReport()).toBeUndefined();
    expect(off.ads.unanswered).toBe(false);
    expect(off.ads.offered).toBe(false);
  });
});

describe('the Playgama SDK adapter', () => {
  afterEach(() => vi.unstubAllGlobals());

  class Banner extends EventTarget {
    state = 'loading';
    show = vi.fn();
    to(state: string): void {
      this.state = state;
      this.dispatchEvent(new Event(state));
    }
  }

  function page() {
    const scripts: { src: string; onerror?: () => void }[] = [];
    const window: Record<string, any> = {};
    vi.stubGlobal('window', window);
    vi.stubGlobal('document', { createElement: () => ({}), head: { append: (s: (typeof scripts)[0]) => scripts.push(s) } });
    const got: string[] = [];
    const asks = { wanted: true };
    const shows: (() => void)[] = [];
    const on: AdEvents = { wanted: () => asks.wanted, ready: (show) => (got.push('ready'), shows.push(show)), rendered: () => got.push('rendered'), closed: () => got.push('closed'), none: () => got.push('none') };
    return { scripts, window, got, asks, shows, on, source: new PlaygamaSource('sdk.js') };
  }
  const settle = () => new Promise((r) => setTimeout(r));

  it('loads one script on the first request only, then follows ready, rendered, closed', async () => {
    const { scripts, window, got, shows, on, source } = page();
    expect(source.loaded).toBe(false);
    expect(scripts).toHaveLength(0);
    const banner = new Banner();
    const asked: string[] = [];
    source.request(on);
    window.pgAds = { init: async () => {}, requestOutOfPageAd: async (type: string) => (asked.push(type), banner) };
    window.pgAdsCallbacks.forEach((fn: () => void) => fn());
    await settle();
    for (const s of ['ready', 'rendered', 'closed']) banner.to(s);
    expect(banner.show).not.toHaveBeenCalled();
    shows[0]!();
    expect(banner.show).toHaveBeenCalledOnce();
    expect(got).toEqual(['ready', 'rendered', 'closed']);
    source.request(on);
    await settle();
    expect(scripts.map((s) => s.src)).toEqual(['sdk.js']);
    expect(asked).toEqual(['interstitial', 'interstitial']);
  });

  it.each(['the script', 'init'])('contacts nobody further when the player has left during %s, and works again later', async (during) => {
    const { scripts, window, got, asks, on, source } = page();
    const calls: string[] = [];
    let started = (): void => {};
    source.prepare(on.wanted);
    source.request(on);
    window.pgAds = {
      init: () => (calls.push('init'), new Promise<void>((r) => { started = r; })),
      requestOutOfPageAd: async () => (calls.push('request'), new Banner()),
    };
    if (during === 'the script') asks.wanted = false;
    window.pgAdsCallbacks[0]();
    await settle();
    asks.wanted = false;
    started();
    await settle();
    expect(calls).toEqual(during === 'the script' ? [] : ['init']);
    expect(got).toEqual(['none']);
    asks.wanted = true;
    source.request(on);
    await settle();
    started();
    await settle();
    expect(calls).toEqual(['init', 'request']);
    expect(scripts).toHaveLength(1);
  });

  it('an ad that is ready, or empty, before anyone listens still counts', async () => {
    for (const [state, want] of [['ready', 'ready'], ['empty', 'none']] as const) {
      const { window, got, on, source } = page();
      const banner = new Banner();
      banner.state = state;
      source.request(on);
      window.pgAds = { init: async () => {}, requestOutOfPageAd: async () => banner };
      window.pgAdsCallbacks[0]();
      await settle();
      expect(got).toEqual([want]);
    }
  });

  it.each(['blocked', 'init fails', 'request rejected'])('%s: no ad, and a dead SDK is not fetched again', async (how) => {
    const { scripts, window, got, on, source } = page();
    source.request(on);
    if (how === 'blocked') scripts[0]!.onerror!();
    else {
      const no = async () => { throw new Error('no'); };
      window.pgAds = { init: how === 'init fails' ? no : async () => {}, requestOutOfPageAd: no };
      window.pgAdsCallbacks[0]();
    }
    await settle();
    source.request(on);
    await settle();
    expect(got).toEqual(['none', 'none']);
    expect(scripts).toHaveLength(1);
  });
});
