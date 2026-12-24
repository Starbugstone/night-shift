// Ads as the game sees them: may this report have one, must the player be asked first, and is the game waiting behind
// an ad or a question. With `mode` 'off' every answer is no and nothing is loaded. Two answers are needed: the game's own
// question says whether the player wants ads at all, and only a yes there opens the consent platform, whose signal alone
// lets the SDK load. Guide: docs/guides/ads.md.
import type { AdMode } from './config';
import { AdBreak } from './ad-break';
import type { AdChoice, ConsentStore } from './consent';
import type { AdSource } from './playgama';
import type { ConsentPlatform } from './tcf';
import type { KeyValueStore } from '../levels/save';

/** Between two ads: at least one report without, and this long. */
export const AD_GAP_MS = 8 * 60 * 1000;
export const REPORTS_BETWEEN = 1;
export const LAST_AD_KEY = 'night-shift-ad-last';

export interface AdsDeps {
  readonly mode: AdMode;
  readonly consent: ConsentStore;
  readonly platform: ConsentPlatform;
  readonly source: AdSource;
  /** Holds the time of the last ad, so a reload never brings the next one sooner. */
  readonly storage: KeyValueStore | null;
  /** Opens the question; null means it was closed without an answer. */
  readonly ask: (current: AdChoice | null) => Promise<AdChoice | null>;
  /** The game stopped waiting, or started to. */
  readonly onHold: (held: boolean) => void;
  readonly hidden: () => boolean;
  /** Remove what the consent platform and the SDK stored on this site. */
  readonly forget: () => void;
  /** Drop their scripts from the page, unless that would lose progress. */
  readonly reload: () => void;
  readonly now?: () => number;
}

export class Ads {
  private current: AdBreak | null = null;
  private adUp = false;
  private asking = false;
  private lastShown = 0;
  private reportsSince = 0;
  private held = false;
  /** A script on this page still works from an answer the player has changed: no ads until a reload. */
  private stale = false;

  constructor(private readonly deps: AdsDeps) {
    deps.platform.onChange = () => {
      if (deps.platform.state === 'refused' && deps.consent.choice === 'granted') this.refuse();
      this.sync();
    };
  }

  /** Ads exist in this build and on this host: the question and its Options entry show. */
  get offered(): boolean {
    return this.deps.mode !== 'off';
  }

  /** The game waits, silent: an ad or a question is on top of it. */
  get holding(): boolean {
    return this.adUp || this.asking || this.deps.platform.state === 'asking';
  }

  /** `askFirst` has something to do: no answer yet, one too old, or a yes the platform has not confirmed on this page. */
  get unanswered(): boolean {
    const { consent, platform } = this.deps;
    return this.offered && !this.asking && (consent.choice === null || (consent.choice === 'granted' && !platform.loaded));
  }

  /** The chance of an ad on the report about to open, if it may have one. */
  forReport(): AdBreak | undefined {
    if (!this.offered) return undefined;
    const now = this.now();
    const rested = this.reportsSince >= REPORTS_BETWEEN && now - this.lastAd() >= AD_GAP_MS;
    this.reportsSince++;
    if (!rested || !this.agreed) return undefined;
    return (this.current = new AdBreak(this.deps.source, {
      allowed: () => this.agreed && !this.deps.hidden(),
      showing: (on) => this.setAdUp(on),
    }));
  }

  /** Ask before the first ad could appear. Closing the question without answering is a no (CNIL). */
  async askFirst(): Promise<void> {
    if (this.deps.consent.choice === 'granted') await this.waiting(() => this.deps.platform.open());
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

  /** A press reached the game, so nothing covers it: never leave it waiting for a word that does not come. */
  gamePressed(): void {
    this.deps.platform.dismiss();
    if (this.adUp) this.setAdUp(false);
  }

  /** On a menu, between shifts: finish a changed answer by dropping the old scripts from the page. */
  settle(): void {
    if (!this.stale) return;
    this.deps.forget();
    this.deps.reload();
  }

  private get agreed(): boolean {
    return !this.stale && this.deps.consent.choice === 'granted' && this.deps.platform.state === 'granted';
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

  private async question(settled: (answer: AdChoice | null) => AdChoice | null): Promise<void> {
    await this.waiting(async () => {
      const { consent, platform } = this.deps;
      const before = consent.choice;
      const answer = settled(await this.deps.ask(before).catch(() => null));
      if (answer === 'denied') this.refuse();
      if (answer !== 'granted') return;
      consent.choose('granted');
      if (!platform.loaded) return platform.open();
      if (before === 'granted' && platform.state === 'granted') return;
      // it has already answered on this page: a reload with nothing stored lets it ask again
      this.deps.forget();
      this.stale = true;
    });
  }

  /** Whichever question the no came from: both answers go, so a later yes is asked in full. */
  private refuse(): void {
    this.deps.consent.choose('denied');
    this.deps.forget(); // also what an earlier visit left
    if (this.deps.source.loaded) this.stale = true;
  }

  private async waiting(work: () => Promise<void>): Promise<void> {
    if (!this.offered || this.asking) return;
    this.current?.cancel();
    this.asking = true;
    this.sync();
    try {
      await work();
    } catch {
      /* a question that breaks is no consent, and the game goes on */
    } finally {
      this.asking = false;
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
    this.sync();
  }

  private sync(): void {
    if (this.held === this.holding) return;
    this.held = this.holding;
    this.deps.onHold(this.held);
  }
}
