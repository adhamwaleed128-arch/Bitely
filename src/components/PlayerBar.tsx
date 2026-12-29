import React, { useState } from 'react';
import {
  Heart,
  ListMusic,
  Maximize2,
  MicOff,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  AlignLeft,
} from 'lucide-react';
import type { RepeatMode, RightDrawerTab, Track } from '../types/music';
import { usePlaybackClock } from '../hooks/usePlaybackClock';
import { formatDuration } from '../utils/playerLogic';
import { Artwork } from './Artwork';

interface PlayerBarProps {
  track: Track | null;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  isLiked: boolean;
  vocalRemover: boolean;
  drawerOpen: boolean;
  drawerTab: RightDrawerTab;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onToggleVocalRemover: () => void;
  onOpenFullscreen: () => void;
  onToggleDrawer: (tab: RightDrawerTab) => void;
  onOpenAlbum: (albumId: string) => void;
  onOpenArtist: (artistId: string) => void;
}

export const PlayerBar: React.FC<PlayerBarProps> = React.memo(({
  track,
  isPlaying,
  volume,
  muted,
  shuffle,
  repeat,
  isLiked,
  vocalRemover,
  drawerOpen,
  drawerTab,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onToggleVocalRemover,
  onOpenFullscreen,
  onToggleDrawer,
  onOpenAlbum,
  onOpenArtist,
}) => {
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const { currentTime, duration: clockDuration } = usePlaybackClock(true, track?.duration ?? 0);
  const duration = clockDuration > 0 ? clockDuration : track?.duration ?? 0;
  const progress = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const volPercent = muted ? 0 : volume * 100;

  return (
    <footer className="relative h-[76px] sm:h-[84px] px-3 sm:px-5 flex items-center justify-between gap-3 border-t border-zinc-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#0D0D10]/95 backdrop-blur-lg shrink-0 z-30">
      {/* Slim mobile top scrubber */}
      <div className="sm:hidden absolute top-0 left-0 right-0 h-[2px] bg-zinc-200 dark:bg-white/10">
        <div
          className="h-full bg-rose-500 transition-all duration-100"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Left: Track info */}
      <div className="flex items-center gap-3 min-w-0 w-[55%] sm:w-[28%]">
        {track ? (
          <>
            <button
              type="button"
              onClick={onOpenFullscreen}
              aria-label="Open fullscreen lyrics player"
              className="relative group shrink-0 rounded-lg overflow-hidden focus-visible:outline-2 focus-visible:outline-rose-500"
            >
              <Artwork
                src={track.coverUrl}
                alt={track.albumTitle}
                accentColor={track.accentColor}
                cropCover={track.cropCover}
                className="w-11 h-11 sm:w-12 sm:h-12"
                rounded="lg"
              />
              <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <Maximize2 className="w-4 h-4 text-white" />
              </span>
            </button>
            <div className="min-w-0 max-w-[200px] sm:max-w-[230px]">
              <button
                type="button"
                onClick={() => (!track.isLocal ? onOpenAlbum(track.albumId) : onOpenFullscreen())}
                className="block max-w-full truncate text-left text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:underline focus-visible:outline-2 focus-visible:outline-rose-500"
              >
                {track.title}
              </button>
              <button
                type="button"
                onClick={() => (!track.isLocal ? onOpenArtist(track.artistId) : undefined)}
                className="block max-w-full truncate text-left text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:underline"
              >
                {track.artistName}
              </button>
            </div>
            <button
              type="button"
              onClick={onToggleLike}
              aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
              className={`hidden sm:flex w-8 h-8 items-center justify-center rounded-md shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${
                isLiked ? 'text-rose-500' : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
            </button>
          </>
        ) : (
          <div className="text-xs text-zinc-500">Select a track to play</div>
        )}
      </div>

      {/* Center: Transport & scrubber */}
      <div className="flex flex-col items-end sm:items-center justify-center gap-1.5 flex-1 max-w-xl">
        <div className="flex items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Toggle shuffle"
            aria-pressed={shuffle}
            className={`hidden sm:flex w-8 h-8 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${
              shuffle
                ? 'text-rose-500'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous track"
            className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-rose-500"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 hover:scale-105 active:scale-95 transition-transform focus-visible:outline-2 focus-visible:outline-rose-500 focus-visible:outline-offset-2"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current translate-x-[1px]" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-rose-500"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={`Repeat mode: ${repeat}`}
            title={`Repeat: ${repeat}`}
            className={`hidden sm:flex w-8 h-8 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${
              repeat !== 'off'
                ? 'text-rose-500'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenFullscreen}
            aria-label="Open synced lyrics"
            className="sm:hidden w-8 h-8 flex items-center justify-center rounded-md text-zinc-600 dark:text-zinc-300"
          >
            <AlignLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Desktop Scrubber */}
        <div className="hidden sm:flex items-center gap-2.5 w-full">
          <span className="w-10 text-right font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
            {formatDuration(hoverTime ?? currentTime)}
          </span>
          <div
            className="relative flex-1 h-4 flex items-center group"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              setHoverTime(ratio * duration);
            }}
            onMouseLeave={() => setHoverTime(null)}
          >
            <div className="w-full h-1 rounded-full bg-zinc-200 dark:bg-white/15 overflow-hidden">
              <div
                className="h-full bg-zinc-900 dark:bg-white group-hover:bg-rose-500 transition-colors"
                style={{ width: `${progress}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, duration)}
              step={0.1}
              value={Math.min(currentTime, Math.max(1, duration))}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek track position"
              className="bitely-slider absolute inset-0 w-full opacity-0 group-hover:opacity-100 text-rose-500"
            />
          </div>
          <span className="w-10 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
            {formatDuration(duration)}
          </span>
        </div>
      </div>

      {/* Right: Lyrics, Karaoke, EQ, Queue, Volume */}
      <div className="hidden sm:flex items-center justify-end gap-1 w-[28%] shrink-0">
        <button
          type="button"
          onClick={onToggleVocalRemover}
          aria-label="Toggle vocal remover karaoke mode"
          aria-pressed={vocalRemover}
          title={vocalRemover ? 'Vocal Remover: On' : 'Vocal Remover: Off'}
          className={`w-8 h-8 flex items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${
            vocalRemover
              ? 'text-rose-500 bg-rose-500/10'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
          }`}
        >
          <MicOff className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenFullscreen}
          aria-label="Open fullscreen lyrics"
          title="Fullscreen Lyrics (L)"
          className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-rose-500"
        >
          <AlignLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onToggleDrawer('eq')}
          aria-label="Open equalizer"
          aria-pressed={drawerOpen && drawerTab === 'eq'}
          title="Equalizer (E)"
          className={`w-8 h-8 flex items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${
            drawerOpen && drawerTab === 'eq'
              ? 'text-rose-500 bg-rose-500/10'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onToggleDrawer('queue')}
          aria-label="Open queue"
          aria-pressed={drawerOpen && drawerTab === 'queue'}
          title="Queue (Q)"
          className={`w-8 h-8 flex items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${
            drawerOpen && drawerTab === 'queue'
              ? 'text-rose-500 bg-rose-500/10'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
          }`}
        >
          <ListMusic className="w-4 h-4" />
        </button>

        <div className="hidden md:flex items-center gap-1.5 ml-1">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute volume' : 'Mute volume'}
            className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            {muted || volume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <div className="relative w-20 h-4 flex items-center group">
            <div className="w-full h-1 rounded-full bg-zinc-200 dark:bg-white/15 overflow-hidden">
              <div
                className="h-full bg-zinc-900 dark:bg-white group-hover:bg-rose-500 transition-colors"
                style={{ width: `${volPercent}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Volume"
              className="bitely-slider absolute inset-0 w-full opacity-0 group-hover:opacity-100 text-rose-500"
            />
          </div>
        </div>
      </div>
    </footer>
  );
});

PlayerBar.displayName = 'PlayerBar';
