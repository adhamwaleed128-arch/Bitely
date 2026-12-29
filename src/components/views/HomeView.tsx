import React, { useMemo, useState } from 'react';
import { Pause, Play, RefreshCw } from 'lucide-react';
import type { Album, Playlist, Track } from '../../types/music';
import type { Translations } from '../../data/i18n';
import { Artwork } from '../Artwork';
import { TrackRow } from '../TrackRow';
import { VisualizerCanvas } from '../VisualizerCanvas';

const ONLINE_GENRES = [
  'All',
  'Electronic',
  'Hip-Hop/Rap',
  'Pop',
  'Rock',
  'R&B/Soul',
  'Ambient',
  'Lo-Fi',
] as const;

interface HomeViewProps {
  trendingTracks: Track[];
  chartTracks: Track[];
  topAlbums: Album[];
  playlists: Playlist[];
  recentTracks: Track[];
  likedIds: Set<string>;
  currentTrack: Track | null;
  isPlaying: boolean;
  compactRows: boolean;
  isLoading: boolean;
  activeGenre: string;
  onSelectGenre: (genre: string) => void;
  onRefresh: () => void;
  t: Translations;
  onPlayTrack: (track: Track, contextQueue?: Track[]) => void;
  onPlayWave: (freshness: 'all' | 'favorites' | 'discovery') => void;
  onOpenAlbum: (id: string, albumHint?: Album) => void;
  onOpenArtist: (id: string) => void;
  onOpenPlaylist: (id: string) => void;
  onToggleLike: (trackId: string, trackHint?: Track) => void;
  onAddToQueue: (trackId: string, trackHint?: Track) => void;
  onAddToPlaylist: (trackId: string, trackHint?: Track) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  trendingTracks,
  chartTracks,
  topAlbums,
  playlists,
  recentTracks,
  likedIds,
  currentTrack,
  isPlaying,
  compactRows,
  isLoading,
  activeGenre,
  onSelectGenre,
  onRefresh,
  t,
  onPlayTrack,
  onPlayWave,
  onOpenAlbum,
  onOpenArtist,
  onOpenPlaylist,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
}) => {
  const [freshness, setFreshness] = useState<'all' | 'favorites' | 'discovery'>('all');

  const displayRecent = useMemo(() => recentTracks.slice(0, 5), [recentTracks]);
  const accent = currentTrack?.accentColor || '#f43f5e';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-10 pb-16">
      {/* My Wave Hero */}
      <section
        className="relative overflow-hidden rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] p-5 sm:p-7"
        style={{
          backgroundImage: `radial-gradient(circle at 85% 30%, ${accent}24 0%, transparent 55%)`,
        }}
      >
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh online feed"
          title="Refresh online feed"
          className="absolute top-4 right-4 z-20 w-8 h-8 flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/10 transition-colors shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 space-y-4">
            <div className="pr-8">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white text-balance">
                {t.myWave}
              </h1>
              <p className="mt-1.5 text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-lg">
                Live full-length tracks, global charts, and real word-synced lyrics streamed online.
              </p>
            </div>

            {/* Online genre filters */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {ONLINE_GENRES.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  onClick={() => onSelectGenre(genre)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-rose-500 ${
                    activeGenre === genre
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                      : 'bg-zinc-100 text-zinc-600 hover:text-zinc-950 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:text-white'
                  }`}
                >
                  {genre === 'Hip-Hop/Rap' ? 'Hip-Hop' : genre === 'R&B/Soul' ? 'R&B' : genre}
                </button>
              ))}
            </div>

            {/* Primary CTA + Freshness selector */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onPlayWave(freshness)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-rose-500 focus-visible:outline-offset-2"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                <span>{t.playWave}</span>
              </button>

              <div className="inline-flex items-center p-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06]">
                {([
                  { id: 'all', label: 'All' },
                  { id: 'favorites', label: 'Favorites' },
                  { id: 'discovery', label: 'Discovery' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFreshness(opt.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      freshness === opt.id
                        ? 'bg-white text-zinc-950 shadow-xs dark:bg-white/15 dark:text-white'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col justify-end h-28 sm:h-36">
            <VisualizerCanvas
              isPlaying={isPlaying}
              accentColor={accent}
              mode="bars"
              className="w-full h-full"
              barCount={34}
            />
          </div>
        </div>
      </section>

      {/* Recently Played */}
      {displayRecent.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
            {t.recentlyPlayed}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {displayRecent.map((tr) => {
              const active = currentTrack?.id === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => onPlayTrack(tr)}
                  className="group text-left space-y-2.5 focus-visible:outline-2 focus-visible:outline-rose-500 rounded-xl"
                >
                  <div className="relative aspect-square rounded-xl overflow-hidden">
                    <Artwork
                      src={tr.coverUrl}
                      alt={tr.albumTitle}
                      accentColor={tr.accentColor}
                      cropCover={tr.cropCover}
                      className="w-full h-full"
                      rounded="xl"
                    />
                    <span
                      className={`absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-zinc-950/90 text-white dark:bg-white dark:text-zinc-950 flex items-center justify-center shadow-lg transition-all duration-150 ${
                        active && isPlaying
                          ? 'opacity-100 translate-y-0'
                          : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'
                      }`}
                    >
                      {active && isPlaying ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current translate-x-[1px]" />
                      )}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium truncate ${
                        active ? 'text-rose-500' : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {tr.title}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {tr.artistName}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Trending Full-Length Online Tracks (Audius) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
            Trending Full-Length Streams
          </h2>
          <span className="text-xs text-zinc-500">
            {activeGenre === 'All' ? 'Audius Live' : `${activeGenre} · Audius Live`}
          </span>
        </div>

        {isLoading && trendingTracks.length === 0 ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-14 rounded-lg bg-zinc-200/60 dark:bg-white/[0.04] animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-0.5">
            {trendingTracks.slice(0, 8).map((tr, i) => (
              <TrackRow
                key={tr.id}
                track={tr}
                index={i}
                isActive={currentTrack?.id === tr.id}
                isPlaying={isPlaying}
                isLiked={likedIds.has(tr.id)}
                compact={compactRows}
                onPlay={(tItem) => onPlayTrack(tItem, trendingTracks)}
                onToggleLike={(id) => onToggleLike(id, tr)}
                onAddToQueue={(id) => onAddToQueue(id, tr)}
                onAddToPlaylist={(id) => onAddToPlaylist(id, tr)}
                onOpenArtist={tr.source === 'itunes' ? onOpenArtist : undefined}
                onOpenAlbum={tr.source === 'itunes' ? onOpenAlbum : undefined}
              />
            ))}
          </div>
        )}
      </section>

      {/* Top Albums Online */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
            Top Albums Chart
          </h2>
          <span className="text-xs text-zinc-500">Global Chart</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
          {topAlbums.slice(0, 5).map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => onOpenAlbum(album.id, album)}
              className="group text-left space-y-2.5 focus-visible:outline-2 focus-visible:outline-rose-500 rounded-xl"
            >
              <div className="aspect-square rounded-xl overflow-hidden transition-transform duration-200 group-hover:scale-[1.02]">
                <Artwork
                  src={album.coverUrl}
                  alt={album.title}
                  accentColor={album.accentColor}
                  cropCover={album.cropCover}
                  className="w-full h-full"
                  rounded="xl"
                />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate group-hover:underline">
                  {album.title}
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {album.artistName}
                  <span className="mx-1" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{album.year}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Top Global Songs Chart (iTunes) */}
      {chartTracks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
              Global Top Songs
            </h2>
            <span className="text-xs text-zinc-500">Chart · Live lyrics synced</span>
          </div>
          <div className="space-y-0.5">
            {chartTracks.slice(0, 8).map((tr, i) => (
              <TrackRow
                key={tr.id}
                track={tr}
                index={i}
                isActive={currentTrack?.id === tr.id}
                isPlaying={isPlaying}
                isLiked={likedIds.has(tr.id)}
                compact={compactRows}
                onPlay={(tItem) => onPlayTrack(tItem, chartTracks)}
                onToggleLike={(id) => onToggleLike(id, tr)}
                onAddToQueue={(id) => onAddToQueue(id, tr)}
                onAddToPlaylist={(id) => onAddToPlaylist(id, tr)}
                onOpenArtist={onOpenArtist}
                onOpenAlbum={onOpenAlbum}
              />
            ))}
          </div>
        </section>
      )}

      {/* Curated Playlists */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
          {t.madeForYou}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {playlists.slice(0, 4).map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onOpenPlaylist(pl.id)}
              className="group flex items-center gap-3.5 p-3 rounded-xl border border-zinc-200 dark:border-white/[0.07] bg-white dark:bg-white/[0.02] hover:bg-zinc-100/80 dark:hover:bg-white/[0.05] text-left transition-colors focus-visible:outline-2 focus-visible:outline-rose-500"
            >
              <Artwork
                src={pl.coverUrl}
                alt={pl.title}
                accentColor={pl.accentColor}
                cropCover={pl.cropCover}
                className="w-14 h-14"
                rounded="lg"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {pl.title}
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums mt-0.5">
                  {pl.trackIds.length} tracks
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
