// The one chance of an ad on one shift report. The report drives it: `update` runs only while the report is live, so an
// ad can neither be requested nor shown once the player has pressed Next or Retry, and nothing here ever waits on a
// timer. Why this moment: docs/guides/ads.md.
import type { Breaks, Interstitial } from 'playgama-consent';

/** The ad is asked for this long before its moment: Playgama flags one left ready for more than two seconds. */
export const ASK_SECONDS = 1.5;
/** An ad that is not ready this long after its moment is dropped. */
export const LATE_SECONDS = 3;
/** No ad opens under a finger that has just tapped, or is about to again. */
export const QUIET_SECONDS = 1;

export interface AdBreakHost {
  /** The player's yes still stands and the tab is visible. */
  allowed(): boolean;
  /** There is no ad after all. */
  none(): void;
  /** The ad is on screen (`true`), or has gone (`false`). */
  showing(on: boolean): void;
}

export class AdBreak {
  private phase: 'waiting' | 'announced' | 'over' = 'waiting';
  private ad: Interstitial | null = null;
  private quiet = QUIET_SECONDS;
  private ask: () => void = () => {};
  private readonly end = new AbortController();

  constructor(private readonly breaks: Breaks, private readonly host: AdBreakHost) {}

  /** The report says that an ad may follow. */
  get announced(): boolean {
    return this.phase === 'announced';
  }

  /**
   * @param left Seconds until the report has been read; negative after that.
   * @param notice Seconds the notice needs to be read: it goes up, and the ad host gets ready, this long before the ad's
   *   moment.
   * @param touched A finger is down, or was pressed this frame.
   */
  update(dt: number, left: number, notice: number, touched: boolean): void {
    if (this.phase === 'over') return;
    this.quiet = touched ? 0 : this.quiet + dt;
    if (this.phase === 'waiting' && left > notice) return;
    if (left < -LATE_SECONDS || !this.host.allowed()) return this.cancel();
    if (this.phase === 'waiting') {
      this.phase = 'announced';
      void this.request();
    }
    if (left <= ASK_SECONDS) this.ask();
    if (left <= 0 && this.ad && this.quiet >= QUIET_SECONDS) {
      this.phase = 'over';
      this.host.showing(true);
      void this.ad.show().then(() => this.host.showing(false));
    }
  }

  /** The player left the report, or the tab went to the background: no ad opens any more. One on screen stays. */
  cancel(): void {
    if (this.phase !== 'over') this.stop();
  }

  /** Ends everything, an ad on screen too. */
  stop(): void {
    this.phase = 'over';
    this.end.abort();
  }

  private async request(): Promise<void> {
    const when = new Promise<void>((resolve) => { this.ask = resolve; });
    this.ad = await this.breaks.request({ signal: this.end.signal, when });
    if (this.ad || this.phase === 'over') return;
    this.phase = 'over';
    this.host.none();
  }
}
