// Ads as the game sees them: may this report have one, must the player be asked first, and is the game waiting behind
// an ad or a question. With `mode` 'off' every answer is no and nothing is contacted. Two answers are needed: the game's
// own question says whether the player wants ads at all, and only a yes there lets the ad host be contacted, where the
// consent platform's signal alone lets the SDK load. The second half is the playgama-consent package. Guide: docs/guides/ads.md.
import type { Breaks, Choice, StoredPreference } from 'playgama-consent';
import type { AdMode } from './config';
import { AdBreak } from './ad-break';
import type { KeyValueStore } from '../levels/save';

/** Between two ads: at least one report without, and this long. */
export const AD_GAP_MS = 8 * 60 * 1000;
export const REPORTS_BETWEEN = 1;
export const LAST_AD_KEY = 'night-shift-ad-last';

export interface AdsDeps {
  readonly mode: AdMode;
  readonly preference: StoredPreference;
  readonly breaks: Breaks;
  /** Holds the time of the last ad, so a reload never brings the next one sooner. */
  readonly storage: KeyValueStore | null;
  /** Opens the question; null means it was closed without an answer. */
  readonly ask: (current: Choice | null) => Promise<Choice | null>;
  /** An ad opens. */
  readonly onAd: () => void;
  /** The game stopped waiting, or started to. */
  readonly onHold: (held: boolean) => void;
  readonly hidden: () => boolean;
  readonly now?: () => number;
}

export class Ads {
  private current: AdBreak | null = null;
  private adUp = false;
  /** The question or the consent platform's window is up; aborting closes the window. */
  private asking: AbortController | null = null;
  private clearing = false;
  private lastShown = 0;
  private reportsSince = 0;
  private held = false;

  constructor(private readonly deps: AdsDeps) {}

  /** Ads exist in this build and on this host: the question and its Options entry show. */
  get offered(): boolean {
    return this.deps.mode !== 'off';
  }

  /** The game waits, silent: an ad or a question is on top of it. */
  get holding(): boolean {
    return this.adUp || this.asking !== null;
  }

  /** `askFirst` has something to do: no answer yet, one too old, or a yes the consent platform wants to ask about again. */
  get unanswered(): boolean {
    const { preference, breaks } = this.deps;
    return this.offered && !this.asking && (preference.answer === null || (preference.yes() !== null && breaks.consent === 'asking'));
  }

  /** The chance of an ad on the report about to open, if it may have one. */
  forReport(): AdBreak | undefined {
    if (!this.offered) return undefined;
    const { preference, breaks, hidden } = this.deps;
    const now = this.now();
    const rested = this.reportsSince >= REPORTS_BETWEEN && now - this.lastAd() >= AD_GAP_MS;
    this.reportsSince++;
    if (!rested || preference.yes() === null) return undefined;
    return (this.current = new AdBreak(breaks, {
      allowed: () => preference.yes() !== null && !hidden(),
      none: () => this.heed(),
      showing: (on) => this.setAdUp(on),
    }));
  }

  /** Ask before the first ad could appear. Closing the question without answering is a no (CNIL). */
  async askFirst(): Promise<void> {
    if (this.deps.preference.yes() !== null) await this.waiting((signal) => this.confirm(signal));
    else await this.question((answer) => answer ?? 'denied');
  }

  /** The Options entry: the question again, showing the answer in force; closing it changes nothing. */
  async review(): Promise<void> {
    await this.question((answer) => answer);
  }

  /** The tab went to the background: this report's chance is gone, so coming back never brings an ad. */
  tabHidden(): void {
    this.current?.cancel();
  }

  /** A press reached the game, so nothing covers it, or the player pressed the way out of an ad: stop waiting for it. */
  resume(): void {
    this.asking?.abort();
    if (this.adUp) this.current?.stop();
  }

  /** On a menu: clear what an earlier yes left on the ad host, if that has not worked yet. */
  settle(): void {
    if (this.offered && !this.asking) void this.clear();
  }

  private lastAd(): number {
    try {
      return Math.max(this.lastShown, Number(this.deps.storage?.getItem(LAST_AD_KEY)) || 0);
    } catch {
      return this.lastShown;
    }
  }

  private now(): number {
    return (this.deps.now ?? Date.now)();
  }

  private async question(settled: (answer: Choice | null) => Choice | null): Promise<void> {
    await this.waiting(async (signal) => {
      const { preference, breaks } = this.deps;
      const answer = settled(await this.deps.ask(preference.answer?.choice ?? null).catch(() => null));
      if (answer === 'denied') this.refuse();
      if (answer !== 'granted') return;
      if (preference.yes() === null && !preference.choose('granted')) return; // the browser won't keep it: a no for this visit
      if (breaks.consent !== 'granted') await this.confirm(signal);
    });
  }

  private async confirm(signal: AbortSignal): Promise<void> {
    await this.deps.breaks.confirm(signal);
    this.heed();
  }

  /** A no given to the consent platform is a no here too, or the game would go on saying "accepted". */
  private heed(): void {
    if (this.deps.breaks.consent === 'refused' && this.deps.preference.yes() !== null) this.refuse();
  }

  private refuse(): void {
    this.deps.preference.choose('denied');
    this.current?.stop();
    void this.clear();
  }

  private async clear(): Promise<void> {
    const { preference, breaks } = this.deps;
    if (this.clearing || !preference.leftovers) return;
    this.clearing = true;
    if (await breaks.forget()) preference.cleared();
    this.clearing = false;
  }

  private async waiting(work: (signal: AbortSignal) => Promise<void>): Promise<void> {
    if (!this.offered || this.asking) return;
    this.current?.cancel();
    this.asking = new AbortController();
    this.sync();
    try {
      await work(this.asking.signal);
    } catch {
      /* a question that breaks is no consent, and the game goes on */
    } finally {
      this.asking = null;
      this.sync();
    }
  }

  private setAdUp(on: boolean): void {
    if (on) {
      this.lastShown = this.now();
      try {
        this.deps.storage?.setItem(LAST_AD_KEY, String(this.lastShown));
      } catch {
        /* full: remembered for this visit */
      }
      this.reportsSince = 0;
    }
    this.adUp = on;
    if (on) this.deps.onAd();
    this.sync();
  }

  private sync(): void {
    if (this.held === this.holding) return;
    this.held = this.holding;
    this.deps.onHold(this.held);
  }
}
