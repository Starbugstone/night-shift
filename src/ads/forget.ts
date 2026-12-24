// A refusal also removes what the consent platform and the ad SDK left on this site: the names listed for the host
// (`AdHost.stored`) and nothing else, so a key nobody has identified is left alone rather than guessed at.

/** Every key the game writes starts with this. Even a wrong entry in the list can't remove a save. */
export const GAME_PREFIX = 'night-shift-';

export function forgetTrackers(page: Pick<Window, 'localStorage' | 'sessionStorage' | 'document'>, names: readonly string[]): void {
  for (const name of names) {
    if (name.startsWith(GAME_PREFIX)) continue;
    for (const remove of [
      () => page.localStorage.removeItem(name),
      () => page.sessionStorage.removeItem(name),
      // without a Domain attribute this reaches only this host's own cookies, never those of starbugstone.com
      () => void (page.document.cookie = `${name}=; Max-Age=0; Path=/`),
    ]) {
      try {
        remove();
      } catch {
        /* blocked storage holds nothing */
      }
    }
  }
}
