export const C = {
  night: '#120d2b',
  night2: '#1e1747',
  night3: '#2b2262',
  panel: '#2a2160',
  panelHi: '#3b3088',
  ink: '#1b1433',
  mint: '#7CFFCB',
  mintDeep: '#2fbf8f',
  mintDark: '#1d7a5e',
  amber: '#FFB347',
  amberHi: '#FFD27A',
  text: '#F1EEFF',
  muted: '#A9A2D6',
  red: '#FF5D73',
  paper: '#F4EFE2',
  paperLine: '#d9d0ea',
  paperInk: '#2b2350',
} as const;

/**
 * `text`: the device's own font, for anything longer than a few words. `display`: the bundled cartoon font
 * (Fredoka Bold, src/core/gfx/display-font.ts), for titles, buttons and HUD captions.
 */
export type Face = 'text' | 'display';
export const DISPLAY_FAMILY = 'Night Shift Display';
const SYSTEM = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const STACKS: Readonly<Record<Face, string>> = { text: SYSTEM, display: `"${DISPLAY_FAMILY}", ${SYSTEM}` };

/** The smallest text a player has to read, in logical px: about 10 CSS px on a 375 px wide phone (REGRESSIONS C38). */
export const MIN_TEXT = 14;

const cache = new Map<string, string>();

/** Cached CSS font string. */
export function font(size: number, weight = 600, italic = false, face: Face = 'text'): string {
  const key = `${size}|${weight}|${italic ? 1 : 0}|${face}`;
  let f = cache.get(key);
  if (!f) {
    f = `${italic ? 'italic ' : ''}${weight} ${size}px ${STACKS[face]}`;
    cache.set(key, f);
  }
  return f;
}
