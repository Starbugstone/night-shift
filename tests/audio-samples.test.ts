import { afterEach, describe, expect, it, vi } from 'vitest';
import credits from '../public/sound/CREDITS.md?raw';
import prepare from '../scripts/audio/prepare-sounds.mjs?raw';
import { SAMPLES, SynthAudio } from '../src/audio/sfx';
import type { SfxName } from '../src/contracts';

/** Every recorded cue ships small, credited with an open licence, and rebuilt by the prepare script. */
const FILES = import.meta.glob<string>('../public/sound/*.mp3', { query: '?inline', import: 'default', eager: true });
/** Bytes of a shipped sound file, from its base64 data URL; undefined when the file is missing. */
function bytesOf(file: string): number | undefined {
  const url = FILES[`../public/sound/${file}`];
  if (url === undefined) return undefined;
  const data = url.slice(url.indexOf(',') + 1);
  return data.length * 3 / 4 - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);
}
const SIZE_BUDGET = 64 * 1024;
/** A short chirp heard at most once every 6 s; a bigger file means an untrimmed or high-bitrate export. */
const MRRP_BUDGET = 12 * 1024;
/** Every recorded cue but the snore (a whole breath) lasts under 2 s at 96 kbps; all of them load at the first tap. */
const CUE_BUDGET = 24 * 1024;
const TOTAL_BUDGET = 256 * 1024;
/** The cues that sound better as real recordings (v0.3 real sounds, 2026-11-28). */
const RECORDED: SfxName[] = ['bark', 'clop', 'crash', 'creak', 'moo', 'mrrp', 'scream', 'siren', 'snore', 'sunrise', 'wake', 'yowl'];
/** The musical and UI cues stay synthesized: they are tuned tells and jingles, not things in the world. */
const SYNTHESIZED: SfxName[] = ['success', 'fail', 'lock_on', 'lock_progress', 'checkpoint', 'pickup', 'alert', 'spotted',
  'beam_on', 'beam_off', 'laser', 'monolith_hum', 'lullaby', 'clock_tick', 'stamp', 'camera_focus', 'alarm', 'bonk', 'mumble',
  'porch_light', 'clapper'];

describe('recorded sound files', () => {
  const entries = Object.entries(SAMPLES);

  it('ships the town cat as a real recording', () => {
    expect(SAMPLES.mrrp?.file).toBe('mrrp.mp3');
    expect(bytesOf('mrrp.mp3')).toBeLessThan(MRRP_BUDGET);
  });

  it('records the animals, people and household noises, and keeps the musical and UI cues synthesized', () => {
    expect(Object.keys(SAMPLES).sort()).toEqual(expect.arrayContaining(RECORDED));
    for (const name of SYNTHESIZED) expect(SAMPLES[name], `${name} stays a synth cue`).toBeUndefined();
  });

  it('gives every recording a short cue-sized file', () => {
    const total = entries.reduce((sum, [, sample]) => sum + (bytesOf(sample.file) ?? 0), 0);
    for (const [name, sample] of entries) {
      if (name !== 'snore') expect(bytesOf(sample.file), `${sample.file} is longer than a cue`).toBeLessThan(CUE_BUDGET);
    }
    expect(total).toBeLessThan(TOTAL_BUDGET);
  });

  it.each(entries)('%s: the file exists, fits the size budget, is credited and reproducible', (_name, sample) => {
    const size = bytesOf(sample.file);
    expect(size, `public/sound/${sample.file} is missing`).toBeGreaterThan(1024);
    expect(size).toBeLessThan(SIZE_BUDGET);
    const row = credits.split('\n').find((line: string) => line.startsWith(`| \`${sample.file}\` |`));
    expect(row, `${sample.file} needs a row in public/sound/CREDITS.md`).toBeDefined();
    expect(row).toMatch(/<https:\/\/[^>]+>/);
    expect(row).toMatch(/\| (CC0 1\.0|CC BY [\d.]+) \|/);
    expect(prepare).toContain(`file: '${sample.file}'`);
  });
});

class Param {
  value = 1;
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
  setTargetAtTime() {}
  cancelScheduledValues() {}
}

