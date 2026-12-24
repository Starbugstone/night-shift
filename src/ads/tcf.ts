// The player's consent as an IAB Europe registered platform states it (CMP API v2,
// https://github.com/InteractiveAdvertisingBureau/GDPR-Transparency-and-Consent-Framework). Playgama's SDK reads the
// same `__tcfapi` by itself, so the platform must be on the page first. The game never makes a signal of its own.
//
// Shared with Prospect Hollow, which keeps the same file: it imports nothing and uses only syntax that Node and Vite can
// strip, so change both copies together (docs/guides/ads.md).

/** The part of the API's TCData this file reads. */
export interface TcData {
  tcString?: string;
  gdprApplies?: boolean;
  isServiceSpecific?: boolean;
  eventStatus?: string;
  purpose?: { consents?: Record<number, boolean | undefined> };
}

type Callback = (data: TcData | null, success: boolean) => void;
type TcfApi = (command?: string, version?: number, callback?: Callback, parameter?: unknown) => unknown;

declare global {
  interface Window {
    __tcfapi?: TcfApi;
  }
}

/** Store and read data on the device, choose ads with limited data, measure ads. Any one missing means no ad. */
export const PURPOSES = [1, 2, 7] as const;

/** The game stops waiting for a platform that shows nothing after this long. */
export const PATIENCE_MS = 2500;

/** Null when the platform states nothing the game may rely on: that is not a yes, and not the player's no either.
 *  Every player is asked, wherever they are, so a platform that says GDPR does not apply is set up wrong. */
export function answerIn(tc: TcData): 'granted' | 'refused' | null {
  if (tc.gdprApplies !== true || !tc.tcString || tc.isServiceSpecific === false) return null;
  return PURPOSES.every((p) => tc.purpose?.consents?.[p] === true) ? 'granted' : 'refused';
}

export interface ConsentPlatform {
  /** `asking`: its window is on screen. `unknown`: not loaded, blocked, or nothing valid said. */
  readonly state: 'unknown' | 'asking' | 'granted' | 'refused';
  /** Its script has been added to this page, so only a reload starts it afresh. */
  readonly loaded: boolean;
  /** The state changed, at any time: the player can reopen the platform's window. */
  onChange: () => void;
  /** Loads the platform, which asks the player if it has no valid answer. Ends with an answer, or without one. */
  open(): Promise<void>;
  /** The player can reach the game, so its window is not in the way: stop waiting for it. */
  dismiss(): void;
}

export class TcfPlatform implements ConsentPlatform {
  state: ConsentPlatform['state'] = 'unknown';
  onChange = (): void => {};
  private opened: Promise<void> | null = null;
  private done = (): void => {};
  private readonly url: string;

  constructor(url: string) {
    this.url = url;
  }

  get loaded(): boolean {
    return this.opened !== null;
  }

  open(): Promise<void> {
    return (this.opened ??= new Promise((resolve) => {
      this.done = resolve;
      setTimeout(() => {
        if (this.state !== 'asking') resolve();
      }, PATIENCE_MS);
      installStub();
      window.__tcfapi!('addEventListener', 2, (tc, success) => this.hear(tc, success));
      const script = document.createElement('script');
      script.async = true;
      script.src = this.url;
      script.onerror = () => resolve();
      document.head.append(script);
    }));
  }

  dismiss(): void {
    if (this.state === 'asking') this.become('unknown');
  }

  private hear(tc: TcData | null, success: boolean): void {
    if (!success || !tc) this.become('unknown');
    else if (tc.eventStatus === 'cmpuishown') this.become('asking');
    // the first call may come while the platform still loads, without either status
    else if (tc.eventStatus === 'tcloaded' || tc.eventStatus === 'useractioncomplete') this.become(answerIn(tc) ?? 'unknown');
  }

  private become(state: ConsentPlatform['state']): void {
    this.state = state;
    this.onChange();
    if (state !== 'asking') this.done();
  }
}

/** What the API asks of a page before the platform's own script runs: a queue it empties on arrival, and a named frame
 *  with a message relay through which ads in frames find the answer. */
function installStub(): void {
  if (window.__tcfapi) return;
  const queue: unknown[] = [];
  window.__tcfapi = (...call) => {
    if (!call.length) return queue;
    if (call[0] === 'ping') call[2]?.({ cmpLoaded: false, cmpStatus: 'stub', apiVersion: '2.2' } as TcData, true);
    else queue.push(call);
    return undefined;
  };
  const locator = document.createElement('iframe');
  locator.name = '__tcfapiLocator';
  locator.style.display = 'none';
  document.body.append(locator);
  window.addEventListener('message', (e: MessageEvent<unknown>) => {
    const text = typeof e.data === 'string';
    let data = e.data;
    try {
      if (text) data = JSON.parse(e.data as string);
    } catch {
      return; // someone else's message
    }
    const call = (data as { __tcfapiCall?: { command: string; version: number; parameter?: unknown; callId: unknown } } | null)?.__tcfapiCall;
    if (!call) return;
    window.__tcfapi!(call.command, call.version, (returnValue, success) => {
      const reply = { __tcfapiReturn: { returnValue, success, callId: call.callId } };
      e.source?.postMessage(text ? JSON.stringify(reply) : reply, { targetOrigin: '*' });
    }, call.parameter);
  });
}
