// The v0.2 release notes match the game (council round 4, Neon P5 and Opus O6): the title version line followed the
// release label in v0.1 too, so "shows the version again" was wrong; the Saves section must name the damaged-save
// notice and the confirmation-gated reset in the game's own words, and must not promise more than the loader does.
import { describe, expect, it } from 'vitest';
import enNotes from '../docs/RELEASE-NOTES-0.2.md?raw';
import frNotes from '../docs/RELEASE-NOTES-0.2.fr.md?raw';
import currentEn from '../docs/RELEASE-NOTES-0.3.md?raw';
import currentFr from '../docs/RELEASE-NOTES-0.3.fr.md?raw';
import { RELEASE_LABEL } from '../src/core/version';
import { en } from '../src/i18n/en';
import { fr } from '../src/i18n/fr';
import { FILM_IDS } from '../src/ui/films';

/** One section's text, whitespace (line wraps, no-break spaces) folded to single spaces. */
const section = (notes: string, title: string): string => {
  const at = notes.indexOf(`\n## ${title}\n`);
  if (at < 0) throw new Error(`no section ${title}`);
  const end = notes.indexOf('\n## ', at + 4);
  return fold(notes.slice(at, end < 0 ? undefined : end));
};
const fold = (s: string): string => s.replace(/\s+/g, ' ');
const bullets = (s: string): number => s.split(' - ').length - 1;

const NOTES = [
  { lang: 'en', current: currentEn, tips: 'Flying tips', notes: enNotes, saves: 'Saves', fixed: 'Fixed', reset: en.title.reset, films: 'Story films', dict: en },
  { lang: 'fr', current: currentFr, tips: 'Conseils de pilotage', notes: frNotes, saves: 'Sauvegardes', fixed: 'Corrections', reset: fr.title.reset, films: 'Films de la saison', dict: fr },
] as const;

const COUNT_WORDS: Readonly<Record<'en' | 'fr', readonly string[]>> = {
  en: ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'],
  fr: ['aucun', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'],
};

describe('the release notes match the game', () => {
  it.each(NOTES)('$lang: Saves names the damaged-save notice and the confirmed reset in the game\'s words', ({ notes, saves, reset }) => {
    const text = section(notes, saves);
    for (const line of [reset.damagedKept, reset.damagedLost, reset.button]) expect(text).toContain(fold(line));
    expect(text).toMatch(/confirm/i);
    // the loader keeps what it can read; it does not always find a whole good save (Opus O6)
    expect(text).not.toMatch(/finds the last good one|retrouve automatiquement la dernière/);
  });

  // council R9 (Opus P3): v0.1 opened every deep shift in any order; strict order makes the ones not delivered wait
  it.each(NOTES)('$lang: Saves says that shifts opened but not cleared now wait their turn', ({ lang, notes, saves }) => {
    const text = section(notes, saves);
    expect(text).toMatch(lang === 'en' ? /opened but not cleared now wait their turn; everything you cleared stays open/ : /ouverts mais pas encore réussis attendent maintenant leur tour ; tout ce que vous avez réussi reste ouvert/);
  });

  it.each(NOTES)('$lang: the version line says the title follows the release label', ({ notes, current, fixed, tips }) => {
    const historical = section(notes, fixed);
    expect(historical).toContain('**v0.2**');
    expect(historical).not.toMatch(/version again|de nouveau la version/);
    expect(historical).toMatch(/automatically|automatiquement/);
    expect(current).toContain(`# Night Shift v${RELEASE_LABEL}`);
    const text = section(current, tips);
    expect(text).toContain(`**v${RELEASE_LABEL}**`);
    expect(text).not.toMatch(/version again|de nouveau la version/);
    expect(text).toMatch(/automatically|automatiquement/);
  });

  it('EN and FR list the same number of flying tips and historical fixes', () => {
    expect(bullets(section(currentEn, 'Flying tips'))).toBeGreaterThan(0);
    expect(bullets(section(currentFr, 'Conseils de pilotage'))).toBe(bullets(section(currentEn, 'Flying tips')));
    expect(bullets(section(frNotes, 'Corrections'))).toBe(bullets(section(enNotes, 'Fixed')));
  });

  // v4 council R8 (Neon): the notes promised "the Bureau epilogue" after the outro film replaced it. They name the
  // films the game ships, by their in-game titles, and nothing the game no longer has.
  it.each(NOTES)('$lang: the films section names exactly the films the game ships', ({ lang, notes, films, dict }) => {
    const titles = FILM_IDS.map((id) => dict.films[id].title);
    const text = section(notes, films);
    const named = [...text.matchAll(/\*([^*]+)\*/g)].map((m) => m[1]!).filter((n) => !text.includes(`**${n}**`));
    expect(new Set(named)).toEqual(new Set(titles));
    expect(text).toContain(`**${dict.films.replay}**`);
    expect(fold(text).toLowerCase()).toContain(`${COUNT_WORDS[lang][titles.length]} `);
  });

  it.each(NOTES)('$lang: no epilogue or interlude the game does not ship', ({ notes, dict }) => {
    const shipped = FILM_IDS.map((id) => `${dict.films[id].title} ${dict.films[id].sub}`).join(' ');
    for (const word of [/[ée]pilogue/i, /interlude/i]) {
      if (word.test(shipped)) continue;
      expect(fold(notes)).not.toMatch(word);
    }
  });
});
