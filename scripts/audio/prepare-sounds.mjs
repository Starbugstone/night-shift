// Rebuilds the recorded sound effects in public/sound/ from their CC0 sources (credits: public/sound/CREDITS.md).
// From the repository root: source ~/.local/share/claude-media-tools/env.sh; node scripts/audio/prepare-sounds.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';

const SOUNDS = [
  {
    // "Male Snore 1" by mattyharm, https://freesound.org/people/mattyharm/sounds/432997/ (CC0)
    file: 'snore.mp3',
    source: 'https://cdn.freesound.org/previews/432/432997_897016-hq.mp3',
    // the first breath: a snoring inhale (0.5–2.5 s) and its soft exhale (3.1–4.3 s)
    filters: 'atrim=0.45:4.5,asetpts=PTS-STARTPTS,highpass=f=70,lowpass=f=7000,loudnorm=I=-24:TP=-3:LRA=11,afade=t=in:d=0.04,afade=t=out:st=3.85:d=0.2',
  },
  {
    // "Cat trill 4" by MBPL, https://freesound.org/people/MBPL/sounds/668825/ (CC0)
    file: 'mrrp.mp3',
    source: 'https://cdn.freesound.org/previews/668/668825_14585550-hq.mp3',
    // the rolled trill (0.15–0.45 s) and its rising "?" tail (0.45–0.64 s). The steep high-pass at 420 Hz drops the purr
    // rumble under the trill (its voice starts at 650 Hz); the tail is lifted 9 dB so the question reads.
    filters: "pan=mono|c0=0.5*c0+0.5*c1,atrim=0.13:0.67,asetpts=PTS-STARTPTS,highpass=f=420,highpass=f=420,lowpass=f=9000," +
      "volume='1+1.8*clip((t-0.30)/0.05\\,0\\,1)':eval=frame,afade=t=in:d=0.02,afade=t=out:st=0.47:d=0.07",
    // loudnorm needs about 3 s of audio, so a clip this short is measured once and set to the target with a fixed gain
    lufs: -24,
  },
  // v0.3 real sounds (2026-11-28). The clips below are short, so each is set by its loudest 400 ms (EBU R128 momentary,
  // `momentary` in LUFS) and the in-game mix lives in SAMPLES gains (src/audio/sfx.ts). Low-passes keep them soft.
  {
    // "LBS_FX DOG Small Alert Bark001" by LittleBigSounds, https://freesound.org/people/LittleBigSounds/sounds/163459/ (CC0)
    file: 'bark.mp3',
    source: 'https://cdn.freesound.org/previews/163/163459_2965892-hq.mp3',
    // a small dog's double "ruff-ruff" (0.28–1.04 s) with 0.1 s of the quiet gap between the two barks taken out
    filters: "aformat=channel_layouts=mono,atrim=0.28:1.04,asetpts=PTS-STARTPTS,aselect='not(between(t\\,0.34\\,0.44))'," +
      'asetpts=N/SR/TB,highpass=f=240,lowpass=f=6000,afade=t=in:d=0.01,afade=t=out:st=0.56:d=0.1',
    momentary: -20,
  },
  {
    // "Cow moos" by Joseph Sardin, https://freesound.org/people/JosephSardin/sounds/177253/ (CC0)
    file: 'moo.mp3',
    source: 'https://cdn.freesound.org/previews/177/177253_276010-hq.mp3',
    // the fourth moo (9.9–11.4 s): a clear, round "mooo" at 270 Hz
    filters: 'aformat=channel_layouts=mono,atrim=9.9:11.4,asetpts=PTS-STARTPTS,highpass=f=90,lowpass=f=4500,' +
      'afade=t=in:d=0.08,afade=t=out:st=1.36:d=0.12',
    momentary: -20,
  },
  {
    // "Cat meow 4" by MBPL, https://freesound.org/people/MBPL/sounds/668814/ (CC0), the same cat as mrrp.mp3
    file: 'yowl.mp3',
    source: 'https://cdn.freesound.org/previews/668/668814_14585550-hq.mp3',
    // one indignant "mrraow" (0.05–0.66 s)
    filters: 'aformat=channel_layouts=mono,atrim=0.05:0.66,asetpts=PTS-STARTPTS,highpass=f=300,lowpass=f=6500,' +
      'afade=t=in:d=0.015,afade=t=out:st=0.5:d=0.11',
    momentary: -20,
  },
  {
    // "Rooster Crow 1" by BenjaminNelan, https://freesound.org/people/BenjaminNelan/sounds/435508/ (CC0)
    file: 'sunrise.mp3',
    source: 'https://cdn.freesound.org/previews/435/435508_1196020-hq.mp3',
    // the whole cock-a-doodle-doo (0.15–1.76 s), softened above 5 kHz
    filters: 'aformat=channel_layouts=mono,atrim=0.15:1.76,asetpts=PTS-STARTPTS,highpass=f=200,lowpass=f=5000,' +
      'afade=t=in:d=0.03,afade=t=out:st=1.45:d=0.16',
    momentary: -20,
  },
  {
    // "Door - Creak.wav" by JarredGibb, https://freesound.org/people/JarredGibb/sounds/219499/ (CC0)
    file: 'creak.mp3',
    source: 'https://cdn.freesound.org/previews/219/219499_4056007-hq.mp3',
    // the slow hinge creak (0.22–0.82 s); the steep low-pass takes the squeal's edge off
    filters: 'aformat=channel_layouts=mono,atrim=0.22:0.82,asetpts=PTS-STARTPTS,highpass=f=250,lowpass=f=3400,lowpass=f=3400,' +
      'afade=t=in:d=0.04,afade=t=out:st=0.48:d=0.12',
    momentary: -20,
  },
  {
    // "Crash (Pots and Pans).wav" by Henrythetrain, https://freesound.org/people/Henrythetrain/sounds/135830/ (CC0)
    file: 'crash.mp3',
    source: 'https://cdn.freesound.org/previews/135/135830_2332249-hq.mp3',
    // the clatter and its ringing settle (0.44–1.8 s)
    filters: 'aformat=channel_layouts=mono,atrim=0.44:1.8,asetpts=PTS-STARTPTS,highpass=f=120,lowpass=f=6000,' +
      'afade=t=in:d=0.005,afade=t=out:st=1.1:d=0.26',
    momentary: -20,
  },
  {
    // "Coconut Horse Walking Sound Effects (Slow Gallop, Faster Gallop)" by BorzSounds,
    // https://freesound.org/people/BorzSounds/sounds/843303/ (CC0): the L10 squire's coconut cavalry, the real thing
    file: 'clop.mp3',
    source: 'https://cdn.freesound.org/previews/843/843303_16979474-hq.mp3',
    // one "clip-clop" pair of the slow walk (hits at 2.48 and 2.66 s); the low-pass rounds the shells' crack
    filters: 'aformat=channel_layouts=mono,atrim=2.47:2.92,asetpts=PTS-STARTPTS,highpass=f=150,lowpass=f=4500,' +
      'afade=t=in:d=0.004,afade=t=out:st=0.33:d=0.12',
    // the hits are sharp, so this one sits lower in the file to keep its peaks under -3 dBFS
    momentary: -27,
  },
  {
    // "Ambulance Siren" by LanDub, https://freesound.org/people/LanDub/sounds/184623/ (CC0)
    file: 'siren.mp3',
    source: 'https://cdn.freesound.org/previews/184/184623_3296721-hq.mp3',
    // two yelps of the steady part (3.01–3.65 s), band-passed so it sounds a street away rather than in your ear
    filters: 'aformat=channel_layouts=mono,atrim=3.01:3.65,asetpts=PTS-STARTPTS,highpass=f=450,lowpass=f=3200,' +
      'afade=t=in:d=0.04,afade=t=out:st=0.52:d=0.12',
    momentary: -20,
  },
  {
    // "Gasp." by bacruz666, https://freesound.org/people/bacruz666/sounds/341908/ (CC0)
    file: 'wake.mp3',
    source: 'https://cdn.freesound.org/previews/341/341908_5395569-hq.mp3',
    // one startled intake of breath (0.31–0.68 s)
    filters: 'aformat=channel_layouts=mono,atrim=0.31:0.68,asetpts=PTS-STARTPTS,highpass=f=200,lowpass=f=6500,' +
      'afade=t=in:d=0.01,afade=t=out:st=0.27:d=0.1',
    momentary: -20,
  },
  {
    // "Woman Screaming" by DanJFilms, https://freesound.org/people/DanJFilms/sounds/845164/ (CC0)
    file: 'scream.mp3',
    source: 'https://cdn.freesound.org/previews/845/845164_11030713-hq.mp3',
    // the first 0.6 s of the scream, played 1.25× faster and higher so it is a cartoon "eek!", not a horror scream
    filters: 'aformat=channel_layouts=mono,atrim=0.36:0.96,asetpts=PTS-STARTPTS,asetrate=55125,aresample=44100,' +
      'highpass=f=300,lowpass=f=4500,lowpass=f=4500,afade=t=in:d=0.02,afade=t=out:st=0.36:d=0.12',
    momentary: -20,
  },
];

