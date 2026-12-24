// Where ads may run. Off everywhere: a build shows no ads, asks nothing and contacts nobody until a host is listed
// here. How to turn a host on, and what must be true first: docs/guides/ads.md.
import { isPreprodSite } from '../core/storage';

/** All a host needs before it may offer ads. There is no way to list one without a consent platform. */
export interface AdHost {
  readonly host: string;
  /** Script of a consent platform registered with IAB Europe. It alone may state the player's consent. */
  readonly cmp: string;
  /** Exact names of the cookies and storage keys that the platform, the SDK and its partners leave on the host, as seen
   *  and noted in docs/guides/ads.md. A withdrawal removes these and touches nothing else. */
  readonly stored: readonly string[];
}

/** Hosts whose players may be offered ads. Production stays out until docs/guides/ads.md is complete. */
export const AD_HOSTS: readonly AdHost[] = [];

/** Playgama's public client ID for this account: SDK configuration, not a credential. */
export const PLAYGAMA_CLID = 'p_ec3f24d8-b7b1-4f3d-940e-56b2b819d71d';

export const PLAYGAMA_SDK = `https://playgama.com/ads/v0.3.js?clid=${PLAYGAMA_CLID}`;

/** `preview`: the whole flow with stand-ins. `live`: a real consent platform and real Playgama requests. */
export type AdMode = 'off' | 'preview' | 'live';

export interface AdSetup {
  readonly mode: AdMode;
  readonly cmp: string;
  readonly sdk: string;
  readonly stored: readonly string[];
}

const OFF: AdSetup = { mode: 'off', cmp: '', sdk: '', stored: [] };

/** Stand-ins served by the game itself: a test consent window and a test card. They contact nobody. */
export const PREVIEW: AdSetup = {
  mode: 'preview',
  cmp: `${import.meta.env.BASE_URL}site/preview-cmp.js`,
  sdk: `${import.meta.env.BASE_URL}site/preview-sdk.js`,
  stored: ['preview-cmp', 'preview-sdk'],
};

/** `?ads=preview` works on preprod and in dev and e2e builds; production ignores it. */
export function adSetup(
  at: Pick<Location, 'hostname' | 'pathname' | 'search'>,
  testBuild: boolean,
  hosts: readonly AdHost[] = AD_HOSTS,
): AdSetup {
  const asked = new URLSearchParams(at.search).get('ads') === 'preview';
  if (asked && (testBuild || isPreprodSite(at))) return PREVIEW;
  const host = hosts.find((h) => h.host === at.hostname);
  return host ? { mode: 'live', cmp: host.cmp, sdk: PLAYGAMA_SDK, stored: host.stored } : OFF;
}