class Node {
  gain = new Param();
  frequency = new Param();
  offset = new Param();
  Q = new Param();
  threshold = new Param();
  ratio = new Param();
  buffer: unknown = null;
  onended: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  disconnect = vi.fn();
  connect<T>(destination: T): T { return destination; }
}

class Context {
  currentTime = 0;
  sampleRate = 8000;
  destination = new Node();
  state: 'suspended' | 'running' = 'suspended';
  gains: Node[] = [];
  oscillators: Node[] = [];
  sources: Node[] = [];
  resume = vi.fn(async () => { this.state = 'running'; });
  suspend = vi.fn(async () => { this.state = 'suspended'; });
  createDynamicsCompressor() { return new Node(); }
  createBiquadFilter() { return new Node(); }
  createConstantSource() { return new Node(); }
  createGain() { const n = new Node(); this.gains.push(n); return n; }
  createOscillator() { const n = new Node(); this.oscillators.push(n); return n; }
  createBufferSource() { const n = new Node(); this.sources.push(n); return n; }
  createBuffer(_channels: number, length: number, rate: number) {
    const samples = new Float32Array(length);
    return { getChannelData: () => samples, duration: length / rate };
  }
  decodeAudioData = vi.fn(async (bytes: ArrayBuffer) => ({ decodedFrom: bytes }));
}

afterEach(() => vi.unstubAllGlobals());

async function unlocked(fetchOk: boolean) {
  const ac = new Context();
  vi.stubGlobal('window', { AudioContext: vi.fn(function () { return ac; }) });
  vi.stubGlobal('fetch', vi.fn(async () => (fetchOk
    ? { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }
    : { ok: false, status: 404 })));
  const audio = new SynthAudio();
  audio.unlock();
  await ac.resume();
  for (let i = 0; i < 5; i++) await Promise.resolve();
  await new Promise(resolve => setTimeout(resolve, 0));
  return { ac, audio };
}

describe('recorded cue playback', () => {
  it('plays the cat recording at the volume asked for, through the master gain', async () => {
    const { ac, audio } = await unlocked(true);
    const oscillators = ac.oscillators.length;
    audio.sfx('mrrp', 0.5);
    expect(ac.sources).toHaveLength(1);
    expect(ac.sources[0]!.buffer).toMatchObject({ decodedFrom: expect.any(ArrayBuffer) });
    expect(ac.gains.at(-1)!.gain.value).toBeCloseTo(0.5 * SAMPLES.mrrp!.gain);
    expect(ac.oscillators.length).toBe(oscillators);
  });

  it('stays silent when muted and drops a same-frame repeat', async () => {
    const { ac, audio } = await unlocked(true);
    audio.sfx('mrrp', 0.5);
    audio.sfx('mrrp', 0.5);
    expect(ac.sources).toHaveLength(1);
    audio.setMuted(true);
    ac.currentTime = 7;
    audio.sfx('mrrp', 0.5);
    expect(ac.sources).toHaveLength(1);
  });

  it('falls back to the synth chirp when the file fails to load', async () => {
    const { ac, audio } = await unlocked(false);
    audio.sfx('mrrp', 0.5);
    expect(ac.sources).toHaveLength(0);
    expect(ac.oscillators.length).toBeGreaterThan(0);
  });

  const names = Object.keys(SAMPLES) as SfxName[];
  it.each(names)('%s: plays its recording through the master gain at the volume asked for', async (name) => {
    const { ac, audio } = await unlocked(true);
    const oscillators = ac.oscillators.length;
    audio.sfx(name, 0.6);
    expect(ac.sources).toHaveLength(1);
    expect(ac.sources[0]!.buffer).toMatchObject({ decodedFrom: expect.any(ArrayBuffer) });
    expect(ac.gains.at(-1)!.gain.value).toBeCloseTo(0.6 * SAMPLES[name]!.gain);
    expect(ac.oscillators.length).toBe(oscillators);
  });

  it.each(names)('%s: plays its synth version when the file fails to load', async (name) => {
    const { ac, audio } = await unlocked(false);
    const before = ac.oscillators.length + ac.sources.length;
    audio.sfx(name, 0.6);
    expect(ac.oscillators.length + ac.sources.length).toBeGreaterThan(before);
    expect(ac.sources.some(s => (s.buffer as { decodedFrom?: unknown } | null)?.decodedFrom)).toBe(false);
  });
});
