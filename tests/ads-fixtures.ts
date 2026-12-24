import type { Choice, KeyValueStore, StoredPreference } from 'playgama-consent';
import { ScriptedBreaks } from 'playgama-consent/pretend';
import { createPreference } from '../src/ads';
import { Ads, type AdsDeps } from '../src/ads/ads';

export function memory(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

/** Lets every promise already settled run on. */
export const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

export interface AdsRig {
  ads: Ads;
  /** The ad host, played by the test. */
  breaks: ScriptedBreaks;
  preference: StoredPreference;
  store: ReturnType<typeof memory>;
  holds: boolean[];
  asks: (Choice | null)[];
  /** What the player answers next. */
  answer: Choice | null;
  now: number;
  hidden: boolean;
  /** Ads opened. */
  shown: number;
}

export function adsRig(over: Partial<AdsDeps> = {}): AdsRig {
  const store = memory();
  const breaks = new ScriptedBreaks();
  const rig = { breaks, store, holds: [], asks: [], answer: null, now: 1_800_000_000_000, hidden: false, shown: 0 } as unknown as AdsRig;
  rig.preference = createPreference(store, 'live', () => rig.now);
  rig.ads = new Ads({
    mode: 'live',
    preference: rig.preference,
    breaks,
    storage: store,
    ask: async (current) => {
      rig.asks.push(current);
      return rig.answer;
    },
    onAd: () => void rig.shown++,
    onHold: (held) => rig.holds.push(held),
    hidden: () => rig.hidden,
    now: () => rig.now,
    ...over,
  });
  return rig;
}

/** A player who has said yes twice: to the game's question, and to the consent platform. */
export async function agree(rig: AdsRig): Promise<void> {
  rig.preference.choose('granted');
  await rig.breaks.confirm();
}
