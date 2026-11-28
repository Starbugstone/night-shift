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
];

const tmp = mkdtempSync(join(tmpdir(), 'night-shift-sounds-'));
try {
  mkdirSync(join(root, 'public/sound'), { recursive: true });
  for (const { file, source, filters, lufs } of SOUNDS) {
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
    execFileSync(ffmpeg, ['-loglevel', 'error', '-y', '-i', raw, '-af', chain, '-ac', '1', '-ar', '44100',
      '-codec:a', 'libmp3lame', '-b:a', '96k', join(root, 'public/sound', file)]);
    console.log('wrote public/sound/' + file);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
