import React from 'react';
import { Download, RotateCcw } from 'lucide-react';
import type {
  AppSettings,
  LanguageCode,
  LyricsMode,
  LyricsSize,
  ThemeMode,
} from '../../types/music';
import { LANGUAGE_NAMES } from '../../data/i18n';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onResetAll: () => void;
}

const ToggleRow: React.FC<{
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ title, description, checked, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={checked}
    className="w-full flex items-center justify-between gap-4 py-3.5 text-left"
  >
    <div>
      <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{title}</div>
      <div className="text-xs text-zinc-500 mt-0.5">{description}</div>
    </div>
    <span
      className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${
        checked ? 'bg-rose-500' : 'bg-zinc-300 dark:bg-white/15'
      }`}
    >
      <span
        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-4' : ''
        }`}
      />
    </span>
  </button>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdate,
  onExportBackup,
  onResetAll,
}) => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8 pb-16">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
          Settings
        </h1>
        <p className="text-sm text-zinc-500 mt-1">
          Configure audio processing, appearance, synced lyrics, and language preferences.
        </p>
      </div>

      {/* Appearance & Language */}
      <section className="space-y-4 pb-6 border-b border-zinc-200 dark:border-white/[0.07]">
        <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
          Appearance & Language
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4 py-2">
          <div>
            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Theme</div>
            <div className="text-xs text-zinc-500">Choose dark, light, or follow system setting</div>
          </div>
          <div className="flex items-center p-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06]">
            {(['dark', 'light', 'system'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdate({ theme: mode })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                  settings.theme === mode
                    ? 'bg-white text-zinc-950 shadow-xs dark:bg-white/15 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 py-2">
          <div>
            <label htmlFor="lang-select" className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Language
            </label>
            <div className="text-xs text-zinc-500">Interface labels and direction (RTL supported for Arabic)</div>
          </div>
          <select
            id="lang-select"
            value={settings.language}
            onChange={(e) => onUpdate({ language: e.target.value as LanguageCode })}
            className="h-9 px-3 rounded-lg text-sm bg-zinc-100 dark:bg-white/[0.06] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 focus:outline-none focus:border-rose-500"
          >
            {(Object.keys(LANGUAGE_NAMES) as LanguageCode[]).map((code) => (
              <option key={code} value={code} className="bg-white dark:bg-[#141418]">
                {LANGUAGE_NAMES[code]}
              </option>
            ))}
          </select>
        </div>

        <ToggleRow
          title="Dynamic ambient color wash"
          description="Softly tints album pages and fullscreen lyrics using the active cover art"
          checked={settings.ambientBlur}
          onToggle={() => onUpdate({ ambientBlur: !settings.ambientBlur })}
        />
        <ToggleRow
          title="Compact tracklist rows"
          description="Show denser rows across playlists, albums, and home views"
          checked={settings.compactRows}
          onToggle={() => onUpdate({ compactRows: !settings.compactRows })}
        />
      </section>

      {/* Audio & Playback */}
      <section className="space-y-2 pb-6 border-b border-zinc-200 dark:border-white/[0.07]">
        <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white mb-2">
          Audio & Playback
        </h2>

        <div className="py-2 space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="crossfade-range" className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Crossfade
            </label>
            <span className="font-mono text-xs tabular-nums text-zinc-500">
              {settings.crossfade === 0 ? 'Off' : `${settings.crossfade}s`}
            </span>
          </div>
          <input
            id="crossfade-range"
            type="range"
            min={0}
            max={12}
            step={1}
            value={settings.crossfade}
            onChange={(e) => onUpdate({ crossfade: Number(e.target.value) })}
            className="w-full accent-rose-500 h-1.5 cursor-pointer"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 py-2">
          <div>
            <label htmlFor="audio-quality-select" className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Audio Quality
            </label>
            <div className="text-xs text-zinc-500">Preferred playback quality profile</div>
          </div>
          <select
            id="audio-quality-select"
            value={settings.audioQuality}
            onChange={(e) =>
              onUpdate({ audioQuality: e.target.value as AppSettings['audioQuality'] })
            }
            className="h-9 px-3 rounded-lg text-sm bg-zinc-100 dark:bg-white/[0.06] text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 focus:outline-none focus:border-rose-500"
          >
            <option value="Lossless (FLAC)" className="bg-white dark:bg-[#141418]">Lossless (FLAC)</option>
            <option value="High (320 kbps)" className="bg-white dark:bg-[#141418]">High (320 kbps)</option>
            <option value="Balanced (192 kbps)" className="bg-white dark:bg-[#141418]">Balanced (192 kbps)</option>
          </select>
        </div>

        <ToggleRow
          title="Volume normalization"
          description="Keep perceived loudness consistent from track to track"
          checked={settings.volumeNormalization}
          onToggle={() => onUpdate({ volumeNormalization: !settings.volumeNormalization })}
        />
        <ToggleRow
          title="Gapless playback"
          description="Transition smoothly between consecutive album tracks"
          checked={settings.gaplessPlayback}
          onToggle={() => onUpdate({ gaplessPlayback: !settings.gaplessPlayback })}
        />
        <ToggleRow
          title="Autoplay similar music"
          description="Keep playing fresh tracks automatically when the queue finishes"
          checked={settings.autoPlayNext}
          onToggle={() => onUpdate({ autoPlayNext: !settings.autoPlayNext })}
        />
      </section>

      {/* Lyrics */}
      <section className="space-y-3 pb-6 border-b border-zinc-200 dark:border-white/[0.07]">
        <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
          Synced Lyrics
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4 py-1">
          <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Sync mode</span>
          <div className="flex items-center p-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06]">
            {(['word', 'line'] as LyricsMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onUpdate({ lyricsMode: m })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                  settings.lyricsMode === m
                    ? 'bg-white text-zinc-950 shadow-xs dark:bg-white/15 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {m === 'word' ? 'Word-synced' : 'Line-synced'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 py-1">
          <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Lyrics font size</span>
          <div className="flex items-center p-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06]">
            {(['sm', 'md', 'lg'] as LyricsSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onUpdate({ lyricsSize: sz })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium uppercase transition-colors ${
                  settings.lyricsSize === sz
                    ? 'bg-white text-zinc-950 shadow-xs dark:bg-white/15 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        <ToggleRow
          title="Auto-scroll active line"
          description="Keep the current sung line centered inside fullscreen lyrics"
          checked={settings.lyricsAutoScroll}
          onToggle={() => onUpdate({ lyricsAutoScroll: !settings.lyricsAutoScroll })}
        />
        <ToggleRow
          title="Show translations"
          description="Display translated lyric subtitles underneath synced lines when available"
          checked={settings.lyricsShowTranslation}
          onToggle={() => onUpdate({ lyricsShowTranslation: !settings.lyricsShowTranslation })}
        />
      </section>

      {/* Data */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
          Library Data
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-200 dark:border-white/10 text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            <Download className="w-4 h-4" />
            <span>Export Library Backup</span>
          </button>
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-200 dark:border-white/10 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-rose-500 hover:border-rose-500/40"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Local Data</span>
          </button>
        </div>
      </section>
    </div>
  );
};
