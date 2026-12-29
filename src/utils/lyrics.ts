import type { LyricLine, LyricWord } from '../types/music';

/**
 * Generates evenly weighted word-level timestamps within a lyric line.
 * Longer words receive slightly more duration for natural karaoke pacing.
 */
export function buildWordTimings(text: string, start: number, end: number): LyricWord[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  const parts = cleaned.split(/\s+/).filter(Boolean);
  const totalDuration = Math.max(0.4, end - start);
  const weights = parts.map((w) => Math.max(1.2, Math.pow(w.length, 0.72)));
  const totalWeight = weights.reduce((acc, n) => acc + n, 0);

  let cursor = start;
  return parts.map((word, index) => {
    const share = (weights[index] / totalWeight) * totalDuration;
    const wStart = Number(cursor.toFixed(3));
    const wEnd = index === parts.length - 1 ? Number(end.toFixed(3)) : Number((cursor + share).toFixed(3));
    cursor += share;
    return { text: word, start: wStart, end: Math.max(wStart + 0.05, wEnd) };
  });
}

/**
 * Helper to create a structured LyricLine with word timings.
 */
export function createLyricLine(
  time: number,
  endTime: number,
  text: string,
  translation?: string
): LyricLine {
  return {
    time,
    endTime,
    text,
    translation,
    words: buildWordTimings(text, time, endTime),
  };
}

/**
 * Parses standard LRC and enhanced word-level LRC (<mm:ss.xx>word) strings.
 */
export function parseLrc(raw: string, fallbackDuration = 240): LyricLine[] {
  if (!raw || typeof raw !== 'string') return [];

  const rows: Array<{ time: number; text: string; explicitWords?: LyricWord[] }> = [];
  const timestampRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const wordRegex = /<(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?>\s*([^<]+)/g;

  let offsetSec = 0;

  for (const originalLine of raw.split(/\r?\n/)) {
    const line = originalLine.trim();
    if (!line) continue;

    const offsetMatch = /^\[offset:([+-]?\d+)\]$/i.exec(line);
    if (offsetMatch) {
      offsetSec = Number(offsetMatch[1]) / 1000;
      continue;
    }

    // Ignore metadata tags like [ar:...], [ti:...], [al:...]
    if (/^\[[a-zA-Z]+:.*\]$/.test(line) && !timestampRegex.test(line)) {
      continue;
    }
    timestampRegex.lastIndex = 0;

    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = timestampRegex.exec(line)) !== null) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fracRaw = match[3] || '0';
      const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
      timestamps.push(Math.max(0, minutes * 60 + seconds + frac + offsetSec));
    }

    if (timestamps.length === 0) continue;

    const stripped = line.replace(timestampRegex, '').trim();
    if (!stripped) continue;

    // Detect enhanced inline word tags <mm:ss.xx>word
    const hasWordTags = /<\d{1,2}:\d{2}(?:[.:]\d{1,3})?>/.test(stripped);
    let plainText = stripped;
    let explicitWords: LyricWord[] | undefined;

    if (hasWordTags) {
      const parsedTokens: Array<{ start: number; text: string }> = [];
      let wMatch: RegExpExecArray | null;
      wordRegex.lastIndex = 0;
      while ((wMatch = wordRegex.exec(stripped)) !== null) {
        const min = Number(wMatch[1]);
        const sec = Number(wMatch[2]);
        const fracRaw = wMatch[3] || '0';
        const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
        const token = wMatch[4].trim();
        if (token) {
          parsedTokens.push({ start: Math.max(0, min * 60 + sec + frac + offsetSec), text: token });
        }
      }
      if (parsedTokens.length > 0) {
        plainText = parsedTokens.map((t) => t.text).join(' ');
        explicitWords = parsedTokens.map((t, idx) => ({
          text: t.text,
          start: Number(t.start.toFixed(3)),
          end: Number(
            (parsedTokens[idx + 1]?.start ?? t.start + Math.max(0.35, t.text.length * 0.08)).toFixed(3)
          ),
        }));
      }
    }

    for (const time of timestamps) {
      rows.push({ time: Number(time.toFixed(3)), text: plainText, explicitWords });
    }
  }

  rows.sort((a, b) => a.time - b.time);

  return rows.map((row, idx) => {
    const nextTime = rows[idx + 1]?.time;
    const defaultEnd = row.time + Math.max(2.6, Math.min(7.5, row.text.length * 0.085));
    const endTime = nextTime !== undefined ? Math.max(row.time + 0.5, nextTime - 0.08) : Math.min(fallbackDuration, defaultEnd);
    const words = row.explicitWords && row.explicitWords.length > 0
      ? row.explicitWords.map((w, wIdx, arr) =>
          wIdx === arr.length - 1 ? { ...w, end: Math.max(w.start + 0.12, Number(endTime.toFixed(3))) } : w
        )
      : buildWordTimings(row.text, row.time, endTime);

    return {
      time: row.time,
      endTime: Number(endTime.toFixed(3)),
      text: row.text,
      words,
    };
  });
}

/**
 * Returns the index of the active lyric line for a given playback time, or -1 before the first line.
 */
