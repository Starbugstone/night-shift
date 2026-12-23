// The one chance of an ad on one shift report. The report drives it: `update` runs only while the report is live, so an
// ad can neither be requested nor shown once the player has pressed Next or Retry, and nothing here ever waits on a
// timer. Why this moment: docs/guides/ads.md.
import type { AdSource } from './playgama';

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
  private phase: 'waiting' | 'asked' | 'over' = 'waiting';
  private show: (() => void) | null = null;
  private quiet = QUIET_SECONDS;

  constructor(private readonly source: AdSource, private readonly host: AdBreakHost) {}

  /** The report says that an ad may follow. */
  get announced(): boolean {
    return this.phase === 'asked';
  }

  /**
   * @param left Seconds until the report has been read; negative after that.
   * @param notice Seconds the notice needs to be read: the ad is requested this long before its moment.
   * @param touched A finger is down, or was pressed this frame.
   */
  update(dt: number, left: number, notice: number, touched: boolean): void {
    if (this.phase === 'over') return;
    this.quiet = touched ? 0 : this.quiet + dt;
    if (this.phase === 'waiting') {
      if (left <= notice) this.request();
      return;
    }
    if (left < -LATE_SECONDS || !this.host.allowed()) return this.cancel();
    if (left <= 0 && this.show && this.quiet >= QUIET_SECONDS) this.open(this.show);
  }

  /** The player left the report, or the tab went to the background. */
  cancel(): void {
    this.phase = 'over';
    this.show = null;
  }

  private request(): void {
    if (!this.host.allowed()) return this.cancel();
    this.phase = 'asked';
    let opened = false;
    let gone = false;
    const done = (): void => {
      this.cancel();
      if (opened && !gone) this.host.showing(false);
      gone = true;
    };
    this.source.request({
      ready: (show) => {
        if (this.phase !== 'asked') return;
        this.show = () => {
          opened = true;
          show();
        };
      },
      // a slow ad can appear after the player has already moved on: the game must wait for it there too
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
