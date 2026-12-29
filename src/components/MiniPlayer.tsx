import React, { useState, useRef } from 'react';
import { Heart, Maximize2, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import type { Track } from '../types/music';
import { usePlaybackClock } from '../hooks/usePlaybackClock';
import { getActiveLyricIndex } from '../utils/lyrics';
import { Artwork } from './Artwork';

interface MiniPlayerProps {
  track: Track | null;
  isPlaying: boolean;
  isLiked: boolean;
  drawerOpen?: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleLike: () => void;
  onExpand: () => void;
  onClose: () => void;
}

export const MiniPlayer: React.FC<MiniPlayerProps> = React.memo(({
  track,
  isPlaying,
  isLiked,
  drawerOpen = false,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleLike,
  onExpand,
  onClose,
}) => {
  const [pos, setPos] = useState({ x: 24, y: 100 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const { currentTime, duration: clockDuration } = usePlaybackClock(true, track?.duration ?? 0);
  const duration = clockDuration > 0 ? clockDuration : track?.duration ?? 0;

  if (!track) return null;

  const activeIdx = getActiveLyricIndex(track.lyrics, currentTime);
  const currentLine = activeIdx >= 0 ? track.lyrics[activeIdx]?.text : track.artistName;
  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const rightOffset = drawerOpen ? Math.max(pos.x, 354) : pos.x;

  return (
    <div
      data-testid="floating-mini-player"
      className="fixed z-40 w-[300px] rounded-xl border border-zinc-200 dark:border-white/15 bg-white/95 dark:bg-[#141418]/95 backdrop-blur-xl shadow-2xl overflow-hidden select-none transition-[right] duration-200"
      style={{ right: rightOffset, bottom: pos.y }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        dragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          origX: pos.x,
          origY: pos.y,
        };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current) return;
        const dx = dragRef.current.startX - e.clientX;
        const dy = dragRef.current.startY - e.clientY;
        setPos({
          x: Math.max(8, Math.min(window.innerWidth - 310, dragRef.current.origX + dx)),
          y: Math.max(8, Math.min(window.innerHeight - 160, dragRef.current.origY + dy)),
        });
      }}
      onPointerUp={() => {
        dragRef.current = null;
      }}
    >
      <div className="p-3 flex items-center gap-3 cursor-grab active:cursor-grabbing">
        <Artwork
          src={track.coverUrl}
          alt={track.albumTitle}
          accentColor={track.accentColor}
          cropCover={track.cropCover}
          className="w-12 h-12"
          rounded="lg"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-zinc-950 dark:text-white">
            {track.title}
          </div>
          <div className="truncate text-xs text-rose-500 dark:text-rose-400 font-medium">
            {currentLine}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close mini player"
          className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="px-3 pb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={onToggleLike}
          aria-label={isLiked ? 'Unlike' : 'Like'}
          className={`w-8 h-8 flex items-center justify-center rounded-md ${
            isLiked ? 'text-rose-500' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Mini player previous"
            className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/10"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Mini player pause' : 'Mini player play'}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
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
            aria-label="Mini player next"
            className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/10"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>
        </div>

        <button
          type="button"
          onClick={onExpand}
          aria-label="Expand fullscreen player"
          className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      <div className="h-[2px] w-full bg-zinc-200 dark:bg-white/10">
        <div
          className="h-full bg-rose-500 transition-all duration-100"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
});

MiniPlayer.displayName = 'MiniPlayer';