const tmp = mkdtempSync(join(tmpdir(), 'night-shift-sounds-'));
try {
  mkdirSync(join(root, 'public/sound'), { recursive: true });
  // `node scripts/audio/prepare-sounds.mjs bark.mp3 moo.mp3` rebuilds only the files named
  const only = process.argv.slice(2);
  for (const { file, source, filters, lufs, momentary } of SOUNDS) {
    if (only.length && !only.includes(file)) continue;
    const res = await fetch(source, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`${source}: HTTP ${res.status}`);
    const raw = join(tmp, 'source.mp3');
    writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
    let chain = filters;
    if (lufs !== undefined) {
      const cleaned = join(tmp, 'cleaned.wav');
      execFileSync(ffmpeg, ['-loglevel', 'error', '-y', '-i', raw, '-af', filters, '-ac', '1', '-ar', '44100', cleaned]);
      // ebur128 prints its summary on stderr
      const measured = spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-i', cleaned, '-af', 'ebur128', '-f', 'null', '-'],
        { encoding: 'utf8' }).stderr;
      const integrated = Number(/I:\s+(-?[\d.]+) LUFS\s*\n\s*Threshold/.exec(measured)?.[1]);
      if (!Number.isFinite(integrated)) throw new Error(`${file}: no loudness measurement`);
      chain = `${filters},volume=${(lufs - integrated).toFixed(2)}dB`;
    }
    if (momentary !== undefined) {
      const cleaned = join(tmp, 'cleaned.wav');
      execFileSync(ffmpeg, ['-loglevel', 'error', '-y', '-i', raw, '-af', filters, '-ac', '1', '-ar', '44100', cleaned]);
      // the loudest 400 ms block; the padding lets the window sit fully on a clip shorter than 400 ms
      const measured = spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-i', cleaned, '-af',
        'apad=pad_dur=1,ebur128=metadata=1,ametadata=print:key=lavfi.r128.M', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
      const loudest = Math.max(...[...measured.matchAll(/r128\.M=(-?[\d.]+)/g)].map(m => Number(m[1])));
      if (!Number.isFinite(loudest)) throw new Error(`${file}: no loudness measurement`);
      chain = `${filters},volume=${(momentary - loudest).toFixed(2)}dB`;
    }
    execFileSync(ffmpeg, ['-loglevel', 'error', '-y', '-i', raw, '-af', chain, '-ac', '1', '-ar', '44100',
      '-codec:a', 'libmp3lame', '-b:a', '96k', join(root, 'public/sound', file)]);
    console.log('wrote public/sound/' + file);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
