import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWordTimings,
  parseLrc,
  parseLrclibLyricsFile,
  getActiveLyricIndex,
  getWordProgress,
  findLyricSnippet,
  exportToLrc,
} from './lyrics';

test('buildWordTimings spans exact start to end time proportionally', () => {
  const words = buildWordTimings('I fade into midnight', 10, 14);
  assert.equal(words.length, 4);
  assert.equal(words[0].start, 10);
  assert.equal(words[3].end, 14);
  assert.ok(words[3].end - words[3].start > words[0].end - words[0].start);
});

test('parseLrc parses standard, multi-timestamp, and offset lines', () => {
  const sample = `[ti:Test Song]
[ar:Bitely]
[offset:500]
[00:01.00]First line here
[00:04.50][00:12.00]Chorus line
[00:08.00]Verse two`;
  const lines = parseLrc(sample, 30);
  assert.equal(lines.length, 4);
  assert.equal(lines[0].time, 1.5);
  assert.equal(lines[0].text, 'First line here');
  assert.equal(lines[1].text, 'Chorus line');
  assert.equal(lines[3].time, 12.5);
  assert.ok(lines[0].words.length === 3);
});

test('parseLrc parses enhanced inline word timestamps', () => {
  const sample = '[00:02.00]<00:02.00>Soft <00:02.60>lights <00:03.20>glow';
  const lines = parseLrc(sample, 20);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].text, 'Soft lights glow');
  assert.equal(lines[0].words[0].start, 2);
  assert.equal(lines[0].words[1].start, 2.6);
  assert.equal(lines[0].words[2].start, 3.2);
});

test('parseLrclibLyricsFile extracts exact per-word millisecond timings', () => {
  const yaml = `version: "1.0"
lines:
- text: "I been tryna call "
  start_ms: 27395
  end_ms: 28960
  words:
  - text: "I "
    start_ms: 27395
    end_ms: 27549
  - text: "been "
    start_ms: 27549
    end_ms: 27890
  - text: "tryna "
    start_ms: 27890
    end_ms: 28400
  - text: "call "
    start_ms: 28400
    end_ms: 28960`;
  const lines = parseLrclibLyricsFile(yaml);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].time, 27.395);
  assert.equal(lines[0].endTime, 28.96);
  assert.equal(lines[0].words.length, 4);
  assert.equal(lines[0].words[0].text, 'I');
  assert.equal(lines[0].words[3].start, 28.4);
});

test('getActiveLyricIndex handles before start, middle, and past end', () => {
  const lines = parseLrc('[00:05.00]Line A\n[00:10.00]Line B\n[00:15.00]Line C', 30);
  assert.equal(getActiveLyricIndex(lines, 1.0), -1);
  assert.equal(getActiveLyricIndex(lines, 5.0), 0);
  assert.equal(getActiveLyricIndex(lines, 12.2), 1);
  assert.equal(getActiveLyricIndex(lines, 25.0), 2);
});

test('getWordProgress clamps cleanly between 0 and 1', () => {
  const word = { text: 'echo', start: 4, end: 6 };
  assert.equal(getWordProgress(word, 2), 0);
  assert.equal(getWordProgress(word, 5), 0.5);
  assert.equal(getWordProgress(word, 8), 1);
});

test('findLyricSnippet matches case-insensitively and exportToLrc round-trips', () => {
  const lines = parseLrc('[00:03.25]Walking past the neon glass\n[00:07.00]Quiet static in the rain', 20);
  const hit = findLyricSnippet(lines, 'NEON');
  assert.ok(hit);
  assert.equal(hit.index, 0);
  const lrc = exportToLrc(lines, 'Glass', 'Bitely');
  assert.ok(lrc.includes('[ti:Glass]'));
  assert.ok(lrc.includes('[00:03.25]Walking past the neon glass'));
});
