// A withdrawal also removes what the ad SDK stored on this site. A listed ad host serves only this game
// (docs/guides/ads.md), so every key outside the game's own prefix came from the SDK or its partners.

/** Every key the game writes starts with this: the save, preprod's save and the ad choice. */
export const GAME_PREFIX = 'night-shift-';

export function forgetTrackers(page: Pick<Window, 'localStorage' | 'sessionStorage' | 'document'>): void {
  for (const area of ['localStorage', 'sessionStorage'] as const) {
    try {
      const store = page[area];
      const keys = Array.from({ length: store.length }, (_, i) => store.key(i));
      for (const key of keys) if (key !== null && !key.startsWith(GAME_PREFIX)) store.removeItem(key);
    } catch {
      /* blocked storage holds nothing */
    }
  }
  // without a Domain attribute this reaches only this host's own cookies, never those of starbugstone.com
  try {
    for (const pair of page.document.cookie.split(';')) {
      const name = pair.split('=')[0]!.trim();
      if (name) page.document.cookie = `${name}=; Max-Age=0; Path=/`;
    }
  } catch {
    /* blocked cookies */
  }
}
