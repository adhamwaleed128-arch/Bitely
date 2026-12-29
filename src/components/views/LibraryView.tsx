import React, { useRef, useState } from 'react';
import { FolderUp, Plus, Play } from 'lucide-react';
import type { Album, Artist, Playlist, Track } from '../../types/music';
import { Artwork } from '../Artwork';
import { TrackRow } from '../TrackRow';

type LibraryTab = 'playlists' | 'liked' | 'albums' | 'following' | 'local';

interface LibraryViewProps {
  tab: LibraryTab;
  onChangeTab: (tab: LibraryTab) => void;
  playlists: Playlist[];
  likedTracks: Track[];
  savedAlbums: Album[];
  followedArtists: Artist[];
  localTracks: Track[];
  likedIds: Set<string>;
  currentTrack: Track | null;
  isPlaying: boolean;
  compactRows: boolean;
  onPlayTrack: (track: Track, contextQueue?: Track[]) => void;
  onOpenPlaylist: (id: string) => void;
  onOpenAlbum: (id: string) => void;
  onOpenArtist: (id: string) => void;
  onCreatePlaylist: () => void;
  onToggleLike: (trackId: string) => void;
  onAddToQueue: (trackId: string) => void;
  onAddToPlaylist: (trackId: string) => void;
  onImportLocalFiles: (files: FileList | File[]) => void;
  onRemoveLocalTrack: (trackId: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  tab,
  onChangeTab,
  playlists,
  likedTracks,
  savedAlbums,
  followedArtists,
  localTracks,
  likedIds,
  currentTrack,
  isPlaying,
  compactRows,
  onPlayTrack,
  onOpenPlaylist,
  onOpenAlbum,
  onOpenArtist,
  onCreatePlaylist,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onImportLocalFiles,
  onRemoveLocalTrack,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
          Your Library
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] whitespace-nowrap"
          >
            <FolderUp className="w-4 h-4" />
            <span>Add Local Audio</span>
          </button>
          <button
            type="button"
            onClick={onCreatePlaylist}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-medium hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Playlist</span>
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onImportLocalFiles(e.target.files);
              onChangeTab('local');
            }
            e.target.value = '';
          }}
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06] w-fit">
        {([
          { id: 'playlists', label: `Playlists (${playlists.length})` },
          { id: 'liked', label: `Liked Songs (${likedTracks.length})` },
          { id: 'albums', label: `Albums (${savedAlbums.length})` },
          { id: 'following', label: `Following (${followedArtists.length})` },
          { id: 'local', label: `Local Files (${localTracks.length})` },
        ] as const).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onChangeTab(item.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-white text-zinc-950 shadow-xs dark:bg-white/15 dark:text-white'
                : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* PLAYLISTS */}
      {tab === 'playlists' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
          {playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onOpenPlaylist(pl.id)}
              className="group text-left space-y-2.5 focus-visible:outline-2 focus-visible:outline-rose-500 rounded-xl"
            >
              <Artwork
                src={pl.coverUrl}
                alt={pl.title}
                accentColor={pl.accentColor}
                cropCover={pl.cropCover}
                className="w-full aspect-square"
                rounded="xl"
              />
              <div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate group-hover:underline">
                  {pl.title}
                </div>
                <div className="text-xs text-zinc-500 font-mono tabular-nums">
                  {pl.trackIds.length} tracks
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* LIKED */}
      {tab === 'liked' && (
        <div className="space-y-4">
          {likedTracks.length > 0 && (
            <button
              type="button"
              onClick={() => onPlayTrack(likedTracks[0], likedTracks)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-500"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play Liked Songs</span>
            </button>
          )}
          {likedTracks.length === 0 ? (
            <div className="py-16 text-center rounded-xl border border-zinc-200 dark:border-white/[0.07]">
              <p className="text-base font-medium text-zinc-900 dark:text-white">
                No liked tracks yet
              </p>
              <p className="text-sm text-zinc-500 mt-1">
                Tap the heart icon on any track to save it to your collection.
              </p>
            </div>
          ) : (
            <div className="space-y-0.5">
              {likedTracks.map((tr, i) => (
                <TrackRow
                  key={tr.id}
                  track={tr}
                  index={i}
                  isActive={currentTrack?.id === tr.id}
                  isPlaying={isPlaying}
                  isLiked={true}
                  compact={compactRows}
                  onPlay={(x) => onPlayTrack(x, likedTracks)}
                  onToggleLike={onToggleLike}
                  onAddToQueue={onAddToQueue}
                  onAddToPlaylist={onAddToPlaylist}
                  onOpenArtist={onOpenArtist}
                  onOpenAlbum={onOpenAlbum}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* SAVED ALBUMS */}
      {tab === 'albums' && (
        savedAlbums.length === 0 ? (
          <div className="py-16 text-center rounded-xl border border-zinc-200 dark:border-white/[0.07]">
            <p className="text-base font-medium text-zinc-900 dark:text-white">No saved albums yet</p>
            <p className="text-sm text-zinc-500 mt-1">
              Open any album and click the heart button to bookmark it here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
            {savedAlbums.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => onOpenAlbum(a.id)}
                className="group text-left space-y-2.5"
              >
                <Artwork
                  src={a.coverUrl}
                  alt={a.title}
                  accentColor={a.accentColor}
                  cropCover={a.cropCover}
                  className="w-full aspect-square"
                  rounded="xl"
                />
                <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate group-hover:underline">
                  {a.title}
                </div>
                <div className="text-xs text-zinc-500">
                  {a.artistName} · {a.year}
                </div>
              </button>
            ))}
          </div>
        )
      )}

      {/* FOLLOWING */}
      {tab === 'following' && (
        followedArtists.length === 0 ? (
          <div className="py-16 text-center rounded-xl border border-zinc-200 dark:border-white/[0.07]">
            <p className="text-base font-medium text-zinc-900 dark:text-white">Not following any artists yet</p>
            <p className="text-sm text-zinc-500 mt-1">
              Follow artists from their page to keep up with their releases.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {followedArtists.map((ar) => (
              <button
                key={ar.id}
                type="button"
                onClick={() => onOpenArtist(ar.id)}
                className="p-4 rounded-xl border border-zinc-200 dark:border-white/[0.07] hover:bg-zinc-100/70 dark:hover:bg-white/[0.04] text-center space-y-2.5 transition-colors"
              >
                <Artwork
                  src={ar.avatarUrl}
                  alt={ar.name}
                  accentColor={ar.accentColor}
                  className="w-24 h-24 mx-auto"
                  rounded="full"
                />
                <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                  {ar.name}
                </div>
                <div className="text-xs text-zinc-500 truncate">{ar.origin}</div>
              </button>
            ))}
          </div>
        )
      )}

      {/* LOCAL AUDIO FILES */}
      {tab === 'local' && (
        <div className="space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files.length > 0) {
                onImportLocalFiles(e.dataTransfer.files);
              }
            }}
            className={`rounded-xl border border-dashed p-8 text-center transition-colors ${
              dragging
                ? 'border-rose-500 bg-rose-500/5'
                : 'border-zinc-300 dark:border-white/15 bg-white dark:bg-white/[0.02]'
            }`}
          >
            <FolderUp className="w-7 h-7 mx-auto text-zinc-400 mb-3" />
            <p className="text-sm font-medium text-zinc-900 dark:text-white">
              Drop local audio files here
            </p>
            <p className="text-xs text-zinc-500 mt-1 mb-4">
              Supports MP3, WAV, FLAC, OGG, and M4A. Files play straight through Bitely’s 10-band EQ and Vocal Remover locally without uploading.
            </p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-4 py-2 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-medium hover:opacity-90"
            >
              Browse Audio Files
            </button>
          </div>

          {localTracks.length > 0 && (
            <div className="space-y-0.5">
              {localTracks.map((tr, i) => (
                <TrackRow
                  key={tr.id}
                  track={tr}
                  index={i}
                  isActive={currentTrack?.id === tr.id}
                  isPlaying={isPlaying}
                  isLiked={likedIds.has(tr.id)}
                  compact={compactRows}
                  onPlay={(x) => onPlayTrack(x, localTracks)}
                  onToggleLike={onToggleLike}
                  onAddToQueue={onAddToQueue}
                  onAddToPlaylist={onAddToPlaylist}
                  onRemove={onRemoveLocalTrack}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
