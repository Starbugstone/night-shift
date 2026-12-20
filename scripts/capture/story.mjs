// Run with verify.mjs PORT RUN_ID ./scripts/capture/story.mjs. Capture every caption and memo
// in both languages on the phone canvas. Sample the decoded source before camera movement.
import assert from 'node:assert/strict';

export default async function story(game) {
  const { page, step, observe, capture, expectScene, record } = game;
  const ids = await page.evaluate(async () => (await import('/src/ui/films.ts')).FILM_IDS);
  const levels = await observe(() => window.__nightShift.workOrders);
  for (const lang of ['en', 'fr']) {
    await game.goto('title');
    await page.evaluate(lang => window.__nightShift.active.shell.setLanguage(lang), lang);
    assert.equal(await observe(() => window.__nightShift.lang), lang);
    for (const id of ids) {
      await page.evaluate(async id => {
        const art = await import('/src/ui/film-art.ts');
        const { filmById } = await import('/src/ui/films.ts');
        art.preloadFilm(id);
        for (let i = 0; i < 600 && !art.filmReady(id); i++) await new Promise(resolve => setTimeout(resolve, 40));
        for (const shot of filmById(id).shots) {
          const image = art.filmFrame(id, shot.id);
          if (!image || image.naturalWidth !== art.FRAME_W || image.naturalHeight !== art.FRAME_H) {
            throw Error('Missing or missized frame ' + id + '/' + shot.id);
          }
          if (id !== 'opening' || shot.id !== 'arrives') continue;
          // C33. These two patches sit inside the whites, clear of the dark outlines.
          const ctx = new OffscreenCanvas(32, 30).getContext('2d', { willReadFrequently: true });
          for (const x of [430, 518]) {
            ctx.drawImage(image, x, 500, 32, 30, 0, 0, 32, 30);
            const pixels = ctx.getImageData(0, 0, 32, 30).data;
            let dark = 0;
            for (let i = 0; i < pixels.length; i += 4) {
              if (pixels[i] < 80 && pixels[i + 1] < 100 && pixels[i + 2] < 120) dark++;
            }
            if (dark < 160) throw Error('Zib has a blank eye in opening/arrives at x=' + x);
          }
        }
        const shell = window.__nightShift.active.shell;
        shell.playFilm(id, () => shell.toTitle(), true);
      }, id);
      await expectScene('film', 4);
      const shots = await observe(() => window.__nightShift.active.clock.shots);
      for (const [i, shot] of shots.entries()) {
        const when = shot.capInF === null ? (shot.start + shot.end) / 2 : shot.start + shot.capInF + 0.28 + shot.read / 2;
        const before = await observe(() => window.__nightShift.active.t);
        await step(Math.max(1, Math.round((when - before) * 60)));
        assert.equal(await observe(() => window.__nightShift.active.shotIndex), i);
        await capture(lang + '-' + id + '-' + (i + 1));
      }
      record('film', { lang, id, shots: shots.length });
      await game.goto('title');
    }
    for (const { num, id } of levels) {
      await game.goto('title');
      await game.goto('memo', num);
      await step(1200);
      await capture(lang + '-memo-' + id);
    }
  }
}
