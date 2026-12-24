// REGRESSIONS E31: the SDK loads only on a certified consent platform's own yes, and either refusal ends it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PATIENCE_MS, PURPOSES, TcfPlatform, answerIn, type TcData } from '../src/ads/tcf';
import { adsRig, agree } from './ads-fixtures';

const consents = (...yes: number[]) => ({ consents: Object.fromEntries(yes.map((p) => [p, true])) });
const YES: TcData = { tcString: 'abc', gdprApplies: true, isServiceSpecific: true, eventStatus: 'useractioncomplete', purpose: consents(...PURPOSES) };

describe('what counts as consent', () => {
  it('a valid string with every purpose the notice names', () => {
    expect(answerIn(YES)).toBe('granted');
    for (const p of PURPOSES) expect(answerIn({ ...YES, purpose: consents(...PURPOSES.filter((q) => q !== p)) }), `without purpose ${p}`).toBe('refused');
    expect(answerIn({ ...YES, purpose: {} })).toBe('refused');
  });

  it('anything the platform leaves out or marks invalid is no consent, and not the player\'s refusal either', () => {
    for (const bad of [{ tcString: '' }, { tcString: undefined }, { gdprApplies: false }, { gdprApplies: undefined }, { isServiceSpecific: false }]) {
      expect(answerIn({ ...YES, ...bad }), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe('the consent platform on the page', () => {
  type Api = (...call: unknown[]) => any;
  let scripts: { src: string; onerror?: () => void }[];
  let frames: { name?: string }[];
  let relay: (e: unknown) => void;
  let window: { __tcfapi?: Api; addEventListener: Api };

  beforeEach(() => {
    vi.useFakeTimers();
    scripts = [];
    frames = [];
    window = { addEventListener: (_, fn) => { relay = fn as typeof relay; } };
    vi.stubGlobal('window', window);
    vi.stubGlobal('document', {
      createElement: () => ({ style: {} }),
      head: { append: (s: (typeof scripts)[0]) => scripts.push(s) },
      body: { append: (f: (typeof frames)[0]) => frames.push(f) },
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Opens it, then plays the real platform: takes the queue and answers its listener. */
  function opened() {
    const platform = new TcfPlatform('cmp.js');
    const states: string[] = [];
    platform.onChange = () => states.push(platform.state);
    let done = false;
    void platform.open().then(() => { done = true; });
    const [command, version, listener] = window.__tcfapi!()[0];
    expect([command, version]).toEqual(['addEventListener', 2]);
    return { platform, states, say: (tc: TcData | null, ok = true) => listener(tc, ok), done: async () => (await vi.advanceTimersByTimeAsync(0), done) };
  }

  it('is not there until opened, then loads once, with the queue and the frame that ads look for', () => {
    const platform = new TcfPlatform('cmp.js');
    expect([scripts.length, frames.length, window.__tcfapi, platform.loaded]).toEqual([0, 0, undefined, false]);
    void platform.open();
    void platform.open();
    expect(scripts.map((s) => s.src)).toEqual(['cmp.js']);
    expect(frames.map((f) => f.name)).toEqual(['__tcfapiLocator']);
    expect(platform.loaded).toBe(true);
    const pong = vi.fn();
    window.__tcfapi!('ping', 2, pong);
    expect(pong).toHaveBeenCalledWith(expect.objectContaining({ cmpLoaded: false, cmpStatus: 'stub' }), true);
  });

  it('waits as long as its window is up, then takes the answer, and follows later changes', async () => {
    const { platform, states, say, done } = opened();
    say({ gdprApplies: true, eventStatus: undefined });
    expect(states).toEqual([]);
    say({ ...YES, eventStatus: 'cmpuishown' });
    await vi.advanceTimersByTimeAsync(PATIENCE_MS * 20);
    expect(await done()).toBe(false);
    say(YES);
    expect(await done()).toBe(true);
    say({ ...YES, eventStatus: 'cmpuishown' });
    say({ ...YES, purpose: {} });
    expect(states).toEqual(['asking', 'granted', 'asking', 'refused']);
    expect(platform.state).toBe('refused');
  });

  it('a stored answer needs no window', async () => {
    const { platform, say, done } = opened();
    say({ ...YES, eventStatus: 'tcloaded' });
    expect(await done()).toBe(true);
    expect(platform.state).toBe('granted');
  });

  it.each(['blocked', 'silent', 'failing', 'not under GDPR', 'covered by nothing'])('%s: the game goes on, and it is no consent', async (how) => {
    const { platform, say, done } = opened();
    if (how === 'blocked') scripts[0]!.onerror!();
    else if (how === 'silent') await vi.advanceTimersByTimeAsync(PATIENCE_MS);
    else if (how === 'failing') say(null, false);
    else if (how === 'not under GDPR') say({ ...YES, gdprApplies: false });
    else {
      say({ ...YES, eventStatus: 'cmpuishown' });
      platform.dismiss();
    }
    expect(await done()).toBe(true);
    expect(platform.state).toBe('unknown');
  });

  it('relays a frame\'s question to the platform and its answer back, and ignores other messages', () => {
    opened();
    window.__tcfapi = (command, version, callback: any, parameter) => callback({ command, version, parameter }, true);
    const source = { postMessage: vi.fn() };
    for (const data of ['not json', null, { other: 1 }, 'null']) relay({ data, source });
    expect(source.postMessage).not.toHaveBeenCalled();
    const call = { __tcfapiCall: { command: 'ping', version: 2, callId: 7 } };
    const reply = { __tcfapiReturn: { returnValue: { command: 'ping', version: 2, parameter: undefined }, success: true, callId: 7 } };
    relay({ data: call, source });
    relay({ data: JSON.stringify(call), source });
    expect(source.postMessage.mock.calls.map(([m]) => m)).toEqual([reply, JSON.stringify(reply)]);
  });
});

describe('two answers', () => {
  it('a refusal of the game\'s question never loads the platform', async () => {
    const rig = adsRig();
    rig.answer = 'denied';
    await rig.ads.askFirst();
    expect(rig.platform.opens).toBe(0);
  });

  it('a yes opens the platform behind one wait, and its refusal counts as the player\'s answer', async () => {
    const rig = adsRig();
    rig.answer = 'granted';
    rig.platform.reply = null;
    const asking = rig.ads.askFirst();
    await Promise.resolve();
    await vi.waitFor(() => expect(rig.platform.state).toBe('asking'));
    rig.platform.say('refused');
    await asking;
    expect(rig.holds).toEqual([true, false]);
    expect(rig.consent.choice).toBe('denied');
    expect(rig.forgets, 'so a later yes is asked in full').toBe(1);
    expect(rig.reloads).toBe(0);
    for (let i = 0; i < 4; i++) expect(rig.ads.forReport()).toBeUndefined();
  });

  it('a platform that says nothing leaves the yes for the next visit, with no ad and no second question on this one', async () => {
    const rig = adsRig();
    rig.answer = 'granted';
    rig.platform.reply = 'unknown';
    await rig.ads.askFirst();
    expect(rig.consent.choice).toBe('granted');
    expect(rig.ads.unanswered).toBe(false);
    for (let i = 0; i < 4; i++) expect(rig.ads.forReport()).toBeUndefined();
  });

  it('a platform that breaks while loading never stops the game', async () => {
    const rig = adsRig();
    rig.answer = 'granted';
    rig.platform.open = () => Promise.reject(new Error('broken'));
    await rig.ads.askFirst();
    expect(rig.holds).toEqual([true, false]);
  });

  it('a no in the platform\'s own window later drops the ad, and the SDK with it on the next menu', async () => {
    const rig = adsRig();
    await agree(rig);
    rig.ads.forReport();
    const adBreak = rig.ads.forReport()!;
    adBreak.update(0.1, 0, 2.4, false);
    rig.source.fill();
    rig.platform.say('asking');
    expect(rig.ads.holding, 'the game waits behind it, whenever it opens').toBe(true);
    rig.platform.say('refused');
    expect(rig.ads.holding).toBe(false);
    adBreak.update(5, 0, 2.4, false);
    expect(rig.source.shows).toBe(0);
    expect(rig.consent.choice).toBe('denied');
    rig.ads.settle();
    expect(rig.reloads).toBe(1);
  });

  it.each(['the game', 'the platform'])('a yes after a no to %s starts afresh with a reload, and shows no ad before it', async (who) => {
    const rig = adsRig();
    rig.answer = 'granted';
    if (who === 'the platform') rig.platform.reply = 'refused';
    await rig.ads.askFirst();
    if (who === 'the game') {
      rig.answer = 'denied';
      await rig.ads.review();
      rig.answer = 'granted';
    }
    rig.platform.state = 'granted'; // whatever the old script still says
    await rig.ads.review();
    expect(rig.platform.opens).toBe(1);
    for (let i = 0; i < 4; i++) expect(rig.ads.forReport()).toBeUndefined();
    rig.ads.settle();
    expect(rig.reloads).toBe(1);
    expect(rig.consent.choice).toBe('granted');
  });

  it('a press that reaches the game ends the wait for a window nobody can see', async () => {
    const rig = adsRig();
    rig.answer = 'granted';
    rig.platform.reply = null;
    const asking = rig.ads.askFirst();
    await vi.waitFor(() => expect(rig.platform.state).toBe('asking'));
    rig.ads.gamePressed();
    await asking;
    expect(rig.ads.holding).toBe(false);
  });
});
