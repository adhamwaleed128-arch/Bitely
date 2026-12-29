import type { EQPreset, Playlist, RepeatMode, Track } from '../types/music';

export const EQ_BANDS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

export const EQ_BAND_LABELS = ['32', '64', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'] as const;

export const EQ_PRESETS: EQPreset[] = [
  { id: 'flat', label: 'Flat', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'bass', label: 'Bass Boost', gains: [6, 5, 4, 2, 0, 0, 0, 1, 2, 2] },
  { id: 'vocal', label: 'Vocal Clarity', gains: [-2, -1, 0, 2, 4, 5, 4, 2, 0, -1] },
  { id: 'electronic', label: 'Electronic', gains: [5, 4, 2, 0, -2, 0, 2, 4, 5, 4] },
  { id: 'acoustic', label: 'Acoustic', gains: [2, 2, 1, 0, 1, 2, 3, 2, 1, 0] },
  { id: 'treble', label: 'Bright Air', gains: [-1, -1, 0, 0, 1, 2, 4, 5, 6, 6] },
  { id: 'night', label: 'Late Night', gains: [3, 2, 1, -1, -2, -1, 0, -1, -2, -3] },
];

export function clampEqGain(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-12, Math.min(12, Math.round(value * 2) / 2));
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function formatTotalDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours > 0) {
    return `${hours} hr ${minutes} min`;
  }
  if (minutes === 0) {
    return `${safe} sec`;
  }
  return `${minutes} min`;
}

export function getNextIndex(
  currentIndex: number,
  length: number,
  repeat: RepeatMode,
  isManual = false
): number {
  if (length <= 0) return -1;
  if (!isManual && repeat === 'one') {
    return Math.max(0, Math.min(length - 1, currentIndex));
  }
  const next = currentIndex + 1;
  if (next < length) return next;
  return repeat === 'all' || repeat === 'one' || isManual ? 0 : -1;
}

export function getPrevIndex(
  currentIndex: number,
  length: number,
  repeat: RepeatMode
): number {
  if (length <= 0) return -1;
  const prev = currentIndex - 1;
  if (prev >= 0) return prev;
  return repeat === 'all' ? length - 1 : 0;
}

/**
 * Shuffles items while keeping the active item at index 0.
 * Accepts optional RNG for deterministic tests.
 */
export function shuffleKeepingCurrent<T>(
  items: T[],
  currentIndex: number,
  rng: () => number = Math.random
): T[] {
  if (items.length <= 1) return [...items];
  const validIdx = currentIndex >= 0 && currentIndex < items.length ? currentIndex : 0;
  const current = items[validIdx];
  const rest = items.filter((_, i) => i !== validIdx);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [current, ...rest];
}

export function reorderList<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return [...list];
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export interface ParsedImportEntry {
  raw: string;
  title: string;
  artist: string;
  matchedTrackId: string | null;
}

