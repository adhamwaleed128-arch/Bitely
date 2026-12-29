import React, { useEffect, useRef } from 'react';
import {
  ChevronDown,
  Download,
  Heart,
  MicOff,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Upload,
} from 'lucide-react';
import type {
  AppSettings,
  LyricsMode,
  LyricsSize,
  RepeatMode,
  Track,
  VisualizerMode,
} from '../types/music';
import { usePlaybackClock } from '../hooks/usePlaybackClock';
import { exportToLrc, getActiveLyricIndex, getWordProgress } from '../utils/lyrics';
import { formatDuration } from '../utils/playerLogic';
import { Artwork } from './Artwork';
import { VisualizerCanvas } from './VisualizerCanvas';

interface FullscreenLyricsProps {
  open: boolean;
  track: Track | null;
  isPlaying: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  isLiked: boolean;
  vocalRemover: boolean;
  settings: AppSettings;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onToggleVocalRemover: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportLrc: (trackId: string, rawLrc: string) => void;
}

const SIZE_CLASSES: Record<LyricsSize, string> = {
  sm: 'text-xl sm:text-2xl leading-snug',
  md: 'text-2xl sm:text-3xl leading-snug',
  lg: 'text-3xl sm:text-4xl leading-tight',
};

export const FullscreenLyrics: React.FC<FullscreenLyricsProps> = React.memo(({
  open,
  track,
  isPlaying,
  shuffle,
  repeat,
  isLiked,
  vocalRemover,
  settings,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onToggleVocalRemover,
  onUpdateSettings,
  onImportLrc,
}) => {
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { currentTime, duration: clockDuration } = usePlaybackClock(open, track?.duration ?? 0);
  const duration = clockDuration > 0 ? clockDuration : track?.duration ?? 0;

  const activeIdx = track && open ? getActiveLyricIndex(track.lyrics, currentTime) : -1;

  useEffect(() => {
    if (!open || !settings.lyricsAutoScroll || activeIdx < 0) return;
    activeLineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [open, activeIdx, settings.lyricsAutoScroll]);

  if (!open || !track) return null;

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const handleExportLrc = () => {
    if (!track.lyrics.length) return;
    const content = exportToLrc(track.lyrics, track.title, track.artistName);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${track.artistName} - ${track.title}.lrc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen synced lyrics player"
      className="fixed inset-0 z-50 flex flex-col bg-[#09090B] text-white overflow-hidden"
    >
      {/* Dynamic ambient backdrop derived from track artwork */}
      <div
        className="absolute inset-0 pointer-events-none transition-colors duration-700"
        style={{
          background: settings.ambientBlur
            ? `radial-gradient(circle at 22% 35%, ${track.accentColor}45 0%, transparent 55%), radial-gradient(circle at 82% 65%, ${track.accentColor}28 0%, transparent 52%), #09090B`
            : '#09090B',
        }}
      />

      {/* Top controls */}
      <div className="relative z-10 h-16 px-5 sm:px-8 flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close fullscreen player"
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-zinc-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
        >
          <ChevronDown className="w-4 h-4" />
          <span>Close</span>
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-400">
          <span>{track.lyricsSource || 'Synced lyrics'}</span>
          <span aria-hidden="true">·</span>
          <span>{track.bpm} BPM</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Lyrics Mode */}
          <div className="flex items-center p-0.5 rounded-lg bg-white/[0.08]">
            {(['word', 'line'] as LyricsMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateSettings({ lyricsMode: mode })}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  settings.lyricsMode === mode
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                {mode === 'word' ? 'Word' : 'Line'}
              </button>
            ))}
          </div>

          {/* Font size */}
          <div className="hidden md:flex items-center p-0.5 rounded-lg bg-white/[0.08]">
            {(['sm', 'md', 'lg'] as LyricsSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onUpdateSettings({ lyricsSize: sz })}
                aria-label={`Lyrics size ${sz}`}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors uppercase ${
                  settings.lyricsSize === sz
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import .lrc file"
            aria-label="Import LRC lyrics file"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Upload className="w-4 h-4" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".lrc,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              file.text().then((txt) => onImportLrc(track.id, txt));
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={handleExportLrc}
            title="Export .lrc"
            aria-label="Export LRC lyrics file"
            className="hidden sm:flex w-8 h-8 items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Split Content */}
      <div className="relative z-10 flex-1 min-h-0 px-5 sm:px-10 lg:px-16 pb-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left: Artwork + controls + visualizer */}
        <div className="lg:col-span-5 flex flex-col items-center lg:items-start justify-center max-w-md w-full mx-auto">
          <div
            className={`w-56 h-56 sm:w-72 sm:h-72 lg:w-80 lg:h-80 transition-transform duration-500 ${
              isPlaying ? 'scale-100' : 'scale-[0.94]'
            }`}
          >
            <Artwork
              src={track.coverUrl}
              alt={track.albumTitle}
              accentColor={track.accentColor}
              cropCover={track.cropCover}
              className="w-full h-full shadow-2xl"
              rounded="xl"
            />
          </div>

          <div className="mt-6 w-full flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight truncate">
                {track.title}
              </h2>
              <p className="text-sm text-zinc-300 mt-1 truncate">
                {track.artistName}
                <span className="mx-1.5 text-zinc-500">·</span>
                <span className="text-zinc-400">{track.albumTitle}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleLike}
              aria-label={isLiked ? 'Unlike track' : 'Like track'}
              className={`w-10 h-10 flex items-center justify-center rounded-full shrink-0 transition-colors ${
                isLiked ? 'text-rose-400 bg-rose-500/15' : 'text-zinc-300 hover:bg-white/10'
              }`}
            >
              <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Visualizer */}
          <div className="mt-4 w-full">
            <VisualizerCanvas
              isPlaying={isPlaying}
              accentColor={track.accentColor}
              mode={settings.visualizerMode}
              className="w-full h-12"
              barCount={36}
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-400">
              <div className="flex items-center gap-2">
                {(['bars', 'wave', 'ambient'] as VisualizerMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdateSettings({ visualizerMode: m })}
                    className={`capitalize transition-colors ${
                      settings.visualizerMode === m ? 'text-white font-medium' : 'hover:text-zinc-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onToggleVocalRemover}
                className={`flex items-center gap-1 transition-colors ${
                  vocalRemover ? 'text-rose-400 font-medium' : 'hover:text-zinc-200'
                }`}
              >
                <MicOff className="w-3 h-3" />
                <span>{vocalRemover ? 'Vocal Cut On' : 'Karaoke'}</span>
              </button>
            </div>
          </div>

          {/* Scrubber */}
          <div className="mt-5 w-full">
            <div className="relative h-4 flex items-center group">
              <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all duration-100"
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
                aria-label="Seek position"
                className="bitely-slider absolute inset-0 w-full opacity-0 group-hover:opacity-100 text-white"
              />
            </div>
            <div className="flex justify-between font-mono text-xs tabular-nums text-zinc-400 mt-1">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Transport */}
          <div className="mt-5 w-full flex items-center justify-center lg:justify-between gap-5">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              className={`w-9 h-9 flex items-center justify-center rounded-full transition-colors ${
                shuffle ? 'text-rose-400' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="w-10 h-10 flex items-center justify-center rounded-full text-zinc-200 hover:bg-white/10 transition-colors"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-14 h-14 flex items-center justify-center rounded-full bg-white text-zinc-950 hover:scale-105 active:scale-95 transition-transform"
            >
              {isPlaying ? (
                <Pause className="w-6 h-6 fill-current" />
              ) : (
                <Play className="w-6 h-6 fill-current translate-x-[1px]" />
              )}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="w-10 h-10 flex items-center justify-center rounded-full text-zinc-200 hover:bg-white/10 transition-colors"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>
            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={`Repeat: ${repeat}`}
              className={`w-9 h-9 flex items-center justify-center rounded-full transition-colors ${
                repeat !== 'off' ? 'text-rose-400' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Right: Word-Synced / Syllable-Synced Lyrics */}
        <div className="lg:col-span-7 h-full min-h-0 flex flex-col">
          <div className="flex items-center justify-between mb-3 shrink-0">
            <span className="text-xs font-medium text-zinc-400">
              Click any line to jump to timestamp
            </span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ lyricsShowTranslation: !settings.lyricsShowTranslation })}
              className={`text-xs transition-colors ${
                settings.lyricsShowTranslation ? 'text-white font-medium' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {settings.lyricsShowTranslation ? 'Hide Translation' : 'Show Translation'}
            </button>
          </div>

          {track.lyrics.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 border border-white/10 rounded-xl p-8">
              <p className="text-lg font-medium text-zinc-200">No synced lyrics yet</p>
              <p className="text-sm text-zinc-400 max-w-sm">
                Import a standard or word-timed `.lrc` file to enable real-time karaoke playback for this track.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-lg bg-white text-zinc-950 text-sm font-medium hover:opacity-90"
              >
                Import .lrc File
              </button>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto pr-2 sm:pr-4 py-12 sm:py-20 space-y-5 sm:space-y-6">
              {track.lyrics.map((line, idx) => {
                const isActive = idx === activeIdx;
                const isPast = activeIdx >= 0 && idx < activeIdx;
                return (
                  <button
                    key={`${track.id}-${idx}-${line.time}`}
                    ref={isActive ? activeLineRef : null}
                    type="button"
                    onClick={() => onSeek(line.time)}
                    className={`block w-full text-left transition-all duration-300 rounded-lg focus-visible:outline-2 focus-visible:outline-white ${
                      isActive
                        ? 'opacity-100 scale-[1.01] origin-left'
                        : isPast
                          ? 'opacity-40 hover:opacity-80'
                          : 'opacity-30 hover:opacity-75'
                    }`}
                  >
                    <div className={`font-display font-bold tracking-tight ${SIZE_CLASSES[settings.lyricsSize]}`}>
                      {settings.lyricsMode === 'word' && isActive && line.words.length > 0 ? (
                        <span className="flex flex-wrap gap-x-[0.26em] gap-y-0.5">
                          {line.words.map((word, wIdx) => {
                            const wp = getWordProgress(word, currentTime);
                            const activeWord = wp > 0 && wp < 1;
                            return (
                              <span
                                key={`${idx}-${wIdx}`}
                                className="relative inline-block transition-transform duration-150"
                                style={{
                                  transform: activeWord ? 'translateY(-1px)' : 'none',
                                  color: wp >= 1 ? '#ffffff' : 'rgba(255,255,255,0.38)',
                                  backgroundImage: activeWord
                                    ? `linear-gradient(90deg, #ffffff ${Math.round(wp * 100)}%, rgba(255,255,255,0.38) ${Math.round(wp * 100)}%)`
                                    : undefined,
                                  WebkitBackgroundClip: activeWord ? 'text' : undefined,
                                  WebkitTextFillColor: activeWord ? 'transparent' : undefined,
                                }}
                              >
                                {word.text}
                              </span>
                            );
                          })}
                        </span>
                      ) : (
                        <span>{line.text}</span>
                      )}
                    </div>

                    {settings.lyricsShowTranslation && line.translation && (
                      <div className={`mt-1 text-sm sm:text-base font-normal ${isActive ? 'text-zinc-200' : 'text-zinc-400'}`}>
                        {line.translation}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

FullscreenLyrics.displayName = 'FullscreenLyrics';
