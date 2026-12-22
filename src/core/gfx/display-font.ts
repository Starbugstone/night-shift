// The bundled cartoon font for titles, buttons and HUD captions: Fredoka Bold, Latin subset (SIL Open Font
// License, src/assets/font/OFL.txt). Vite gives the file a content hash, so the browser keeps it for good.
import url from '../../assets/font/fredoka-bold.woff2?url';
import { DISPLAY_FAMILY } from '../../ui/theme';

/** How long the first screen waits for the font. Past this the whole visit keeps the system font. */
const PATIENCE_MS = 2500;

/**
 * Load the font before any text is measured or painted: widths are cached and textures are painted once, so a font
 * that swapped in later would leave labels squeezed for the wrong letters. Never rejects.
 */
export async function loadDisplayFont(): Promise<boolean> {
  if (typeof FontFace !== 'function') return false;
  try {
    const face = new FontFace(DISPLAY_FAMILY, `url(${url})`, { weight: '100 900' });
    const ready = await Promise.race([
      face.load().then(() => true),
      new Promise<false>((done) => setTimeout(done, PATIENCE_MS, false)),
    ]);
    if (ready) document.fonts.add(face);
    return ready;
  } catch {
    return false;
  }
}
