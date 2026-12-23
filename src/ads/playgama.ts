// The only file that talks to Playgama's SDK (v0.3, https://wiki.playgama.com/playgama-ad/integration/standalone-sdk).
// Nothing is loaded until the first `request`.

interface OutOfPageAd {
  readonly state: string;
  show(): void;
  addEventListener(event: 'ready' | 'rendered' | 'empty' | 'closed', fn: () => void): void;
}

interface PgAds {
  init(options?: { gameId?: string }): Promise<void>;
  requestOutOfPageAd(type: 'interstitial'): Promise<OutOfPageAd>;
}

declare global {
  interface Window {
    pgAds?: PgAds;
    pgAdsCallbacks?: Array<() => void>;
  }
}

export interface AdEvents {
  /** An ad is loaded; `show` puts it on screen and may throw. */
  ready(show: () => void): void;
  /** The ad is on screen. */
  rendered(): void;
  closed(): void;
  /** No ad: no fill, a blocked or broken SDK, a rejected request. */
  none(): void;
}

export interface AdSource {
  /** The SDK script has been added to this page, so only a reload removes it. */
  readonly loaded: boolean;
  request(on: AdEvents): void;
}

export class PlaygamaSource implements AdSource {
  private sdk: Promise<PgAds> | null = null;

  constructor(private readonly url: string) {}

  get loaded(): boolean {
    return this.sdk !== null;
  }

  request(on: AdEvents): void {
    void this.ask(on).catch(() => on.none());
  }

  private async ask(on: AdEvents): Promise<void> {
    // one load per page: a blocked or broken SDK stays that way and is never fetched again
    const sdk = await (this.sdk ??= load(this.url));
    const ad = await sdk.requestOutOfPageAd('interstitial');
    let told = false;
    const ready = (): void => {
      if (told) return;
      told = true;
      on.ready(() => ad.show());
    };
    ad.addEventListener('ready', ready);
    ad.addEventListener('rendered', () => on.rendered());
    ad.addEventListener('empty', () => on.none());
    ad.addEventListener('closed', () => on.closed());
    if (ad.state === 'ready') ready();
    else if (ad.state === 'empty') on.none();
  }
}

function load(url: string): Promise<PgAds> {
  return new Promise((resolve, reject) => {
    const start = (): void => {
      const sdk = window.pgAds;
      if (!sdk) return reject(new Error('Playgama SDK missing'));
      sdk.init({ gameId: 'night-shift' }).then(() => resolve(sdk), reject);
    };
    (window.pgAdsCallbacks ??= []).push(start);
    const script = document.createElement('script');
    script.async = true;
    script.src = url;
    script.onerror = () => reject(new Error('Playgama SDK blocked'));
    // a blocker can answer with an empty script, which never runs the callback
    script.onload = () => {
      if (!window.pgAds) reject(new Error('Playgama SDK missing'));
    };
    document.head.append(script);
  });
}
