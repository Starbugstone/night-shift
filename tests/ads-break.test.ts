// REGRESSIONS E31: one ad chance per report, asked for and shown only while the player is still reading it.
import { describe, expect, it } from 'vitest';
import { AD_GAP_MS } from '../src/ads/ads';
import { ASK_SECONDS, LATE_SECONDS, QUIET_SECONDS } from '../src/ads/ad-break';
import { adsRig, agree, settle } from './ads-fixtures';

const NOTICE = 2.4;

/** A consented player on the second eligible report, with the report's clock in the test's hands. */
async function ready() {
  const rig = adsRig();
  await agree(rig);
  rig.ads.forReport();
  const adBreak = rig.ads.forReport()!;
  const at = async (left: number, touched = false, dt = 0.05): Promise<void> => {
    adBreak.update(dt, left, NOTICE, touched);
    await settle();
  };
  const fill = async (): Promise<void> => {
    rig.breaks.requests[0]!.fill();
    await settle();
  };
  return { rig, ads: rig.ads, requests: rig.breaks.requests, adBreak, at, fill };
}

describe('an ad break', () => {
  it('gets ready when the notice goes up, asks just before the moment, and shows once the report has been read', async () => {
    const { adBreak, at, fill, requests, ads } = await ready();
    await at(NOTICE + 0.1);
    expect(requests).toHaveLength(0);
    expect(adBreak.announced).toBe(false);
    await at(NOTICE);
    expect(adBreak.announced).toBe(true);
    expect(requests).toHaveLength(1);
    expect(requests[0]!.asked).toBe(false);
    await at(ASK_SECONDS);
    expect(requests[0]!.asked).toBe(true);
    await fill();
    await at(0.1);
    expect(requests[0]!.shows).toBe(0);
    await at(0);
    expect(requests[0]!.shows).toBe(1);
    expect(ads.holding).toBe(true);
    expect(adBreak.announced).toBe(false);
    requests[0]!.close();
    await settle();
    expect(ads.holding).toBe(false);
    for (let i = 0; i < 100; i++) await at(-i);
    expect(requests).toHaveLength(1);
    expect(requests[0]!.shows).toBe(1);
  });

  it('waits for a quiet second after any touch, and gives up when it comes too late', async () => {
    const { at, fill, requests } = await ready();
    await at(1);
    await fill();
    await at(0, true);
    await at(-0.5, false, QUIET_SECONDS - 0.01);
    expect(requests[0]!.shows).toBe(0);
    await at(-0.6, false, 0.02);
    expect(requests[0]!.shows).toBe(1);
    const late = await ready();
    await late.at(1);
    await late.at(-LATE_SECONDS - 0.01);
    expect(late.requests[0]!.signal.aborted).toBe(true);
    await late.fill();
    await late.at(-LATE_SECONDS - 0.02);
    expect(late.requests[0]!.shows).toBe(0);
    expect(late.adBreak.announced).toBe(false);
  });

  it.each(['leaving the report', 'hiding the tab', 'refusing', 'no fill'])('%s ends it, loaded or not, whatever comes later', async (how) => {
    for (const loaded of [false, true]) {
      const { adBreak, at, fill, requests, ads, rig } = await ready();
      await at(1);
      if (loaded) await fill();
      if (how === 'leaving the report') adBreak.cancel();
      else if (how === 'hiding the tab') ads.tabHidden();
      else if (how === 'refusing') {
        rig.answer = 'denied';
        await ads.review();
      } else if (loaded) continue;
      else requests[0]!.none();
      await settle();
      if (how !== 'no fill') expect(requests[0]!.signal.aborted).toBe(true);
      await fill();
      await at(0);
      await at(-1);
      expect(requests[0]!.shows).toBe(0);
      expect(requests).toHaveLength(1);
      expect(rig.shown).toBe(0);
    }
  });

  it('asks for nothing in a hidden tab, or once the player has said no', async () => {
    const hidden = await ready();
    hidden.rig.hidden = true;
    await hidden.at(1);
    hidden.rig.hidden = false;
    await hidden.at(0.5);
    expect(hidden.requests).toHaveLength(0);
    const gone = await ready();
    gone.rig.preference.choose('denied');
    await gone.at(1);
    expect(gone.requests).toHaveLength(0);
  });

  it('never leaves the game waiting: a press that reaches it, or the way out, ends the ad at once', async () => {
    const { at, fill, requests, ads, rig } = await ready();
    await at(1);
    await fill();
    await at(0);
    ads.tabHidden(); // an ad on screen stays: it may have opened a page of its own
    expect(ads.holding).toBe(true);
    ads.resume();
    await settle();
    expect(requests[0]!.signal.aborted).toBe(true);
    expect(rig.holds).toEqual([true, false]);
  });

  it('heeds what the consent platform says when an ad is asked for', async () => {
    const asks = await ready();
    await asks.at(1);
    asks.rig.breaks.consent = 'asking';
    asks.requests[0]!.none();
    await settle();
    expect(asks.rig.preference.yes(), 'it wants to ask again: before the next memo').not.toBeNull();
    expect(asks.ads.unanswered).toBe(true);
    const refused = await ready();
    await refused.at(1);
    refused.rig.breaks.consent = 'refused';
    refused.requests[0]!.none();
    await settle();
    expect(refused.rig.preference.answer?.choice).toBe('denied');
    expect(refused.rig.breaks.forgets).toBe(1);
  });
});

describe('how often', () => {
  it('gives the first report and the one after an ad a rest, and keeps ads eight minutes apart', async () => {
    const rig = adsRig();
    await agree(rig);
    const show = async (): Promise<boolean> => {
      const adBreak = rig.ads.forReport();
      if (!adBreak) return false;
      adBreak.update(0, 1, NOTICE, false);
      const request = rig.breaks.requests.at(-1)!;
      request.fill();
      await settle();
      adBreak.update(1, 0, NOTICE, false);
      request.close();
      await settle();
      return request.shows === 1;
    };
    expect([await show(), await show(), await show(), await show()]).toEqual([false, true, false, false]);
    // a reload does not bring the next ad sooner
    const reloaded = adsRig({ storage: rig.store });
    await agree(reloaded);
    reloaded.now = rig.now + AD_GAP_MS - 1;
    expect([1, 2, 3].map(() => reloaded.ads.forReport())).toEqual([undefined, undefined, undefined]);
    reloaded.now++;
    expect(reloaded.ads.forReport()).toBeDefined();
    rig.now += AD_GAP_MS;
    expect([await show(), await show()]).toEqual([true, false]);
  });

  it('an unanswered, refused or ad-free build never gets a break', async () => {
    const unknown = adsRig();
    const refused = adsRig();
    refused.preference.choose('denied');
    const off = adsRig({ mode: 'off' });
    await agree(off);
    for (const { ads } of [unknown, refused, off]) for (let i = 0; i < 5; i++) expect(ads.forReport()).toBeUndefined();
    expect(off.ads.unanswered).toBe(false);
    expect(off.ads.offered).toBe(false);
  });
});
