// Where the ad host's frame sits on the page. It gets its final size at once, because a frame that moves loads again. An ad
// gets ready behind the report's touches and takes them only once it opens. The strip below stays the game's own and
// holds a way out, for a window or an ad that never closes. Like the question's, these class names never say "ad".
import type { Purpose } from 'playgama-consent';
import { tr } from '../i18n';

/** Longer than an interstitial normally lasts, so the way out never competes with the ad's own button. */
export const WAY_OUT_MS = 30_000;

const CSS = `
.outside { position: fixed; inset: 0 0 auto; z-index: 2; width: 100%; height: calc(100% - 64px); border: 0; pointer-events: none; }
.outside.forget { visibility: hidden; }
.outside.open { pointer-events: auto; }
.outside-strip { position: fixed; inset: auto 0 0; z-index: 2; height: 64px; display: grid; place-content: center; background: #0b0820; }
.outside-strip button { min-height: 48px; padding: 0 20px; border: 0; border-radius: 12px; background: #4b2fa0; color: #fff;
  font: 800 16px system-ui, sans-serif; cursor: pointer; }
`;

export class FramePlace {
  private styled = false;
  private frame: HTMLIFrameElement | null = null;
  private strip: HTMLElement | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly leave: () => void) {}

  readonly mount = (frame: HTMLIFrameElement, purpose: Purpose): void => {
    if (!this.styled) {
      const sheet = document.createElement('style');
      sheet.textContent = CSS;
      document.head.append(sheet);
      this.styled = true;
    }
    frame.className = `outside ${purpose}`;
    frame.title = tr().ads.button;
    document.body.append(frame);
    this.frame = frame;
    if (purpose === 'consent') this.open();
  };

  /** The frame takes the screen. Does nothing in a preview, which has no frame. */
  readonly open = (): void => {
    if (!this.frame) return;
    this.close();
    this.frame.classList.add('open');
    const strip = (this.strip = document.createElement('div'));
    strip.className = 'outside-strip';
    document.body.append(strip);
    this.timer = setTimeout(() => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = tr().ads.leave;
      button.addEventListener('click', this.leave);
      strip.append(button);
    }, WAY_OUT_MS);
  };

  /** The game goes on. The package removes the frame itself. */
  close(): void {
    clearTimeout(this.timer);
    this.strip?.remove();
    this.strip = null;
  }
}
