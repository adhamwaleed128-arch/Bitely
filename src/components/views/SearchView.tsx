import React, { useMemo, useState } from 'react';
import { AlignLeft, Loader2, Play } from 'lucide-react';
import type { Album, Artist, Playlist, Track } from '../../types/music';
import type { LyricSearchHit, OnlineSearchResponse } from '../../api/musicApi';
import { findLyricSnippet } from '../../utils/lyrics';
import { formatDuration } from '../../utils/playerLogic';
import { Artwork } from '../Artwork';
import { TrackRow } from '../TrackRow';

type SearchTab = 'all' | 'tracks' | 'albums' | 'artists' | 'playlists' | 'lyrics';

interface SearchViewProps {
  query: string;
  onQueryChange: (q: string) => void;
  onlineResults: OnlineSearchResponse | null;
  isSearching: boolean;
  tracks: Track[];
  albums: Album[];
  artists: Artist[];
  playlists: Playlist[];
  likedIds: Set<string>;
  currentTrack: Track | null;
  isPlaying: boolean;
  onPlayTrack: (track: Track, contextQueue?: Track[], startAt?: number) => void;
  onPlayLyricHit: (hit: LyricSearchHit) => void;
  onOpenAlbum: (id: string, albumHint?: Album) => void;
  onOpenArtist: (id: string, artistHint?: Artist) => void;
  onOpenPlaylist: (id: string) => void;
  onToggleLike: (trackId: string, trackHint?: Track) => void;
  onAddToQueue: (trackId: string, trackHint?: Track) => void;
  onAddToPlaylist: (trackId: string, trackHint?: Track) => void;
}

const BROWSE_QUERIES: Array<{ label: string; query: string; color: string; desc: string }> = [
  { label: 'The Weeknd', query: 'The Weeknd', color: '#be123c', desc: 'Top songs & word-synced lyrics' },
  { label: 'Lo-Fi Beats', query: 'lofi chill', color: '#0f766e', desc: 'Full-length study & focus streams' },
  { label: 'Electronic', query: 'electronic', color: '#1d4ed8', desc: 'Trending full-length mixes' },
  { label: 'Daft Punk', query: 'Daft Punk', color: '#b45309', desc: 'Classic albums & live lyrics' },
  { label: 'Indie Rock', query: 'indie', color: '#a21caf', desc: 'Dream pop & alternative gems' },
  { label: 'Ambient Piano', query: 'ambient piano', color: '#334155', desc: 'Calm instrumental textures' },
];

