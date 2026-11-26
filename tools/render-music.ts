/* Rend les musiques originales en MP3 (via ffmpeg) : npm run music [-- id] */
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { SONGS } from '../src/music/songs';
import { arrange } from '../src/music/arrange';
import { encodeWav, renderSong } from '../src/synth/mixer';

const only = process.argv.slice(2);
const outDir = join(process.cwd(), 'public', 'assets', 'audio');
mkdirSync(outDir, { recursive: true });
for (const def of SONGS) {
  if (only.length && !only.includes(def.id)) continue;
  const t0 = Date.now();
  const song = arrange(def);
  const buf = renderSong(song);
  const wav = join(tmpdir(), `${def.id}.wav`);
  writeFileSync(wav, encodeWav(buf));
  const mp3 = join(outDir, `${def.id}.mp3`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '160k', mp3]);
  console.info(`${def.id} : ${song.duration.toFixed(1)} s, ${song.events.length} notes, rendu en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
