// Where ads may run. Off everywhere: a build shows no ads, asks nothing and contacts nobody until a host is listed
// here. How to turn a host on, and what must be true first: docs/guides/ads.md.
import { isPreprodSite } from '../core/storage';

/** A game host whose players may be offered ads, and the host of its own that the ads run on. */
export interface AdHost {
  readonly host: string;
  /** The ad host's page. The consent platform, Playgama's SDK and the ad all run there, never in the game's page. */
  readonly frame: string;
}

/** Production stays out until docs/guides/ads.md is complete. */
export const AD_HOSTS: readonly AdHost[] = [];

/** `preview`: the whole flow with stand-ins that contact nobody. `live`: the ad host, with everything real. */
export type AdSetup = { readonly mode: 'off' | 'preview' } | { readonly mode: 'live'; readonly frame: string };
export type AdMode = AdSetup['mode'];

/** `?ads=preview` works on preprod and in dev and e2e builds; production ignores it. */
export function adSetup(
  at: Pick<Location, 'hostname' | 'pathname' | 'search'>,
  testBuild: boolean,
  hosts: readonly AdHost[] = AD_HOSTS,
): AdSetup {
  const asked = new URLSearchParams(at.search).get('ads') === 'preview';
  if (asked && (testBuild || isPreprodSite(at))) return { mode: 'preview' };
  const host = hosts.find((h) => h.host === at.hostname);
  return host ? { mode: 'live', frame: host.frame } : { mode: 'off' };
}
