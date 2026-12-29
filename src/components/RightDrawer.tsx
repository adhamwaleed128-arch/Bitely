import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  MicOff,
  RotateCcw,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type { RightDrawerTab, Track } from '../types/music';
import {
  EQ_BAND_LABELS,
  EQ_PRESETS,
  formatDuration,
} from '../utils/playerLogic';
import { usePlaybackClock } from '../hooks/usePlaybackClock';
import { getActiveLyricIndex } from '../utils/lyrics';
import { Artwork } from './Artwork';

interface RightDrawerProps {
  open: boolean;
  tab: RightDrawerTab;
  onChangeTab: (tab: RightDrawerTab) => void;
  onClose: () => void;
  currentTrack: Track | null;
  queueTracks: Track[];
  currentQueueIndex: number;
  onPlayQueueIndex: (idx: number) => void;
  onRemoveQueueIndex: (idx: number) => void;
  onMoveQueueItem: (from: number, to: number) => void;
  onClearUpcoming: () => void;
  onShuffleUpcoming: () => void;
  onSeek: (time: number) => void;
  eqGains: number[];
  activeEqPreset: string;
  onChangeEqBand: (idx: number, gain: number) => void;
  onApplyEqPreset: (presetId: string) => void;
  onResetEq: () => void;
  playbackRate: number;
  onChangePlaybackRate: (rate: number) => void;
  vocalRemover: boolean;
  onToggleVocalRemover: () => void;
  normalize: boolean;
  onToggleNormalize: () => void;
}

