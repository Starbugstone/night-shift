// The one chance of an ad on one shift report. The report drives it: `update` runs only while the report is live, so an
// ad can neither be requested nor shown once the player has pressed Next or Retry, and nothing here ever waits on a
// timer. Why this moment: docs/guides/ads.md.
import type { AdSource } from './playgama';

/** The ad is asked for this long before its moment: Playgama flags one left ready for more than two seconds. */
export const ASK_SECONDS = 1.5;
/** An ad that is not ready this long after its moment is dropped. */
export const LATE_SECONDS = 3;
/** No ad opens under a finger that has just tapped, or is about to again. */
export const QUIET_SECONDS = 1;

export interface AdBreakHost {
  /** Consent still stands and the tab is visible. */
  allowed(): boolean;
  /** The ad was told to show (`true`), or has gone (`false`). */
  showing(on: boolean): void;
}

export class AdBreak {
  private phase: 'waiting' | 'announced' | 'asked' | 'over' = 'waiting';
  private show: (() => void) | null = null;
  private quiet = QUIET_SECONDS;

  constructor(private readonly source: AdSource, private readonly host: AdBreakHost) {}

  /** The report says that an ad may follow. */
  get announced(): boolean {
    return this.phase === 'announced' || this.phase === 'asked';
  }

  /** Still worth contacting Playgama for: the report is live, the answer is yes and the tab is visible. */
  private readonly wanted = (): boolean => this.announced && this.host.allowed();

  /**
   * @param left Seconds until the report has been read; negative after that.
   * @param notice Seconds the notice needs to be read: it goes up, and the SDK loads, this long before the ad's moment.
   * @param touched A finger is down, or was pressed this frame.
   */
  update(dt: number, left: number, notice: number, touched: boolean): void {
    if (this.phase === 'over') return;
    this.quiet = touched ? 0 : this.quiet + dt;
    if (this.phase === 'waiting') {
      if (left > notice) return;
      this.phase = 'announced';
      if (this.wanted()) this.source.prepare(this.wanted);
    }
    if (left < -LATE_SECONDS || !this.wanted()) return this.cancel();
    if (this.phase === 'announced') {
      if (left <= ASK_SECONDS) this.request();
      return;
    }
    if (left <= 0 && this.show && this.quiet >= QUIET_SECONDS) this.open(this.show);
  }

  /** The player left the report, or the tab went to the background. */
  cancel(): void {
    this.phase = 'over';
    this.show = null;
  }

  private request(): void {
    this.phase = 'asked';
    let opened = false;
    let gone = false;
    const done = (): void => {
      this.cancel();
      if (opened && !gone) this.host.showing(false);
      gone = true;
    };
    this.source.request({
      wanted: this.wanted,
      ready: (show) => {
        if (this.phase !== 'asked') return;
        this.show = () => {
          opened = true;
          show();
        };
      },
      // the SDK cannot take back a `show`: an ad that draws after the player has moved on pauses the game there too
      rendered: () => {
        if (opened && !gone) this.host.showing(true);
      },
      closed: done,
      none: done,
    });
  }

  private open(show: () => void): void {
    this.cancel();
    this.host.showing(true);
    try {
      show();
    } catch {
      this.host.showing(false);
    }
  }
}
