// Engine-merge parity (docs/ENGINE-MERGE.md F1): the new hazard data (`turnRate`, `noseLen`, the `driver` role, the
// neon `flicker`) must leave every existing map's hazards exactly as they were. The fixture holds, for each map the
// deep engine already flew, a hash of its hazard definitions and a hash of everything `HazardField.sample` writes,
// every frame for 60 s, taken at preprod 4dd9bcc (before F1).
//
// A level whose hazards were retuned since no longer matches its recorded definitions: the failure prints its new
// entry; paste it into tests/fixtures/hazard-field-frames.json and say so in your report. F7 deletes this file and
// its fixture with the other engine-merge oracles.
import { describe, expect, it } from 'vitest';
import recorded from './fixtures/hazard-field-frames.json';
import { HazardField } from '../src/flight/hazards';
import { FIELD_CHECK } from '../src/levels/field-check';
import { LEVELS } from '../src/levels/levels';
import type { DeepLevelDef } from '../src/levels/types';
import { levelRuns } from './every-level';

const SECONDS = 60;

interface Entry { defs: string; frames: string }

/**
 * Every map in `LEVELS` and the Field Check. The deep levels' entries were taken before the merge; L1 and L2 fly the one
 * engine since the merge (788c379) and their entries were added at 3ca47fd (their pre-merge oracle is the tutorial
 * golden in tests/flight-tutorial-parity.test.ts).
 */
function maps(): { id: string; level: DeepLevelDef }[] {
  return [...LEVELS.map(level => ({ id: level.id, level })), { id: 'field_check', level: FIELD_CHECK }];
}

/** Two 32-bit running hashes over 32-bit words: 64 bits, as 16 hex digits. */
class Hash {
  private a = 0x811c9dc5;
  private b = 0x9e3779b9;

  word(w: number): void {
    this.a = Math.imul(this.a ^ w, 0x01000193);
    this.b = Math.imul(this.b ^ (w + 0x7f4a7c15), 0x85ebca6b);
    this.b ^= this.b >>> 13;
  }

  floats(values: Float64Array): void {
    const words = new Uint32Array(values.buffer, values.byteOffset, values.length * 2);
    for (let i = 0; i < words.length; i++) this.word(words[i]!);
  }

  flags(values: Uint8Array): void {
    for (let i = 0; i < values.length; i++) this.word(values[i]!);
  }

  text(s: string): void {
    for (let i = 0; i < s.length; i++) this.word(s.charCodeAt(i));
  }

  hex(): string {
    return (this.a >>> 0).toString(16).padStart(8, '0') + (this.b >>> 0).toString(16).padStart(8, '0');
  }
}

function entryOf(level: DeepLevelDef): Entry {
  const field = new HazardField(level.map.hazards);
  const frames = new Hash();
  const car = new Float64Array(7);
  for (let f = 0; f <= SECONDS * 60; f++) {
    field.sample(f / 60);
    for (const a of [field.x, field.y, field.a, field.x2, field.y2, field.b]) frames.floats(a);
    frames.flags(field.on);
    frames.flags(field.tell);
    for (const cars of field.cars) for (const c of cars) {
      car[0] = c.x; car[1] = c.y; car[2] = c.heading; car[3] = c.ox; car[4] = c.oy; car[5] = c.cone; car[6] = Number(c.live);
      frames.floats(car);
    }
  }
  const defs = new Hash();
  defs.text(JSON.stringify(level.map.hazards));
  return { defs: defs.hex(), frames: frames.hex() };
}

describe('hazard fields of the maps the deep engine already flew', () => {
  const before = recorded as Record<string, Entry>;

  /** The cases below count the maps their test bodies sampled; an afterAll checks LEVELS and the Field Check (R9, R10 Sol P2). */
  const runs = levelRuns({ fields: [...LEVELS, { id: 'field_check' }] });

  it('covers every level in LEVELS and the Field Check', () => {
    expect(Object.keys(before).sort()).toEqual(maps().map(m => m.id).sort());
  });

  for (const { id, level } of maps()) {
  it(`${id} samples the same frames as before the merge`, () => runs.check('fields', id, (done) => {
    const now = entryOf(level);
    const retuned = `${id}: its hazard definitions changed since the fixture was taken. If that was on purpose, its new entry is ${JSON.stringify(now)}`;
    expect(now.defs, retuned).toBe(before[id]!.defs);
    expect(now.frames, `${id}: the same hazard definitions now sample differently`).toBe(before[id]!.frames);
    done();
  }));
  }
});
