import React from 'react';
import { Heart, Pause, Play, Plus, ListPlus, Trash2 } from 'lucide-react';
import type { Track } from '../types/music';
import { formatDuration, formatPlays } from '../utils/playerLogic';
import { Artwork } from './Artwork';

interface TrackRowProps {
  track: Track;
  index: number;
  isActive: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  compact?: boolean;
  showAlbum?: boolean;
  showArtwork?: boolean;
  onPlay: (track: Track) => void;
  onToggleLike: (trackId: string) => void;
  onAddToQueue: (trackId: string) => void;
  onAddToPlaylist: (trackId: string) => void;
  onOpenArtist?: (artistId: string) => void;
  onOpenAlbum?: (albumId: string) => void;
  onRemove?: (trackId: string) => void;
}

export const TrackRow: React.FC<TrackRowProps> = React.memo(({
  track,
  index,
  isActive,
  isPlaying,
  isLiked,
  compact = false,
  showAlbum = true,
  showArtwork = true,
  onPlay,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onOpenArtist,
  onOpenAlbum,
  onRemove,
}) => {
  return (
    <div
      className={`group flex items-center gap-3 px-3 rounded-lg transition-colors duration-150 ${
        compact ? 'py-1.5' : 'py-2.5'
      } ${
        isActive
          ? 'bg-zinc-200/70 dark:bg-white/[0.07]'
          : 'hover:bg-zinc-200/50 dark:hover:bg-white/[0.04]'
      }`}
    >
      {/* Index / Play toggle */}
      <button
        type="button"
        onClick={() => onPlay(track)}
        aria-label={isActive && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        className="w-7 h-7 flex items-center justify-center shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-rose-500"
      >
        {isActive && isPlaying ? (
          <>
            <span className="flex items-end gap-[2px] h-3.5 group-hover:hidden" aria-hidden="true">
              <span className="w-[3px] h-full bg-rose-500 rounded-full eq-bar-1" />
              <span className="w-[3px] h-full bg-rose-500 rounded-full eq-bar-2" />
              <span className="w-[3px] h-full bg-rose-500 rounded-full eq-bar-3" />
            </span>
            <Pause className="hidden group-hover:block w-4 h-4 text-zinc-900 dark:text-white fill-current" />
          </>
        ) : (
          <>
            <span
              className={`font-mono text-xs tabular-nums group-hover:hidden ${
                isActive ? 'text-rose-500 font-semibold' : 'text-zinc-500 dark:text-zinc-500'
              }`}
            >
              {index + 1}
            </span>
            <Play className="hidden group-hover:block w-4 h-4 text-zinc-900 dark:text-white fill-current" />
          </>
        )}
      </button>

      {/* Artwork + Title & Artist */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {showArtwork && (
          <Artwork
            src={track.coverUrl}
            alt={track.albumTitle}
            accentColor={track.accentColor}
            cropCover={track.cropCover}
            className={compact ? 'w-8 h-8' : 'w-10 h-10'}
            rounded="md"
          />
        )}
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onPlay(track)}
            className={`block max-w-full text-left truncate text-sm font-medium focus-visible:outline-2 focus-visible:outline-rose-500 ${
              isActive ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-900 dark:text-zinc-100'
            }`}
          >
            {track.title}
          </button>
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 truncate">
            {onOpenArtist && !track.isLocal ? (
              <button
                type="button"
                onClick={() => onOpenArtist(track.artistId)}
                className="hover:underline hover:text-zinc-900 dark:hover:text-zinc-200 truncate"
              >
                {track.artistName}
              </button>
            ) : (
              <span className="truncate">{track.artistName}</span>
            )}
            {track.isLocal && (
              <>
                <span aria-hidden="true">·</span>
                <span>Local</span>
              </>
            )}
            {track.isPreview && (
              <>
                <span aria-hidden="true">·</span>
                <span>Preview</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Album column (hidden on narrow viewports) */}
      {showAlbum && (
        <div className="hidden md:block w-44 min-w-0">
          {onOpenAlbum && !track.isLocal ? (
            <button
              type="button"
              onClick={() => onOpenAlbum(track.albumId)}
              className="block max-w-full text-left truncate text-xs text-zinc-500 dark:text-zinc-400 hover:underline hover:text-zinc-900 dark:hover:text-zinc-200"
            >
              {track.albumTitle}
            </button>
          ) : (
            <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
              {track.albumTitle}
            </span>
          )}
        </div>
      )}

      {/* Plays */}
      <div className="hidden lg:block w-16 text-right font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-500">
        {track.isLocal ? '—' : formatPlays(track.plays)}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onToggleLike(track.id)}
          aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
          className={`w-8 h-8 flex items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${
            isLiked
              ? 'text-rose-500'
              : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
          }`}
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => onAddToQueue(track.id)}
          title="Add to queue"
          aria-label={`Add ${track.title} to queue`}
          className="hidden sm:flex w-8 h-8 items-center justify-center rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-colors focus-visible:outline-2 focus-visible:outline-rose-500"
        >
          <ListPlus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onAddToPlaylist(track.id)}
          title="Add to playlist"
          aria-label={`Add ${track.title} to playlist`}
          className="hidden sm:flex w-8 h-8 items-center justify-center rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-colors focus-visible:outline-2 focus-visible:outline-rose-500"
        >
          <Plus className="w-4 h-4" />
        </button>

        {onRemove && (
          <button
            type="button"
            onClick={() => onRemove(track.id)}
            title="Remove"
            aria-label={`Remove ${track.title}`}
            className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-colors focus-visible:outline-2 focus-visible:outline-rose-500"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}

        <span className="w-11 text-right font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
          {formatDuration(track.duration)}
        </span>
      </div>
    </div>
  );
});

TrackRow.displayName = 'TrackRow';
