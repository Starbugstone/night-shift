// Where ads may run. Off everywhere: a build shows no ads, asks nothing and contacts nobody until a host is listed
// here. How to turn a host on, and what must be true first: docs/guides/ads.md.
import { isPreprodSite } from '../core/storage';

/** Hosts whose players may be offered ads. Production stays out until docs/guides/ads.md is complete. */
export const AD_HOSTS: readonly string[] = [];

/** Playgama's public client ID for this account: SDK configuration, not a credential. */
export const PLAYGAMA_CLID = 'p_ec3f24d8-b7b1-4f3d-940e-56b2b819d71d';

export const PLAYGAMA_SDK = `https://playgama.com/ads/v0.3.js?clid=${PLAYGAMA_CLID}`;

/** A stand-in for Playgama's SDK, served by the game itself: it draws a test card and contacts nobody. */
export const PREVIEW_SDK = 'site/preview-sdk.js';

/** `preview`: the whole flow with the test card. `live`: real Playgama requests. */
export type AdMode = 'off' | 'preview' | 'live';

/** `?ads=preview` works on preprod and in dev and e2e builds; production ignores it. */
export function adMode(
  at: Pick<Location, 'hostname' | 'pathname' | 'search'>,
  testBuild: boolean,
  hosts: readonly string[] = AD_HOSTS,
): AdMode {
  const asked = new URLSearchParams(at.search).get('ads') === 'preview';
  if (asked && (testBuild || isPreprodSite(at))) return 'preview';
  return hosts.includes(at.hostname) ? 'live' : 'off';
}
