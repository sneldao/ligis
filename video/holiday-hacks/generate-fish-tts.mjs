#!/usr/bin/env node
// Generate Fish Audio narration plus word-level timing without printing credentials.
// Usage:
//   node video/holiday-hacks/generate-fish-tts.mjs --text-file <txt> --out <audio.mp3> [--voice <reference_id>]

import fs from 'node:fs';
import path from 'node:path';

const ADRIAN = 'bf322df2096a46f18c579d0baa36f41d';

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

loadEnvFile(path.resolve('.env.d/fish-audio.env'));

const textFile = arg('text-file');
const out = arg('out');
if (!textFile || !out) {
  console.error('usage: generate-fish-tts.mjs --text-file <txt> --out <audio.mp3> [--voice <reference_id>]');
  process.exit(2);
}
const apiKey = process.env.FISH_AUDIO_API_KEY;
if (!apiKey) throw new Error('FISH_AUDIO_API_KEY is not set and .env.d/fish-audio.env was not found');

const text = fs.readFileSync(textFile, 'utf8').trim();
const voice = arg('voice', ADRIAN);
const model = arg('model', process.env.FISH_AUDIO_MODEL || 's3-pro-free');
const format = arg('format', 'mp3');

const response = await fetch('https://api.fish.audio/v1/tts/stream/with-timestamp', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    model,
  },
  body: JSON.stringify({
    text,
    reference_id: voice,
    format,
    latency: 'balanced',
  }),
});
if (!response.ok) throw new Error(`Fish TTS failed: ${response.status} ${await response.text()}`);

const audioChunks = [];
const alignmentByChunk = new Map();
const decoder = new TextDecoder();
let buffer = '';
for await (const chunk of response.body) {
  buffer += decoder.decode(chunk, { stream: true });
  const events = buffer.split('\n\n');
  buffer = events.pop() ?? '';
  for (const eventText of events) {
    const dataLine = eventText.split('\n').find((line) => line.startsWith('data: '));
    if (!dataLine) continue;
    const event = JSON.parse(dataLine.slice(6));
    if (event.audio_base64) audioChunks.push(Buffer.from(event.audio_base64, 'base64'));
    if (event.alignment) {
      alignmentByChunk.set(event.chunk_seq, {
        content: event.content,
        offset: event.chunk_audio_offset_sec,
        alignment: event.alignment,
      });
    }
  }
}
if (buffer.trim()) {
  const dataLine = buffer.split('\n').find((line) => line.startsWith('data: '));
  if (dataLine) {
    const event = JSON.parse(dataLine.slice(6));
    if (event.audio_base64) audioChunks.push(Buffer.from(event.audio_base64, 'base64'));
    if (event.alignment) {
      alignmentByChunk.set(event.chunk_seq, {
        content: event.content,
        offset: event.chunk_audio_offset_sec,
        alignment: event.alignment,
      });
    }
  }
}

const audio = Buffer.concat(audioChunks);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, audio);

const timeline = [];
for (const [chunkSeq, item] of [...alignmentByChunk.entries()].sort(([a], [b]) => a - b)) {
  for (const segment of item.alignment.segments) {
    timeline.push({
      text: segment.text,
      start: segment.start + item.offset,
      end: segment.end + item.offset,
      chunk_seq: chunkSeq,
    });
  }
}
const duration = Math.max(...[...alignmentByChunk.values()].map((item) => item.offset + (item.alignment.audio_duration ?? 0)), 0);
fs.writeFileSync(`${out}.timing.json`, JSON.stringify({
  voice,
  model,
  format,
  text,
  duration,
  segments: timeline,
}, null, 2));
console.log(JSON.stringify({ out, bytes: audio.length, duration, words: timeline.length }));