export const RightDrawer: React.FC<RightDrawerProps> = React.memo(({
  open,
  tab,
  onChangeTab,
  onClose,
  currentTrack,
  queueTracks,
  currentQueueIndex,
  onPlayQueueIndex,
  onRemoveQueueIndex,
  onMoveQueueItem,
  onClearUpcoming,
  onShuffleUpcoming,
  onSeek,
  eqGains,
  activeEqPreset,
  onChangeEqBand,
  onApplyEqPreset,
  onResetEq,
  playbackRate,
  onChangePlaybackRate,
  vocalRemover,
  onToggleVocalRemover,
  normalize,
  onToggleNormalize,
}) => {
  const { currentTime } = usePlaybackClock(open && tab === 'lyrics', currentTrack?.duration ?? 0);

  if (!open) return null;

  const activeLyricIdx =
    tab === 'lyrics' && currentTrack ? getActiveLyricIndex(currentTrack.lyrics, currentTime) : -1;

  // Build smooth SVG EQ frequency response path
  const svgW = 280;
  const svgH = 72;
  const points = eqGains.map((g, i) => {
    const x = (i / (eqGains.length - 1)) * (svgW - 16) + 8;
    const y = svgH / 2 - (g / 12) * (svgH / 2 - 10);
    return { x, y };
  });
  const linePath = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const cx = (prev.x + p.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1]?.x ?? svgW} ${svgH} L ${points[0]?.x ?? 0} ${svgH} Z`;

  return (
    <aside
      aria-label="Audio tools and queue panel"
      className="fixed lg:static inset-y-0 right-0 z-40 w-[330px] max-w-[92vw] flex flex-col border-l border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#0E0E11] shrink-0"
    >
      {/* Header tabs */}
      <div className="h-16 px-4 flex items-center justify-between gap-2 border-b border-zinc-200 dark:border-white/[0.06] shrink-0">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06]">
          {(['queue', 'eq', 'lyrics'] as RightDrawerTab[]).map((tKey) => (
            <button
              key={tKey}
              type="button"
              onClick={() => onChangeTab(tKey)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === tKey
                  ? 'bg-white text-zinc-950 shadow-xs dark:bg-white/15 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {tKey === 'queue' ? 'Queue' : tKey === 'eq' ? 'Equalizer' : 'Lyrics'}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* QUEUE */}
      {tab === 'queue' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="p-4 flex items-center justify-between shrink-0">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {queueTracks.length} in queue
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onShuffleUpcoming}
                aria-label="Shuffle upcoming tracks"
                title="Shuffle upcoming"
                className="px-2 py-1 rounded-md text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 flex items-center gap-1"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                onClick={onClearUpcoming}
                aria-label="Clear upcoming queue"
                title="Clear upcoming"
                className="px-2 py-1 rounded-md text-xs text-zinc-600 dark:text-zinc-300 hover:text-rose-500 hover:bg-zinc-100 dark:hover:bg-white/10"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-6 space-y-1">
            {queueTracks.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-zinc-500">
                Your queue is empty. Play a track or album to fill it up.
              </p>
            ) : (
              queueTracks.map((tr, idx) => {
                const isCurrent = idx === currentQueueIndex;
                return (
                  <div
                    key={`${tr.id}-${idx}`}
                    className={`group flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-colors ${
                      isCurrent
                        ? 'bg-zinc-100 dark:bg-white/[0.08]'
                        : 'hover:bg-zinc-100/70 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayQueueIndex(idx)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <Artwork
                        src={tr.coverUrl}
                        alt={tr.albumTitle}
                        accentColor={tr.accentColor}
                        cropCover={tr.cropCover}
                        className="w-9 h-9"
                        rounded="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`truncate text-sm font-medium ${
                            isCurrent ? 'text-rose-500' : 'text-zinc-900 dark:text-zinc-100'
                          }`}
                        >
                          {tr.title}
                        </div>
                        <div className="truncate text-xs text-zinc-500">{tr.artistName}</div>
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {!isCurrent && (
                        <>
                          <button
                            type="button"
                            onClick={() => onMoveQueueItem(idx, Math.max(0, idx - 1))}
                            disabled={idx === 0}
                            aria-label={`Move ${tr.title} up`}
                            className="w-6 h-6 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-white opacity-0 group-hover:opacity-100 disabled:opacity-20"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveQueueItem(idx, Math.min(queueTracks.length - 1, idx + 1))}
                            disabled={idx === queueTracks.length - 1}
                            aria-label={`Move ${tr.title} down`}
                            className="w-6 h-6 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-white opacity-0 group-hover:opacity-100 disabled:opacity-20"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveQueueIndex(idx)}
                            aria-label={`Remove ${tr.title} from queue`}
                            className="w-6 h-6 flex items-center justify-center rounded text-zinc-400 hover:text-rose-500 opacity-0 group-hover:opacity-100"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                      <span className="font-mono text-[11px] tabular-nums text-zinc-400 ml-1">
                        {formatDuration(tr.duration)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* EQUALIZER */}
      {tab === 'eq' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-semibold text-zinc-950 dark:text-white">
                10-Band Equalizer
              </h3>
              <p className="text-xs text-zinc-500">Live Web Audio DSP curve</p>
            </div>
            <button
              type="button"
              onClick={onResetEq}
              aria-label="Reset equalizer"
              className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          {/* Preset selector */}
          <div className="grid grid-cols-2 gap-1.5">
            {EQ_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyEqPreset(preset.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                  activeEqPreset === preset.id
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-white/10'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* SVG response curve */}
          <div className="rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-white/[0.02] p-2">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-[72px]" aria-hidden="true">
              <line x1="0" y1={svgH / 2} x2={svgW} y2={svgH / 2} stroke="currentColor" className="text-zinc-300 dark:text-white/10" strokeDasharray="3 3" />
              <path d={areaPath} fill="#f43f5e" opacity="0.16" />
              <path d={linePath} fill="none" stroke="#f43f5e" strokeWidth="2.2" strokeLinecap="round" />
              {points.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="3" fill="#f43f5e" />
              ))}
            </svg>
          </div>

          {/* Band sliders */}
          <div className="space-y-2.5">
            {EQ_BAND_LABELS.map((label, idx) => (
              <div key={label} className="flex items-center gap-2.5">
                <span className="w-8 font-mono text-[11px] tabular-nums text-zinc-500">
                  {label}
                </span>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={eqGains[idx] ?? 0}
                  onChange={(e) => onChangeEqBand(idx, Number(e.target.value))}
                  aria-label={`${label} Hz gain`}
                  className="flex-1 accent-rose-500 h-1.5 cursor-pointer"
                />
                <span className="w-10 text-right font-mono text-[11px] tabular-nums text-zinc-600 dark:text-zinc-300">
                  {eqGains[idx] > 0 ? `+${eqGains[idx]}` : eqGains[idx]}dB
                </span>
              </div>
            ))}
          </div>

          {/* Divider */}
          <div className="border-t border-zinc-200 dark:border-white/[0.06] pt-4 space-y-4">
            {/* Speed / Pitch */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="playback-rate-slider" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Playback Speed
                </label>
                <span className="font-mono text-xs tabular-nums text-zinc-500">
                  {playbackRate.toFixed(2)}×
                </span>
              </div>
              <input
                id="playback-rate-slider"
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={playbackRate}
                onChange={(e) => onChangePlaybackRate(Number(e.target.value))}
                className="w-full accent-rose-500 h-1.5 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-zinc-400 mt-1">
                <button type="button" onClick={() => onChangePlaybackRate(0.75)} className="hover:text-zinc-900 dark:hover:text-white">0.75×</button>
                <button type="button" onClick={() => onChangePlaybackRate(1.0)} className="hover:text-zinc-900 dark:hover:text-white">1.0×</button>
                <button type="button" onClick={() => onChangePlaybackRate(1.25)} className="hover:text-zinc-900 dark:hover:text-white">1.25×</button>
                <button type="button" onClick={() => onChangePlaybackRate(1.5)} className="hover:text-zinc-900 dark:hover:text-white">1.5×</button>
              </div>
            </div>

            {/* Vocal Remover / Karaoke */}
            <button
              type="button"
              onClick={onToggleVocalRemover}
              aria-pressed={vocalRemover}
              className="w-full flex items-center justify-between p-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors"
            >
              <div className="flex items-center gap-2.5 text-left">
                <MicOff className={`w-4 h-4 ${vocalRemover ? 'text-rose-500' : 'text-zinc-500'}`} />
                <div>
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    Vocal Remover (Karaoke)
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Attenuates center lead frequencies
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-medium ${vocalRemover ? 'text-rose-500' : 'text-zinc-400'}`}
              >
                {vocalRemover ? 'On' : 'Off'}
              </span>
            </button>

            {/* Volume Normalization */}
            <button
              type="button"
              onClick={onToggleNormalize}
              aria-pressed={normalize}
              className="w-full flex items-center justify-between p-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors"
            >
              <div className="text-left">
                <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                  Volume Normalization
                </div>
                <div className="text-[11px] text-zinc-500">
                  Balances loudness across tracks
                </div>
              </div>
              <span
                className={`text-xs font-medium ${normalize ? 'text-rose-500' : 'text-zinc-400'}`}
              >
                {normalize ? 'On' : 'Off'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* COMPACT SYNCED LYRICS */}
      {tab === 'lyrics' && (
        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-4">
          {!currentTrack || currentTrack.lyrics.length === 0 ? (
            <p className="text-sm text-zinc-500 text-center py-8">
              No synced lyrics available for the current track.
            </p>
          ) : (
            currentTrack.lyrics.map((line, idx) => {
              const isActive = idx === activeLyricIdx;
              return (
                <button
                  key={`${currentTrack.id}-side-${idx}`}
                  type="button"
                  onClick={() => onSeek(line.time)}
                  className={`block w-full text-left font-display text-base font-semibold leading-snug transition-opacity ${
                    isActive
                      ? 'text-zinc-950 dark:text-white opacity-100'
                      : 'text-zinc-500 opacity-50 hover:opacity-85'
                  }`}
                >
                  {line.text}
                </button>
              );
            })
          )}
        </div>
      )}
    </aside>
  );
});

RightDrawer.displayName = 'RightDrawer';
