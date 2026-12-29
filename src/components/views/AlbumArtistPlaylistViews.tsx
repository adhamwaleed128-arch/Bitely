import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Heart,
  Pencil,
  Play,
  Shuffle,
  Trash2,
} from 'lucide-react';
import type { Album, Artist, Playlist, Track } from '../../types/music';
import {
  exportPlaylistToJSON,
  exportPlaylistToM3U,
  formatTotalDuration,
} from '../../utils/playerLogic';
import { Artwork } from '../Artwork';
import { TrackRow } from '../TrackRow';

function downloadText(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ==================== ALBUM VIEW ==================== */
interface AlbumViewProps {
  album: Album;
  tracks: Track[];
  otherAlbums: Album[];
  isSaved: boolean;
  likedIds: Set<string>;
  currentTrack: Track | null;
  isPlaying: boolean;
  compactRows: boolean;
  onPlayTrack: (track: Track, contextQueue?: Track[]) => void;
  onShufflePlay: (list: Track[]) => void;
  onToggleSaveAlbum: (albumId: string) => void;
  onToggleLike: (trackId: string) => void;
  onAddToQueue: (trackId: string) => void;
  onAddToPlaylist: (trackId: string) => void;
  onOpenArtist: (artistId: string) => void;
  onOpenAlbum: (albumId: string) => void;
  isLoading?: boolean;
}

export const AlbumView: React.FC<AlbumViewProps> = ({
  album,
  tracks,
  otherAlbums,
  isSaved,
  likedIds,
  currentTrack,
  isPlaying,
  compactRows,
  onPlayTrack,
  onShufflePlay,
  onToggleSaveAlbum,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onOpenArtist,
  onOpenAlbum,
  isLoading = false,
}) => {
  const totalSec = tracks.reduce((acc, t) => acc + t.duration, 0);

  return (
    <div className="pb-16">
      <div
        className="px-4 sm:px-8 pt-8 pb-8 border-b border-zinc-200/70 dark:border-white/[0.06]"
        style={{
          background: `radial-gradient(circle at 18% 25%, ${album.accentColor}30 0%, transparent 58%)`,
        }}
      >
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-end gap-6">
          <Artwork
            src={album.coverUrl}
            alt={album.title}
            accentColor={album.accentColor}
            cropCover={album.cropCover}
            className="w-44 h-44 sm:w-52 sm:h-52 shadow-2xl"
            rounded="xl"
          />

          <div className="space-y-3 min-w-0 flex-1">
            <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              {album.type} · {album.genre} · {album.year}
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-zinc-950 dark:text-white text-balance">
              {album.title}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl">
              {album.description}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
              <button
                type="button"
                onClick={() => onOpenArtist(album.artistId)}
                className="font-semibold text-zinc-950 dark:text-white hover:underline"
              >
                {album.artistName}
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{tracks.length} tracks</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatTotalDuration(totalSec)}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => tracks[0] && onPlayTrack(tracks[0], tracks)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-sm font-semibold hover:opacity-90 transition-opacity"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play</span>
              </button>
              <button
                type="button"
                onClick={() => onShufflePlay(tracks)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-white/15 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-white/10 transition-colors"
              >
                <Shuffle className="w-4 h-4" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleSaveAlbum(album.id)}
                aria-label={isSaved ? 'Remove album from library' : 'Save album to library'}
                className={`w-10 h-10 flex items-center justify-center rounded-xl border transition-colors ${
                  isSaved
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                    : 'border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-white/10'
                }`}
              >
                <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 space-y-10">
        {isLoading && tracks.length === 0 ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-14 rounded-lg bg-zinc-200/60 dark:bg-white/[0.04] animate-pulse"
              />
            ))}
          </div>
        ) : tracks.length === 0 ? (
          <div className="py-12 text-center rounded-xl border border-zinc-200 dark:border-white/[0.07] text-sm text-zinc-500">
            No tracks available for this release yet.
          </div>
        ) : (
          <div className="space-y-0.5">
            {tracks.map((tr, i) => (
              <TrackRow
                key={tr.id}
                track={tr}
                index={i}
                showAlbum={false}
                isActive={currentTrack?.id === tr.id}
                isPlaying={isPlaying}
                isLiked={likedIds.has(tr.id)}
                compact={compactRows}
                onPlay={(x) => onPlayTrack(x, tracks)}
                onToggleLike={onToggleLike}
                onAddToQueue={onAddToQueue}
                onAddToPlaylist={onAddToPlaylist}
                onOpenArtist={onOpenArtist}
              />
            ))}
          </div>
        )}

        {otherAlbums.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              More releases
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {otherAlbums.slice(0, 4).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onOpenAlbum(a.id)}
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
                  <div className="text-sm font-medium text-zinc-900 dark:text-white truncate group-hover:underline">
                    {a.title}
                  </div>
                  <div className="text-xs text-zinc-500">
                    {a.artistName} · {a.year}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

/* ==================== ARTIST VIEW ==================== */
interface ArtistViewProps {
  artist: Artist;
  tracks: Track[];
  albums: Album[];
  isFollowing: boolean;
  likedIds: Set<string>;
  currentTrack: Track | null;
  isPlaying: boolean;
  onPlayTrack: (track: Track, contextQueue?: Track[]) => void;
  onToggleFollow: (artistId: string) => void;
  onToggleLike: (trackId: string) => void;
  onAddToQueue: (trackId: string) => void;
  onAddToPlaylist: (trackId: string) => void;
  onOpenAlbum: (albumId: string) => void;
  isLoading?: boolean;
}

export const ArtistView: React.FC<ArtistViewProps> = ({
  artist,
  tracks,
  albums,
  isFollowing,
  likedIds,
  currentTrack,
  isPlaying,
  onPlayTrack,
  onToggleFollow,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onOpenAlbum,
  isLoading = false,
}) => {
  return (
    <div className="pb-16">
      <div
        className="px-4 sm:px-8 pt-10 pb-8 border-b border-zinc-200/70 dark:border-white/[0.06]"
        style={{
          background: `radial-gradient(circle at 20% 30%, ${artist.accentColor}30 0%, transparent 60%)`,
        }}
      >
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-end gap-6">
          <Artwork
            src={artist.avatarUrl}
            alt={artist.name}
            accentColor={artist.accentColor}
            className="w-36 h-36 sm:w-44 sm:h-44 shadow-2xl"
            rounded="full"
          />
          <div className="space-y-2.5 flex-1">
            <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Artist · {artist.origin}
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-zinc-950 dark:text-white">
              {artist.name}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {artist.monthlyListeners}
            </p>
            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => tracks[0] && onPlayTrack(tracks[0], tracks)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-sm font-semibold hover:opacity-90"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleFollow(artist.id)}
                className={`px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
                  isFollowing
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                    : 'border-zinc-300 dark:border-white/15 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-white/10'
                }`}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-8 space-y-10">
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
            Popular
          </h2>
          {isLoading && tracks.length === 0 ? (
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
              {tracks.map((tr, i) => (
                <TrackRow
                  key={tr.id}
                  track={tr}
                  index={i}
                  isActive={currentTrack?.id === tr.id}
                  isPlaying={isPlaying}
                  isLiked={likedIds.has(tr.id)}
                  onPlay={(x) => onPlayTrack(x, tracks)}
                  onToggleLike={onToggleLike}
                  onAddToQueue={onAddToQueue}
                  onAddToPlaylist={onAddToPlaylist}
                  onOpenAlbum={onOpenAlbum}
                />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
            Discography
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {albums.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => onOpenAlbum(a.id)}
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
                <div className="text-sm font-medium text-zinc-900 dark:text-white truncate group-hover:underline">
                  {a.title}
                </div>
                <div className="text-xs text-zinc-500">
                  {a.type} · {a.year}
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="max-w-2xl space-y-2">
          <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
            About
          </h2>
          <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            {artist.bio}
          </p>
        </section>
      </div>
    </div>
  );
};

/* ==================== PLAYLIST VIEW ==================== */
interface PlaylistViewProps {
  playlist: Playlist;
  tracks: Track[];
  likedIds: Set<string>;
  currentTrack: Track | null;
  isPlaying: boolean;
  compactRows: boolean;
  onPlayTrack: (track: Track, contextQueue?: Track[]) => void;
  onShufflePlay: (list: Track[]) => void;
  onEditPlaylist: (pl: Playlist) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onRemoveTrack: (playlistId: string, trackId: string) => void;
  onReorderTrack: (playlistId: string, from: number, to: number) => void;
  onToggleLike: (trackId: string) => void;
  onAddToQueue: (trackId: string) => void;
  onAddToPlaylist: (trackId: string) => void;
  onOpenArtist: (id: string) => void;
  onOpenAlbum: (id: string) => void;
}

export const PlaylistView: React.FC<PlaylistViewProps> = ({
  playlist,
  tracks,
  likedIds,
  currentTrack,
  isPlaying,
  compactRows,
  onPlayTrack,
  onShufflePlay,
  onEditPlaylist,
  onDeletePlaylist,
  onRemoveTrack,
  onReorderTrack,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onOpenArtist,
  onOpenAlbum,
}) => {
  const totalSec = tracks.reduce((acc, t) => acc + t.duration, 0);

  return (
    <div className="pb-16">
      <div
        className="px-4 sm:px-8 pt-8 pb-8 border-b border-zinc-200/70 dark:border-white/[0.06]"
        style={{
          background: `radial-gradient(circle at 15% 25%, ${playlist.accentColor}26 0%, transparent 55%)`,
        }}
      >
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-end gap-6">
          <Artwork
            src={playlist.coverUrl || tracks[0]?.coverUrl || null}
            alt={playlist.title}
            accentColor={playlist.accentColor}
            cropCover={playlist.cropCover || tracks[0]?.cropCover}
            className="w-40 h-40 sm:w-48 sm:h-48 shadow-2xl"
            rounded="xl"
          />

          <div className="space-y-3 min-w-0 flex-1">
            <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              {playlist.isSystem ? 'Curated Playlist' : 'Personal Playlist'}
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-zinc-950 dark:text-white text-balance">
              {playlist.title}
            </h1>
            {playlist.description && (
              <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl">
                {playlist.description}
              </p>
            )}
            <div className="text-xs text-zinc-500 font-mono tabular-nums">
              {tracks.length} tracks · {formatTotalDuration(totalSec)}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => tracks[0] && onPlayTrack(tracks[0], tracks)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-sm font-semibold hover:opacity-90 disabled:opacity-40"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play</span>
              </button>
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onShufflePlay(tracks)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-white/15 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-white/10 disabled:opacity-40"
              >
                <Shuffle className="w-4 h-4" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadText(
                    `${playlist.title}.m3u`,
                    exportPlaylistToM3U(playlist, tracks)
                  )
                }
                aria-label="Export playlist as M3U"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-white/10"
              >
                <Download className="w-3.5 h-3.5" />
                <span>M3U</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadText(
                    `${playlist.title}.json`,
                    exportPlaylistToJSON(playlist, tracks),
                    'application/json'
                  )
                }
                aria-label="Export playlist as JSON"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-white/10"
              >
                <Download className="w-3.5 h-3.5" />
                <span>JSON</span>
              </button>
              {!playlist.isSystem && (
                <>
                  <button
                    type="button"
                    onClick={() => onEditPlaylist(playlist)}
                    aria-label="Edit playlist"
                    className="w-10 h-10 flex items-center justify-center rounded-xl border border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-white/10"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePlaylist(playlist.id)}
                    aria-label="Delete playlist"
                    className="w-10 h-10 flex items-center justify-center rounded-xl border border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-300 hover:text-rose-500 hover:border-rose-500/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-6">
        {tracks.length === 0 ? (
          <div className="py-16 text-center rounded-xl border border-zinc-200 dark:border-white/[0.07]">
            <p className="text-base font-medium text-zinc-900 dark:text-white">
              This playlist is empty
            </p>
            <p className="text-sm text-zinc-500 mt-1">
              Click the + button on any track to add it here.
            </p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {tracks.map((tr, i) => (
              <div key={`${tr.id}-${i}`} className="flex items-center gap-1">
                <div className="flex-1 min-w-0">
                  <TrackRow
                    track={tr}
                    index={i}
                    isActive={currentTrack?.id === tr.id}
                    isPlaying={isPlaying}
                    isLiked={likedIds.has(tr.id)}
                    compact={compactRows}
                    onPlay={(x) => onPlayTrack(x, tracks)}
                    onToggleLike={onToggleLike}
                    onAddToQueue={onAddToQueue}
                    onAddToPlaylist={onAddToPlaylist}
                    onOpenArtist={onOpenArtist}
                    onOpenAlbum={onOpenAlbum}
                    onRemove={!playlist.isSystem ? (tid) => onRemoveTrack(playlist.id, tid) : undefined}
                  />
                </div>
                {!playlist.isSystem && tracks.length > 1 && (
                  <div className="hidden sm:flex flex-col shrink-0">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => onReorderTrack(playlist.id, i, i - 1)}
                      aria-label={`Move ${tr.title} up`}
                      className="w-6 h-4 flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white disabled:opacity-20"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={i === tracks.length - 1}
                      onClick={() => onReorderTrack(playlist.id, i, i + 1)}
                      aria-label={`Move ${tr.title} down`}
                      className="w-6 h-4 flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white disabled:opacity-20"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