export const SearchView: React.FC<SearchViewProps> = ({
  query,
  onQueryChange,
  onlineResults,
  isSearching,
  tracks,
  albums,
  artists,
  playlists,
  likedIds,
  currentTrack,
  isPlaying,
  onPlayTrack,
  onPlayLyricHit,
  onOpenAlbum,
  onOpenArtist,
  onOpenPlaylist,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
}) => {
  const [tab, setTab] = useState<SearchTab>('all');
  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!q) {
      return { tracks: [], albums: [], artists: [], playlists: [], lyricHits: [] as LyricSearchHit[] };
    }

    const localTracks = tracks.filter(
      (tr) =>
        tr.title.toLowerCase().includes(q) ||
        tr.artistName.toLowerCase().includes(q) ||
        tr.albumTitle.toLowerCase().includes(q)
    );
    const localAlbums = albums.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.artistName.toLowerCase().includes(q)
    );
    const localArtists = artists.filter((a) => a.name.toLowerCase().includes(q));
    const matchedPlaylists = playlists.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );

    const localLyricHits: LyricSearchHit[] = tracks
      .map((tr) => {
        const hit = findLyricSnippet(tr.lyrics, q);
        return hit
          ? {
              id: `local-lrc-${tr.id}`,
              title: tr.title,
              artistName: tr.artistName,
              albumTitle: tr.albumTitle,
              duration: tr.duration,
              lineText: hit.line.text,
              lineTime: hit.line.time,
            }
          : null;
      })
      .filter((x): x is LyricSearchHit => x !== null);

    // Deduplicate online + local matches cleanly, prioritizing live online results
    const mergedTracksMap = new Map<string, Track>();
    for (const tr of [...(onlineResults?.tracks || []), ...localTracks]) {
      if (!mergedTracksMap.has(tr.id)) mergedTracksMap.set(tr.id, tr);
    }

    const mergedAlbumsMap = new Map<string, Album>();
    for (const al of [...(onlineResults?.albums || []), ...localAlbums]) {
      if (!mergedAlbumsMap.has(al.id)) mergedAlbumsMap.set(al.id, al);
    }

    const mergedArtistsMap = new Map<string, Artist>();
    for (const ar of [...(onlineResults?.artists || []), ...localArtists]) {
      if (!mergedArtistsMap.has(ar.id)) mergedArtistsMap.set(ar.id, ar);
    }

    const lyricHits = [...(onlineResults?.lyricHits || []), ...localLyricHits].slice(0, 10);

    return {
      tracks: Array.from(mergedTracksMap.values()),
      albums: Array.from(mergedAlbumsMap.values()),
      artists: Array.from(mergedArtistsMap.values()),
      playlists: matchedPlaylists,
      lyricHits,
    };
  }, [q, onlineResults, tracks, albums, artists, playlists]);

  const totalCount =
    results.tracks.length +
    results.albums.length +
    results.artists.length +
    results.playlists.length +
    results.lyricHits.length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8 pb-16">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
            {q ? `Results for “${query.trim()}”` : 'Search Online Music'}
          </h1>
          <p className="text-xs text-zinc-500 mt-1 font-mono tabular-nums">
            {q
              ? isSearching
                ? 'Searching Audius, iTunes & LRCLIB lyrics...'
                : `${totalCount} matches across online catalog and synced lyrics`
              : 'Search millions of real songs, albums, artists, and synced lyrics'}
          </p>
        </div>
        {isSearching && <Loader2 className="w-5 h-5 text-rose-500 animate-spin shrink-0 mt-1.5" />}
      </div>

      {!q ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BROWSE_QUERIES.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onQueryChange(item.query)}
              className="relative overflow-hidden rounded-xl p-6 text-left text-white transition-transform hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-rose-500"
              style={{
                background: `linear-gradient(135deg, ${item.color} 0%, #18181b 100%)`,
              }}
            >
              <div className="font-display text-xl font-bold tracking-tight">{item.label}</div>
              <div className="text-xs text-white/75 mt-1">{item.desc}</div>
            </button>
          ))}
        </div>
      ) : (
        <>
          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06] w-fit">
            {([
              { id: 'all', label: 'All' },
              { id: 'tracks', label: `Tracks (${results.tracks.length})` },
              { id: 'albums', label: `Albums (${results.albums.length})` },
              { id: 'artists', label: `Artists (${results.artists.length})` },
              { id: 'playlists', label: `Playlists (${results.playlists.length})` },
              { id: 'lyrics', label: `Lyrics (${results.lyricHits.length})` },
            ] as const).map((tItem) => (
              <button
                key={tItem.id}
                type="button"
                onClick={() => setTab(tItem.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === tItem.id
                    ? 'bg-white text-zinc-950 shadow-xs dark:bg-white/15 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                {tItem.label}
              </button>
            ))}
          </div>

          {!isSearching && totalCount === 0 && (
            <div className="py-16 text-center space-y-2 border border-zinc-200 dark:border-white/[0.07] rounded-xl">
              <p className="text-base font-medium text-zinc-900 dark:text-white">
                No matching music or lyrics found
              </p>
              <p className="text-sm text-zinc-500">
                Try searching for an artist like “The Weeknd”, a song like “Blinding Lights”, or a genre.
              </p>
            </div>
          )}

          {/* Tracks */}
          {(tab === 'all' || tab === 'tracks') && results.tracks.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
                Tracks
              </h2>
              <div className="space-y-0.5">
                {results.tracks.map((tr, i) => (
                  <TrackRow
                    key={tr.id}
                    track={tr}
                    index={i}
                    isActive={currentTrack?.id === tr.id}
                    isPlaying={isPlaying}
                    isLiked={likedIds.has(tr.id)}
                    onPlay={(x) => onPlayTrack(x, results.tracks)}
                    onToggleLike={(id) => onToggleLike(id, tr)}
                    onAddToQueue={(id) => onAddToQueue(id, tr)}
                    onAddToPlaylist={(id) => onAddToPlaylist(id, tr)}
                    onOpenArtist={tr.source === 'audius' ? undefined : (id) => onOpenArtist(id)}
                    onOpenAlbum={tr.source === 'audius' ? undefined : (id) => onOpenAlbum(id)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Lyric Matches */}
          {(tab === 'all' || tab === 'lyrics') && results.lyricHits.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white flex items-center gap-2">
                <AlignLeft className="w-4 h-4 text-rose-500" />
                <span>Synced Lyric Matches</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.lyricHits.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => onPlayLyricHit(hit)}
                    className="group flex items-center gap-3.5 p-3.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-white/[0.02] hover:bg-zinc-100/80 dark:hover:bg-white/[0.05] text-left transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-zinc-900 dark:text-white truncate">
                        “{hit.lineText}”
                      </div>
                      <div className="text-xs text-zinc-500 mt-0.5 truncate">
                        {hit.title} · {hit.artistName} ·{' '}
                        <span className="font-mono tabular-nums text-rose-500">
                          {formatDuration(hit.lineTime)}
                        </span>
                      </div>
                    </div>
                    <Play className="w-4 h-4 text-zinc-400 group-hover:text-rose-500 shrink-0 fill-current" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Albums */}
          {(tab === 'all' || tab === 'albums') && results.albums.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
                Albums
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
                {results.albums.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onOpenAlbum(a.id, a)}
                    className="text-left space-y-2 group"
                  >
                    <Artwork
                      src={a.coverUrl}
                      alt={a.title}
                      accentColor={a.accentColor}
                      cropCover={a.cropCover}
                      className="w-full aspect-square"
                      rounded="xl"
                    />
                    <div className="truncate text-sm font-medium text-zinc-900 dark:text-white group-hover:underline">
                      {a.title}
                    </div>
                    <div className="truncate text-xs text-zinc-500">
                      {a.artistName} · {a.year}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Artists */}
          {(tab === 'all' || tab === 'artists') && results.artists.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
                Artists
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {results.artists.map((ar) => (
                  <button
                    key={ar.id}
                    type="button"
                    onClick={() => onOpenArtist(ar.id, ar)}
                    className="text-center space-y-2.5 p-4 rounded-xl border border-zinc-200 dark:border-white/[0.07] hover:bg-zinc-100/70 dark:hover:bg-white/[0.04] transition-colors"
                  >
                    <Artwork
                      src={ar.avatarUrl}
                      alt={ar.name}
                      accentColor={ar.accentColor}
                      className="w-20 h-20 mx-auto"
                      rounded="full"
                    />
                    <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                      {ar.name}
                    </div>
                    <div className="text-xs text-zinc-500 truncate">{ar.origin}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Playlists */}
          {(tab === 'all' || tab === 'playlists') && results.playlists.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
                Playlists
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {results.playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onOpenPlaylist(pl.id)}
                    className="flex items-center gap-3 p-3 rounded-xl border border-zinc-200 dark:border-white/[0.07] hover:bg-zinc-100/70 dark:hover:bg-white/[0.04] text-left transition-colors"
                  >
                    <Artwork
                      src={pl.coverUrl}
                      alt={pl.title}
                      accentColor={pl.accentColor}
                      cropCover={pl.cropCover}
                      className="w-12 h-12"
                      rounded="lg"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                        {pl.title}
                      </div>
                      <div className="text-xs text-zinc-500 font-mono tabular-nums">
                        {pl.trackIds.length} tracks
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
