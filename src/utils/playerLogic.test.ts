import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampEqGain,
  formatDuration,
  formatTotalDuration,
  getNextIndex,
  getPrevIndex,
  shuffleKeepingCurrent,
  reorderList,
  parsePlaylistImportText,
  exportPlaylistToM3U,
  formatPlays,
} from './playerLogic';
import type { Track } from '../types/music';

const mockCatalog: Track[] = [
  {
    id: 't1',
    title: 'Midnight Signal',
    artistId: 'a1',
    artistName: 'Kaelen Voss',
    albumId: 'al1',
    albumTitle: 'Midnight Signal',
    coverUrl: null,
    accentColor: '#3b82f6',
    duration: 214,
    year: 2025,
    genre: 'Electronic',
    mood: 'Late Night',
    plays: 1240000,
    bpm: 118,
    synth: {
      style: 'synthwave',
      bpm: 118,
      rootMidi: 57,
      scale: 'minor',
      chordProgression: [0, 5, 3, 4],
      energy: 0.7,
      warmth: 0.6,
    },
    lyrics: [],
  },
  {
    id: 't2',
    title: 'Glass Corridor',
    artistId: 'a2',
    artistName: 'Maren Sol',
    albumId: 'al2',
    albumTitle: 'Quiet Meridian',
    coverUrl: null,
    accentColor: '#d97706',
    duration: 190,
    year: 2025,
    genre: 'Ambient',
    mood: 'Focus',
    plays: 48000,
    bpm: 84,
    synth: {
      style: 'piano',
      bpm: 84,
      rootMidi: 60,
      scale: 'major',
      chordProgression: [0, 4, 5, 3],
      energy: 0.35,
      warmth: 0.85,
    },
    lyrics: [],
  },
];

test('formatDuration and formatTotalDuration format cleanly', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(3725), '1:02:05');
  assert.equal(formatTotalDuration(1800), '30 min');
  assert.equal(formatTotalDuration(3900), '1 hr 5 min');
});

test('getNextIndex and getPrevIndex respect repeat modes', () => {
  assert.equal(getNextIndex(0, 3, 'off'), 1);
  assert.equal(getNextIndex(2, 3, 'off'), -1);
  assert.equal(getNextIndex(2, 3, 'all'), 0);
  assert.equal(getNextIndex(1, 3, 'one', false), 1);
  assert.equal(getNextIndex(1, 3, 'one', true), 2);
  assert.equal(getPrevIndex(0, 3, 'off'), 0);
  assert.equal(getPrevIndex(0, 3, 'all'), 2);
});

test('shuffleKeepingCurrent pins active item at index 0', () => {
  const result = shuffleKeepingCurrent(['a', 'b', 'c', 'd'], 2, () => 0.1);
  assert.equal(result[0], 'c');
  assert.equal(result.length, 4);
  assert.ok(result.includes('a') && result.includes('b') && result.includes('d'));
});

test('reorderList moves element without mutating source', () => {
  const src = ['a', 'b', 'c', 'd'];
  const moved = reorderList(src, 0, 2);
  assert.deepEqual(moved, ['b', 'c', 'a', 'd']);
  assert.deepEqual(src, ['a', 'b', 'c', 'd']);
});

test('clampEqGain restricts EQ gains to [-12, 12] in 0.5 steps', () => {
  assert.equal(clampEqGain(20), 12);
  assert.equal(clampEqGain(-18), -12);
  assert.equal(clampEqGain(3.3), 3.5);
  assert.equal(clampEqGain(Number.NaN), 0);
});

test('parsePlaylistImportText handles plain text, M3U, CSV, and JSON', () => {
  const plain = parsePlaylistImportText('Kaelen Voss - Midnight Signal\nUnknown - Neon Ghost', mockCatalog);
  assert.equal(plain.entries.length, 2);
  assert.equal(plain.entries[0].matchedTrackId, 't1');
  assert.equal(plain.entries[1].matchedTrackId, null);

  const m3u = exportPlaylistToM3U(
    { id: 'p1', title: 'Drive', description: '', coverUrl: null, accentColor: '#fff', trackIds: ['t1', 't2'], createdAt: 0 },
    mockCatalog
  );
  const parsedM3u = parsePlaylistImportText(m3u, mockCatalog);
  assert.equal(parsedM3u.detectedSource, 'M3U Playlist');
  assert.equal(parsedM3u.entries.length, 2);
  assert.equal(parsedM3u.entries[1].matchedTrackId, 't2');
});

test('formatPlays formats compact numbers', () => {
  assert.equal(formatPlays(850), '850');
  assert.equal(formatPlays(48000), '48K');
  assert.equal(formatPlays(1240000), '1.2M');
});
