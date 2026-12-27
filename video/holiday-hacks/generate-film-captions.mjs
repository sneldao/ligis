#!/usr/bin/env node
// Generates sentence-level YouTube captions from Fish word timestamps while
// preserving the punctuation and hyphenation of the written narration.
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('videos/holiday-hacks/film');
fs.mkdirSync(outDir, { recursive: true });
const scenes = [
  ['s01', 0.250],
  ['s02', 14.821],
  ['s03', 32.411],
  ['s04', 53.809],
  ['s05', 76.693],
  ['s06', 94.933],
  ['s07', 111.362],
  ['s08', 126.909],
];
function ts(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.round((sec - Math.floor(sec)) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}
const cues = [];
for (const [scene, offset] of scenes) {
  const text = fs.readFileSync(path.resolve('videos/holiday-hacks/audio/scenes', `${scene}.txt`), 'utf8').trim();
  const timing = JSON.parse(fs.readFileSync(path.resolve('videos/holiday-hacks/audio/scenes', `${scene}-adrian.mp3.timing.json`), 'utf8'));
  const fish = timing.segments;
  const rawTokens = text.split(/\s+/);
  const expandedEnds = [];
  let expandedCount = 0;
  for (const raw of rawTokens) {
    if (raw !== '—') expandedCount += raw.split('-').filter(Boolean).length;
    expandedEnds.push(expandedCount);
  }
  if (expandedCount !== fish.length) {
    throw new Error(`${scene}: expanded script has ${expandedCount} words, Fish returned ${fish.length}`);
  }

  let sentenceStart = 0;
  for (let i = 0; i < rawTokens.length; i++) {
    if (!/[.!?]$/.test(rawTokens[i])) continue;
    const startExpanded = sentenceStart === 0 ? 0 : expandedEnds[sentenceStart - 1];
    const endExpanded = expandedEnds[i];
    const startWord = fish[startExpanded];
    const endWord = fish[endExpanded - 1];
    const caption = rawTokens.slice(sentenceStart, i + 1).join(' ');
    cues.push({
      start: offset + startWord.start,
      end: offset + endWord.end + 0.12,
      text: caption,
    });
    sentenceStart = i + 1;
  }
  if (sentenceStart < rawTokens.length) {
    const startExpanded = sentenceStart === 0 ? 0 : expandedEnds[sentenceStart - 1];
    const endExpanded = expandedEnds[rawTokens.length - 1];
    cues.push({
      start: offset + fish[startExpanded].start,
      end: offset + fish[endExpanded - 1].end + 0.12,
      text: rawTokens.slice(sentenceStart).join(' '),
    });
  }
}
cues.sort((a, b) => a.start - b.start);
let vtt = 'WEBVTT\n\n';
cues.forEach((cue, i) => {
  const start = Math.max(cue.start, i ? cues[i - 1].end : 0);
  const end = Math.max(start + 0.5, cue.end);
  cue.end = end;
  vtt += `${i + 1}\n${ts(start)} --> ${ts(end)}\n${cue.text}\n\n`;
});
const out = path.join(outDir, 'ligis-holiday-hacks-evidence-film.vtt');
fs.writeFileSync(out, vtt);
console.log(out);
console.log(`${cues.length} cues`);
