#!/usr/bin/env node
// Deterministic renderer for the motion proof: seeks the HTML animation to exact
// timestamps and pipes JPEG frames directly into ffmpeg. No frame cache is left on disk.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const root = process.cwd();
const html = path.resolve('video/holiday-hacks/proof.html');
const audio = path.resolve('videos/holiday-hacks/audio/proof-adrian.mp3');
const outDir = path.resolve('videos/holiday-hacks/proof');
const stillDir = path.join(outDir, 'stills');
const videoOut = path.join(outDir, 'ligis-holiday-hacks-motion-proof.mp4');
const chrome = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser']
  .find((p) => fs.existsSync(p));
if (!chrome) throw new Error('system Chrome/Brave not found');
fs.mkdirSync(outDir, { recursive: true });

const mode = process.argv.includes('--video') ? 'video' : 'stills';
const fps = Number(process.argv[process.argv.indexOf('--fps') + 1] || 24);
const duration = Number(process.argv[process.argv.indexOf('--duration') + 1] || 24.1);

const browser = await chromium.launch({
  headless: true,
  executablePath: chrome,
  args: ['--hide-scrollbars', '--disable-dev-shm-usage', '--force-color-profile=srgb'],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(html).href);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(150);

if (mode === 'stills') {
  fs.mkdirSync(stillDir, { recursive: true });
  const times = [0.2, 1.8, 3.8, 6.2, 8.4, 11.5, 14.8, 16.2, 17.35, 19.6, 22.3, 23.8];
  for (const t of times) {
    await page.evaluate((t) => window.seekProof(t), t);
    const file = path.join(stillDir, `t${String(t).padStart(4, '0').replace('.', '-')}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
    console.log(file);
  }
  await browser.close();
  process.exit(0);
}

if (!fs.existsSync(audio)) throw new Error(`missing audio: ${audio}`);

const ffmpegArgs = [
  '-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', '-',
  '-i', audio,
  '-map', '0:v', '-map', '1:a',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '160k',
  '-af', 'loudnorm=I=-14:TP=-1:LRA=11,apad=pad_dur=1',
  '-t', String(duration),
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
    if (!ffmpeg.stdin.write(buf)) {
      ffmpeg.stdin.once('drain', resolve);
      ffmpeg.stdin.once('error', reject);
    } else resolve();
  });
}

const frames = Math.round(duration * fps);
for (let i = 0; i < frames; i++) {
  const t = i / fps;
  await page.evaluate((t) => window.seekProof(t), t);
  const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
  await writeFrame(buf);
  if (i % (fps * 2) === 0) console.log(`rendered frame ${i}/${frames}`);
}
ffmpeg.stdin.end();
await ffmpegDone;
await browser.close();
console.log(videoOut);
