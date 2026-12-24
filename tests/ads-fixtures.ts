import { Ads, type AdsDeps } from '../src/ads/ads';
import { ConsentStore, choiceKey, type AdChoice } from '../src/ads/consent';
import type { AdEvents, AdSource } from '../src/ads/playgama';
import type { ConsentPlatform } from '../src/ads/tcf';
import type { KeyValueStore } from '../src/levels/save';

export function memory(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

/** Playgama's side, played by the test: it records each request and answers when told to. */
export class FakeSource implements AdSource {
  readonly asked: AdEvents[] = [];
  prepared = 0;
  shows = 0;
  onShow: () => void = () => {};

  get loaded(): boolean {
    return this.prepared > 0;
  }

  prepare(): void {
    this.prepared++;
  }

  request(on: AdEvents): void {
    this.asked.push(on);
  }

  fill(i = this.asked.length - 1): void {
    this.asked[i]!.ready(() => {
      this.shows++;
      this.onShow();
    });
  }
}

/** The consent platform, played by the test: once open, it says `reply` (or keeps its window up while null). */
export class FakePlatform implements ConsentPlatform {
  state: ConsentPlatform['state'] = 'unknown';
  onChange = (): void => {};
  opens = 0;
  reply: 'granted' | 'refused' | 'unknown' | null = 'granted';
  private done = (): void => {};

  get loaded(): boolean {
    return this.opens > 0;
  }

  async open(): Promise<void> {
    this.opens++;
    if (this.reply) return this.say(this.reply);
    this.say('asking');
    await new Promise<void>((r) => { this.done = r; });
  }

  say(state: ConsentPlatform['state']): void {
    this.state = state;
    this.onChange();
    if (state !== 'asking') this.done();
  }

  dismiss(): void {
    if (this.state === 'asking') this.say('unknown');
  }
}

export interface AdsRig {
  ads: Ads;
  platform: FakePlatform;
  source: FakeSource;
  consent: ConsentStore;
  store: ReturnType<typeof memory>;
  holds: boolean[];
  asks: (AdChoice | null)[];
  /** What the player answers next. */
  answer: AdChoice | null;
  now: number;
  hidden: boolean;
  forgets: number;
  reloads: number;
}

export function adsRig(over: Partial<AdsDeps> = {}): AdsRig {
  const store = memory();
  const source = new FakeSource();
  const platform = new FakePlatform();
  const rig = { source, platform, store, holds: [], asks: [], answer: null, now: 1_800_000_000_000, hidden: false, forgets: 0, reloads: 0 } as unknown as AdsRig;
  rig.consent = new ConsentStore(store, choiceKey('live'), () => rig.now);
  rig.ads = new Ads({
    mode: 'live',
    consent: rig.consent,
    platform,
    source,
    storage: store,
    ask: async (current) => {
      rig.asks.push(current);
      return rig.answer;
    },
    onHold: (held) => rig.holds.push(held),
    hidden: () => rig.hidden,
    forget: () => void rig.forgets++,
    reload: () => void rig.reloads++,
    now: () => rig.now,
    ...over,
  });
  return rig;
}

/** A player who has said yes twice: to the game's question, and in the platform's window. */
export async function agree(rig: AdsRig): Promise<void> {
  rig.consent.choose('granted');
  await rig.platform.open();
}
