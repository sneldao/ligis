#!/usr/bin/env node
// Deterministic renderer for the full evidence film. Stills mode is used for QC;
// video mode pipes browser-seeked frames directly into ffmpeg, so no frame cache is left behind.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const root = process.cwd();
const html = path.resolve('video/holiday-hacks/film/index.html');
const outDir = path.resolve('videos/holiday-hacks/film');
const stillDir = path.join(outDir, 'stills');
const defaultVideoOut = path.join(outDir, 'ligis-holiday-hacks-evidence-film.mp4');
const mixedAudio = path.join(outDir, 'film-mix.wav');
const chrome = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  .find((p) => fs.existsSync(p));
if (!chrome) throw new Error('system Chrome/Brave not found');
fs.mkdirSync(outDir, { recursive: true });

const args = process.argv.slice(2);
function argValue(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
}
const mode = args.includes('--video') ? 'video' : 'stills';
const fps = Number(argValue('--fps', 24));
const duration = Number(argValue('--duration', 147.55));
let startTime = Number(argValue('--start', 0));
let endTime = Number(argValue('--end', duration));
if (args.includes('--start-frame')) startTime = Number(argValue('--start-frame', 0)) / fps;
if (args.includes('--end-frame')) endTime = Number(argValue('--end-frame', Math.round(duration * fps))) / fps;
const videoOut = args.includes('--out') ? path.resolve(argValue('--out')) : defaultVideoOut;
const videoOnly = args.includes('--video-only');
const preset = argValue('--preset', 'medium');
const stillTimesArg = args.includes('--times') ? argValue('--times') : null;

const browser = await chromium.launch({
  headless: true,
  executablePath: chrome,
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--disable-dev-shm-usage', '--force-color-profile=srgb', '--allow-file-access-from-files'],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message));
page.on('console', (msg) => { if (msg.type() === 'error') console.error('CONSOLE ERROR:', msg.text()); });
await page.goto(pathToFileURL(html).href);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(250);

if (mode === 'stills') {
  fs.mkdirSync(stillDir, { recursive: true });
  const defaultTimes = [
    1.0, 4.6, 9.4, 13.4,
    15.4, 18.6, 22.8, 29.5,
    33.2, 37.3, 45.9, 52.8,
    55.0, 64.5, 71.2, 75.8,
    78.0, 84.0, 91.0, 94.5,
    96.0, 101.5, 108.8, 112.0,
    115.0, 119.5, 125.0, 128.0,
    132.5, 139.0, 146.8,
  ];
  const times = stillTimesArg ? stillTimesArg.split(',').map(Number) : defaultTimes;
  for (const t of times) {
    await page.evaluate((t) => window.seekFilm(t), t);
    await page.waitForTimeout(30);
    const file = path.join(stillDir, `t${t.toFixed(1).padStart(6, '0').replace('.', '-')}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
    console.log(file);
  }
  await browser.close();
  process.exit(0);
}

if (!videoOnly && !fs.existsSync(mixedAudio)) throw new Error(`missing mixed audio: ${mixedAudio}; run video/holiday-hacks/mix-film-audio.mjs first`);
const span = Math.max(0, endTime - startTime);
const ffmpegArgs = videoOnly ? [
  '-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', '-',
  '-map', '0:v',
  '-c:v', 'libx264', '-preset', preset, '-threads', '2', '-crf', '18', '-pix_fmt', 'yuv420p',
  videoOut,
] : [
  '-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', '-',
  '-i', mixedAudio,
  '-map', '0:v', '-map', '1:a',
  '-c:v', 'libx264', '-preset', preset, '-crf', '18', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k',
  '-movflags', '+faststart',
  videoOut,
];
const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
const ffmpegDone = new Promise((resolve, reject) => {
  ffmpeg.on('error', reject);
  ffmpeg.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)));
});
function writeFrame(buf) {
  return new Promise((resolve, reject) => {
    if (ffmpeg.stdin.write(buf)) {
      resolve();
      return;
    }
    function cleanup() {
      ffmpeg.stdin.off('drain', onDrain);
      ffmpeg.stdin.off('error', onError);
    }
    function onDrain() { cleanup(); resolve(); }
    function onError(err) { cleanup(); reject(err); }
    ffmpeg.stdin.once('drain', onDrain);
    ffmpeg.stdin.once('error', onError);
  });
}

const frames = Math.round(span * fps);
for (let i = 0; i < frames; i++) {
  const t = startTime + i / fps;
  await page.evaluate((t) => window.seekFilm(t), t);
  const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
  await writeFrame(buf);
  if (i % (fps * 5) === 0) console.log(`rendered frame ${i}/${frames}`);
}
ffmpeg.stdin.end();
await ffmpegDone;
await browser.close();
console.log(videoOut);