export function getActiveLyricIndex(lines: LyricLine[], currentTime: number): number {
  if (!lines.length) return -1;
  if (currentTime < lines[0].time) return -1;

  let active = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= currentTime + 0.05) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

/**
 * Returns normalized 0..1 karaoke progress for a single word at currentTime.
 */
export function getWordProgress(word: LyricWord, currentTime: number): number {
  if (currentTime <= word.start) return 0;
  if (currentTime >= word.end) return 1;
  const span = Math.max(0.05, word.end - word.start);
  return Math.max(0, Math.min(1, (currentTime - word.start) / span));
}

/**
 * Searches lyric lines for a query across tracks.
 */
export function findLyricSnippet(lines: LyricLine[], query: string): { line: LyricLine; index: number } | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].text.toLowerCase().includes(q)) {
      return { line: lines[i], index: i };
    }
  }
  return null;
}

/**
 * Parses LRCLIB's structured YAML lyricsfile containing exact per-word start_ms/end_ms timestamps.
 */
export function parseLrclibLyricsFile(raw: string): LyricLine[] {
  if (!raw || typeof raw !== 'string') return [];

  const lines: LyricLine[] = [];
  let currentLine: { text: string; startMs: number; endMs: number; words: LyricWord[] } | null = null;
  let currentWord: { text: string; startMs: number; endMs?: number } | null = null;
  let inWords = false;

  const unquote = (val: string) =>
    val.trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1').replace(/\\"/g, '"');

  const flushWord = () => {
    if (currentLine && currentWord && currentWord.text.trim()) {
      const start = currentWord.startMs / 1000;
      const end = (currentWord.endMs ?? currentWord.startMs + 250) / 1000;
      currentLine.words.push({
        text: currentWord.text.trim(),
        start: Number(start.toFixed(3)),
        end: Number(Math.max(start + 0.05, end).toFixed(3)),
      });
    }
    currentWord = null;
  };

  const flushLine = () => {
    flushWord();
    if (currentLine && currentLine.text.trim()) {
      const time = Number((currentLine.startMs / 1000).toFixed(3));
      const endTime = Number(Math.max(time + 0.4, currentLine.endMs / 1000).toFixed(3));
      const words =
        currentLine.words.length > 0
          ? currentLine.words
          : buildWordTimings(currentLine.text.trim(), time, endTime);
      lines.push({
        time,
        endTime,
        text: currentLine.text.trim(),
        words,
      });
    }
    currentLine = null;
    inWords = false;
  };

  for (const rawLine of raw.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    if (/^-\s+text:\s*(.*)$/.test(rawLine)) {
      flushLine();
      const match = /^-\s+text:\s*(.*)$/.exec(rawLine);
      currentLine = {
        text: match ? unquote(match[1]) : '',
        startMs: 0,
        endMs: 0,
        words: [],
      };
      inWords = false;
      continue;
    }
    if (!currentLine) continue;

    if (/^\s{2}start_ms:\s*(\d+)/.test(rawLine)) {
      const m = /^\s{2}start_ms:\s*(\d+)/.exec(rawLine);
      if (m) currentLine.startMs = Number(m[1]);
      continue;
    }
    if (/^\s{2}end_ms:\s*(\d+)/.test(rawLine)) {
      const m = /^\s{2}end_ms:\s*(\d+)/.exec(rawLine);
      if (m) currentLine.endMs = Number(m[1]);
      continue;
    }
    if (/^\s{2}words:\s*$/.test(rawLine)) {
      inWords = true;
      continue;
    }
    if (inWords) {
      if (/^\s{2}-\s+text:\s*(.*)$/.test(rawLine)) {
        flushWord();
        const m = /^\s{2}-\s+text:\s*(.*)$/.exec(rawLine);
        currentWord = { text: m ? unquote(m[1]) : '', startMs: currentLine.startMs };
      } else if (currentWord && /^\s{4}start_ms:\s*(\d+)/.test(rawLine)) {
        const m = /^\s{4}start_ms:\s*(\d+)/.exec(rawLine);
        if (m) currentWord.startMs = Number(m[1]);
      } else if (currentWord && /^\s{4}end_ms:\s*(\d+)/.test(rawLine)) {
        const m = /^\s{4}end_ms:\s*(\d+)/.exec(rawLine);
        if (m) currentWord.endMs = Number(m[1]);
      }
    }
  }
  flushLine();
  return lines;
}

/**
 * Converts structured LyricLine[] back to LRC text for export.
 */
export function exportToLrc(lines: LyricLine[], title?: string, artist?: string): string {
  const header: string[] = [];
  if (title) header.push(`[ti:${title}]`);
  if (artist) header.push(`[ar:${artist}]`);
  const body = lines.map((line) => {
    const min = Math.floor(line.time / 60).toString().padStart(2, '0');
    const sec = Math.floor(line.time % 60).toString().padStart(2, '0');
    const cs = Math.floor((line.time % 1) * 100).toString().padStart(2, '0');
    return `[${min}:${sec}.${cs}]${line.text}`;
  });
  return [...header, ...body].join('\n');
}
