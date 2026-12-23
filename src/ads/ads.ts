// Ads as the game sees them: may this report have one, must the player be asked first, and is the game waiting behind
// an ad or the question. With `mode` 'off' every answer is no and nothing is loaded. Guide: docs/guides/ads.md.
import type { AdMode } from './config';
import { AdBreak } from './ad-break';
import type { AdChoice, ConsentStore } from './consent';
import type { AdSource } from './playgama';

/** Between two ads: at least one report without, and this long. */
export const AD_GAP_MS = 8 * 60 * 1000;
export const REPORTS_BETWEEN = 1;

export interface AdsDeps {
  readonly mode: AdMode;
  readonly consent: ConsentStore;
  readonly source: AdSource;
  /** Opens the question; null means it was closed without an answer. */
  readonly ask: (current: AdChoice | null) => Promise<AdChoice | null>;
  /** The game stopped waiting, or started to. */
  readonly onHold: (held: boolean) => void;
  readonly hidden: () => boolean;
  /** Remove what the SDK left in this page and its storage. */
  readonly forget: () => void;
  readonly now?: () => number;
}

export class Ads {
  private current: AdBreak | null = null;
  private adUp = false;
  private asking = false;
  private lastShown = -Infinity;
  private reportsSince = 0;
  private withdrawn = false;

  constructor(private readonly deps: AdsDeps) {}

  /** Ads exist in this build and on this host: the question and its Options entry show. */
  get offered(): boolean {
    return this.deps.mode !== 'off';
  }

  /** The game waits, silent: an ad or the question is on top of it. */
  get holding(): boolean {
    return this.adUp || this.asking;
  }

  /** The player has not answered yet, or answered too long ago. */
  get unanswered(): boolean {
    return this.offered && !this.asking && this.deps.consent.choice === null;
  }

  /** The chance of an ad on the report about to open, if it may have one. */
  forReport(): AdBreak | undefined {
    if (!this.offered) return undefined;
    const now = this.now();
    const rested = this.reportsSince >= REPORTS_BETWEEN && now - this.lastShown >= AD_GAP_MS;
    this.reportsSince++;
    if (!rested || !this.agreed) return undefined;
    return (this.current = new AdBreak(this.deps.source, {
      allowed: () => this.agreed && !this.deps.hidden(),
      showing: (on) => this.setAdUp(on),
    }));
  }

  /** Ask before the first ad could appear. Closing the question without answering is a no (CNIL). */
  async askFirst(): Promise<void> {
    await this.open((answer) => answer ?? 'denied');
  }

  /** The Options entry: the question again, showing the answer in force; closing it changes nothing. */
  async review(): Promise<void> {
    await this.open((answer) => answer);
  }

  /** The tab went to the background: this report's chance is gone, so coming back never brings an ad. */
  tabHidden(): void {
    this.current?.cancel();
  }

  /** A press reached the game, so no ad covers it: never leave it waiting for a `closed` that does not come. */
  gamePressed(): void {
    if (this.adUp) this.setAdUp(false);
  }

  /** Between shifts, with everything saved: finish a withdrawal by dropping the SDK from the page. */
  settle(): void {
    if (!this.withdrawn) return;
    this.withdrawn = false;
    this.deps.forget();
  }

  private get agreed(): boolean {
    return !this.withdrawn && this.deps.consent.choice === 'granted';
  }

  private now(): number {
    return (this.deps.now ?? Date.now)();
  }

  private async open(settled: (answer: AdChoice | null) => AdChoice | null): Promise<void> {
    if (!this.offered || this.asking) return;
    this.asking = true;
    this.deps.onHold(true);
    try {
      const answer = settled(await this.deps.ask(this.deps.consent.choice).catch(() => null));
      if (answer) this.deps.consent.choose(answer);
      if (answer === 'denied') {
        this.current?.cancel();
        if (this.deps.source.loaded) this.withdrawn = true;
      } else if (answer === 'granted') this.withdrawn = false;
    } finally {
      this.asking = false;
      this.deps.onHold(this.holding);
    }
  }

  private setAdUp(on: boolean): void {
    if (on) {
      this.lastShown = this.now();
      this.reportsSince = 0;
    }
    if (this.adUp === on) return;
    this.adUp = on;
    this.deps.onHold(this.holding);
  }
}
