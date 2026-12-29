import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, FileUp, ListPlus, Loader2, Search } from 'lucide-react';
import type { Track } from '../../types/music';
import { searchOnline } from '../../api/musicApi';
import { parsePlaylistImportText } from '../../utils/playerLogic';

interface ImportViewProps {
  catalog: Track[];
  onRegisterOnlineTracks?: (tracks: Track[]) => void;
  onCreateImportedPlaylist: (name: string, trackIds: string[], source: string) => void;
}

const SAMPLE_IMPORT = `The Weeknd - Blinding Lights
Daft Punk - Get Lucky
Tame Impala - The Less I Know The Better
M83 - Midnight City
Soren & The North - Velvet Horizon`;

export const ImportView: React.FC<ImportViewProps> = ({
  catalog,
  onRegisterOnlineTracks,
  onCreateImportedPlaylist,
}) => {
  const [playlistName, setPlaylistName] = useState('Imported Mix');
  const [rawInput, setRawInput] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isMatchingOnline, setIsMatchingOnline] = useState(false);
  const [onlineMatchedMap, setOnlineMatchedMap] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement | null>(null);

  const parsed = useMemo(
    () => parsePlaylistImportText(rawInput, catalog),
    [rawInput, catalog]
  );

  const resolvedEntries = useMemo(
    () =>
      parsed.entries.map((entry) => ({
        ...entry,
        matchedTrackId: entry.matchedTrackId || onlineMatchedMap[entry.raw] || null,
      })),
    [parsed.entries, onlineMatchedMap]
  );

  const matchedIds = useMemo(
    () =>
      Array.from(
        new Set(
          resolvedEntries
            .map((e) => e.matchedTrackId)
            .filter((id): id is string => Boolean(id))
        )
      ),
    [resolvedEntries]
  );

  const unmatchedCount = resolvedEntries.filter((e) => !e.matchedTrackId).length;

  const handleMatchOnline = async () => {
    const targets = resolvedEntries.filter((e) => !e.matchedTrackId).slice(0, 20);
    if (targets.length === 0) return;
    setIsMatchingOnline(true);
    setError('');
    setSuccessMsg('');
    const newlyMatched: Track[] = [];
    const nextMap: Record<string, string> = {};

    await Promise.all(
      targets.map(async (entry) => {
        const q = `${entry.artist} ${entry.title}`.trim();
        if (!q) return;
        const res = await searchOnline(q);
        const hit = res?.tracks?.[0];
        if (hit) {
          newlyMatched.push(hit);
          nextMap[entry.raw] = hit.id;
        }
      })
    );

    if (newlyMatched.length > 0) {
      onRegisterOnlineTracks?.(newlyMatched);
      setOnlineMatchedMap((prev) => ({ ...prev, ...nextMap }));
      setSuccessMsg(`Matched ${newlyMatched.length} online track${newlyMatched.length > 1 ? 's' : ''}.`);
    } else {
      setError('No additional online matches found for the remaining lines.');
    }
    setIsMatchingOnline(false);
  };

  const handleImport = () => {
    if (!playlistName.trim()) {
      setError('Enter a name for the imported playlist.');
      return;
    }
    if (matchedIds.length === 0) {
      setError('Paste a tracklist, streaming link, or click “Match Online” to find tracks first.');
      return;
    }
    setError('');
    onCreateImportedPlaylist(playlistName.trim(), matchedIds, parsed.detectedSource);
    setSuccessMsg(`Imported ${matchedIds.length} tracks into “${playlistName.trim()}”.`);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8 pb-16">
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
          Import Playlist
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Bring playlists from Spotify, Apple Music, SoundCloud, YouTube Music, or upload M3U, CSV, and JSON files and match them online.
        </p>
      </div>

      <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <label
              htmlFor="import-pl-name"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
            >
              Destination Playlist Name
            </label>
            <input
              id="import-pl-name"
              type="text"
              value={playlistName}
              onChange={(e) => {
                setPlaylistName(e.target.value);
                setError('');
                setSuccessMsg('');
              }}
              className="w-full h-10 px-3 rounded-lg text-sm bg-zinc-100 dark:bg-white/[0.06] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="h-10 px-4 inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] whitespace-nowrap"
            >
              <FileUp className="w-4 h-4" />
              <span>Upload M3U / CSV / JSON</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRawInput(SAMPLE_IMPORT);
                setOnlineMatchedMap({});
                setError('');
                setSuccessMsg('');
              }}
              className="h-10 px-3 rounded-lg text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white whitespace-nowrap"
            >
              Load Example
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".m3u,.m3u8,.csv,.json,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                file.text().then((txt) => {
                  setRawInput(txt);
                  setOnlineMatchedMap({});
                  if (playlistName === 'Imported Mix') {
                    setPlaylistName(file.name.replace(/\.[^.]+$/, ''));
                  }
                });
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="import-raw-text"
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
          >
            Paste URL, M3U, CSV, JSON, or one “Artist - Title” per line
          </label>
          <textarea
            id="import-raw-text"
            rows={7}
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              setError('');
              setSuccessMsg('');
            }}
            placeholder={'https://open.spotify.com/playlist/...\n\nOR:\nThe Weeknd - Blinding Lights\nDaft Punk - Get Lucky'}
            className="w-full px-3 py-2.5 rounded-lg font-mono text-xs bg-zinc-100 dark:bg-white/[0.05] text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-white/10 focus:outline-none focus:border-rose-500 resize-y"
          />
        </div>

        {error && <p className="text-xs text-rose-500">{error}</p>}
        {successMsg && (
          <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-zinc-500">
            {resolvedEntries.length > 0 ? (
              <span>
                Detected <strong className="text-zinc-900 dark:text-white">{parsed.detectedSource}</strong>
                <span className="mx-1.5">·</span>
                <span className="font-mono tabular-nums">
                  {matchedIds.length} of {resolvedEntries.length} tracks matched
                </span>
              </span>
            ) : (
              <span>Paste a playlist link or track list to preview matches</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {unmatchedCount > 0 && (
              <button
                type="button"
                disabled={isMatchingOnline}
                onClick={handleMatchOnline}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.06] disabled:opacity-50 transition-colors"
              >
                {isMatchingOnline ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                <span>Match Online ({unmatchedCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleImport}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors"
            >
              <ListPlus className="w-4 h-4" />
              <span>Create Playlist ({matchedIds.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live preview */}
      {resolvedEntries.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
            Match Preview
          </h2>
          <div className="divide-y divide-zinc-200 dark:divide-white/[0.06] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] overflow-hidden">
            {resolvedEntries.map((entry, idx) => (
              <div
                key={`${entry.raw}-${idx}`}
                className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-zinc-900 dark:text-white">
                    {entry.title}
                  </div>
                  <div className="truncate text-xs text-zinc-500">{entry.artist}</div>
                </div>
                <span
                  className={`text-xs font-medium shrink-0 ${
                    entry.matchedTrackId
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-400'
                  }`}
                >
                  {entry.matchedTrackId ? 'Matched' : 'Unmatched'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
