#!/usr/bin/env node
// Builds the final narration + restrained sound-design mix for the evidence film.
// Generated WAV/MP3 artifacts stay under the gitignored videos/ tree.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const outDir = path.resolve('videos/holiday-hacks/film');
const mediaDir = path.resolve('videos/holiday-hacks/media');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(mediaDir, { recursive: true });

const jejakAssets = process.env.LIGIS_FILM_ASSET_DIR;
if (!jejakAssets) throw new Error('set LIGIS_FILM_ASSET_DIR to a local directory containing the film sound-design assets');
for (const name of ['music-bed-23.mp3', 'impact-bass-1.mp3', 'impact-bass-2.mp3', 'whoosh-short.mp3', 'click-soft.mp3', 'chime.mp3']) {
  const src = path.join(jejakAssets, name);
  const dst = path.join(mediaDir, name);
  if (fs.existsSync(src) && !fs.existsSync(dst)) fs.copyFileSync(src, dst);
}

const duration = 147.55;
const scenes = [
  ['s01-adrian.mp3', 0.250],
  ['s02-adrian.mp3', 14.821],
  ['s03-adrian.mp3', 32.411],
  ['s04-adrian.mp3', 53.809],
  ['s05-adrian.mp3', 76.693],
  ['s06-adrian.mp3', 94.933],
  ['s07-adrian.mp3', 111.362],
  ['s08-adrian.mp3', 126.909],
];
const inputs = [];
const parts = [];
const mixLabels = [];
function input(file) {
  inputs.push('-i', file);
  return inputs.length / 2 - 1;
}
function ms(seconds) {
  const v = Math.round(seconds * 1000);
  return `${v}|${v}`;
}
function addVoice(file, at, index) {
  const n = input(file);
  parts.push(`[${n}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${ms(at)}[v${index}]`);
  mixLabels.push(`[v${index}]`);
}
function addBed(file, gainDb) {
  const n = input(file);
  parts.push(`[${n}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${duration},volume=${gainDb}dB,afade=t=in:st=0:d=2.2,afade=t=out:st=${duration - 5}:d=5[bed]`);
  mixLabels.push('[bed]');
}
function addFx(file, at, gainDb, label) {
  const n = input(file);
  parts.push(`[${n}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${ms(at)},volume=${gainDb}dB[${label}]`);
  mixLabels.push(`[${label}]`);
}

scenes.forEach(([name, at], i) => addVoice(path.resolve('videos/holiday-hacks/audio/scenes', name), at, i));
addBed(path.join(mediaDir, 'music-bed-23.mp3'), -10);

// Transition whooshes are intentionally quiet; only a few structural handoffs get them.
[
  [14.57, -18], [32.16, -19], [53.56, -18], [76.44, -20], [94.68, -20], [111.11, -19], [126.66, -18],
].forEach(([at, gain], i) => addFx(path.join(mediaDir, 'whoosh-short.mp3'), at, gain, `w${i}`));

// Clean-invoice check ticks.
[35.66, 38.11, 40.96, 42.76, 44.11].forEach((at, i) => addFx(path.join(mediaDir, 'click-soft.mp3'), at, -10, `c${i}`));

// Decisive physical stamps / cap rejection.
addFx(path.join(mediaDir, 'impact-bass-2.mp3'), 45.99, -21, 'goimpact');
addFx(path.join(mediaDir, 'impact-bass-1.mp3'), 69.26, -19, 'stopimpact');
addFx(path.join(mediaDir, 'chime.mp3'), 92.94, -6, 'exactchime');
addFx(path.join(mediaDir, 'impact-bass-2.mp3'), 109.88, -22, 'paidimpact');
addFx(path.join(mediaDir, 'impact-bass-1.mp3'), 121.31, -21, 'capimpact');

const rawOut = path.join(outDir, 'film-mix-raw.wav');
const finalOut = path.join(outDir, 'film-mix.wav');
const filter = `${parts.join(';')};${mixLabels.join('')}amix=inputs=${mixLabels.length}:normalize=0,atrim=0:${duration},aresample=48000[mix]`;
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-filter_complex', filter, '-map', '[mix]', '-ar', '48000', '-ac', '2', rawOut], { stdio: 'inherit' });

const measure = execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-i', rawOut, '-af', 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json', '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
// ffmpeg writes the JSON to stderr; execFileSync only captures stdout, so measure with a shell-compatible secondary command when needed.
let jsonText = measure.trim();
if (!jsonText.includes('"input_i"')) {
  jsonText = execFileSync('bash', ['-lc', `ffmpeg -hide_banner -nostats -i ${JSON.stringify(rawOut)} -af loudnorm=I=-14:TP=-1:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p'`], { encoding: 'utf8' });
}
const measured = JSON.parse(jsonText.match(/\{[\s\S]*\}/)[0]);
const secondPass = [
  `loudnorm=I=-14:TP=-1:LRA=11`,
  `measured_I=${measured.input_i}`,
  `measured_TP=${measured.input_tp}`,
  `measured_LRA=${measured.input_lra}`,
  `measured_thresh=${measured.input_thresh}`,
  `offset=${measured.target_offset}`,
  'linear=true',
].join(':') + ',aresample=48000';
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', rawOut, '-af', secondPass, '-ar', '48000', '-ac', '2', finalOut], { stdio: 'inherit' });
console.log(finalOut);
console.log(`measured input: ${measured.input_i} LUFS, ${measured.input_tp} dBTP`);