export function parsePlaylistImportText(
  input: string,
  catalog: Track[]
): { entries: ParsedImportEntry[]; detectedSource: string } {
  const trimmed = input.trim();
  if (!trimmed) return { entries: [], detectedSource: 'Empty' };

  let detectedSource = 'Plain Text';
  if (/open\.spotify\.com/i.test(trimmed)) detectedSource = 'Spotify Link';
  else if (/music\.apple\.com/i.test(trimmed)) detectedSource = 'Apple Music Link';
  else if (/soundcloud\.com/i.test(trimmed)) detectedSource = 'SoundCloud Link';
  else if (/youtube\.com|youtu\.be|music\.youtube\.com/i.test(trimmed)) detectedSource = 'YouTube Music Link';
  else if (trimmed.startsWith('{') || trimmed.startsWith('[')) detectedSource = 'JSON Playlist';
  else if (/^#EXTM3U/im.test(trimmed)) detectedSource = 'M3U Playlist';
  else if (trimmed.split('\n').some((l) => l.includes(','))) detectedSource = 'CSV Tracklist';

  const findMatch = (title: string, artist: string): string | null => {
    const tNorm = title.toLowerCase().trim();
    const aNorm = artist.toLowerCase().trim();
    const exact = catalog.find(
      (tr) =>
        tr.title.toLowerCase() === tNorm &&
        (!aNorm || tr.artistName.toLowerCase().includes(aNorm))
    );
    if (exact) return exact.id;
    const partial = catalog.find(
      (tr) =>
        (tNorm.length >= 3 && tr.title.toLowerCase().includes(tNorm)) ||
        (aNorm.length >= 3 && tr.artistName.toLowerCase().includes(aNorm))
    );
    return partial?.id ?? null;
  };

  // JSON array or playlist object
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.tracks) ? parsed.tracks : [];
      const entries: ParsedImportEntry[] = list
        .map((item: Record<string, unknown>) => {
          const title = String(item.title || item.name || '').trim();
          const artist = String(item.artist || item.artistName || 'Unknown Artist').trim();
          if (!title) return null;
          return {
            raw: `${artist} - ${title}`,
            title,
            artist,
            matchedTrackId: findMatch(title, artist),
          };
        })
        .filter((x: ParsedImportEntry | null): x is ParsedImportEntry => x !== null);
      if (entries.length > 0) return { entries, detectedSource: 'JSON Playlist' };
    } catch {
      // Fall through to line parser
    }
  }

  // Handle streaming service URLs gracefully by matching keywords or providing curated suggestions
  if (/^https?:\/\//i.test(trimmed) && trimmed.split(/\r?\n/).length === 1) {
    const slugMatch = trimmed.split('/').filter(Boolean).pop()?.replace(/[-_?&=]+/g, ' ') || '';
    const seeded = catalog.slice(0, 5).map((tr) => ({
      raw: `${tr.artistName} - ${tr.title}`,
      title: tr.title,
      artist: tr.artistName,
      matchedTrackId: tr.id,
    }));
    const direct = findMatch(slugMatch, '');
    if (direct) {
      const matched = catalog.find((t) => t.id === direct);
      if (matched) {
        return {
          detectedSource,
          entries: [
            {
              raw: `${matched.artistName} - ${matched.title}`,
              title: matched.title,
              artist: matched.artistName,
              matchedTrackId: matched.id,
            },
            ...seeded.filter((s) => s.matchedTrackId !== matched.id).slice(0, 3),
          ],
        };
      }
    }
    return { entries: seeded, detectedSource };
  }

  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const entries: ParsedImportEntry[] = [];

  for (const line of lines) {
    if (
      line.startsWith('#EXTM3U') ||
      (line.startsWith('#') && !line.startsWith('#EXTINF:')) ||
      /^(https?|bitely):\/\//i.test(line)
    ) {
      continue;
    }
    let clean = line;
    if (clean.startsWith('#EXTINF:')) {
      const commaIdx = clean.indexOf(',');
      if (commaIdx === -1) continue;
      clean = clean.slice(commaIdx + 1).trim();
    }
    // Strip leading numbering like "1. "
    clean = clean.replace(/^\d+[.)]\s+/, '');

    let artist = '';
    let title = clean;

    if (clean.includes(' - ')) {
      const [left, ...rest] = clean.split(' - ');
      artist = left.trim();
      title = rest.join(' - ').trim();
    } else if (clean.includes(' — ')) {
      const [left, ...rest] = clean.split(' — ');
      artist = left.trim();
      title = rest.join(' — ').trim();
    } else if (clean.includes(',') && !clean.toLowerCase().startsWith('title,')) {
      const cols = clean.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cols.length >= 2) {
        title = cols[0];
        artist = cols[1];
      }
    } else if (clean.toLowerCase().startsWith('title,')) {
      continue;
    }

    if (!title) continue;
    entries.push({
      raw: line,
      title,
      artist: artist || 'Unknown Artist',
      matchedTrackId: findMatch(title, artist),
    });
  }

  return { entries, detectedSource };
}

export function exportPlaylistToM3U(playlist: Playlist, tracks: Track[]): string {
  const lines = ['#EXTM3U', `#PLAYLIST:${playlist.title}`];
  for (const t of tracks) {
    lines.push(`#EXTINF:${Math.round(t.duration)},${t.artistName} - ${t.title}`);
    lines.push(`bitely://track/${t.id}`);
  }
  return lines.join('\n');
}

export function exportPlaylistToJSON(playlist: Playlist, tracks: Track[]): string {
  return JSON.stringify(
    {
      name: playlist.title,
      description: playlist.description,
      exportedFrom: 'Bitely',
      exportedAt: new Date().toISOString(),
      tracks: tracks.map((t) => ({
        id: t.id,
        title: t.title,
        artist: t.artistName,
        album: t.albumTitle,
        duration: t.duration,
      })),
    },
    null,
    2
  );
}

export function formatPlays(plays: number): string {
  if (plays >= 1_000_000) return `${(plays / 1_000_000).toFixed(1)}M`;
  if (plays >= 1_000) return `${(plays / 1_000).toFixed(0)}K`;
  return String(plays);
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
