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
  /** The report still wants an ad. Asked again before every step that contacts Playgama: a slow load can outlive it. */
  wanted(): boolean;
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
  /** Loads the SDK ahead of the request, so the ad itself can be asked for close to its moment. */
  prepare(wanted: () => boolean): void;
  request(on: AdEvents): void;
}

export class PlaygamaSource implements AdSource {
  /** One load and one start per page: a blocked or broken SDK stays that way and is never fetched again. */
  private script: Promise<PgAds> | null = null;
  private started: Promise<void> | null = null;

  constructor(private readonly url: string) {}

  get loaded(): boolean {
    return this.script !== null;
  }

  prepare(wanted: () => boolean): void {
    void this.sdk(wanted).catch(() => {}); // the request that follows reports it
  }

  request(on: AdEvents): void {
    void this.ask(on).catch(() => on.none());
  }

  private async sdk(wanted: () => boolean): Promise<PgAds | null> {
    if (!wanted()) return null;
    const sdk = await (this.script ??= load(this.url));
    if (!wanted()) return null;
    await (this.started ??= sdk.init({ gameId: 'night-shift' }));
    return wanted() ? sdk : null;
  }

  private async ask(on: AdEvents): Promise<void> {
    const sdk = await this.sdk(on.wanted);
    if (!sdk) return on.none();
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
      if (window.pgAds) resolve(window.pgAds);
      else reject(new Error('Playgama SDK missing'));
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
