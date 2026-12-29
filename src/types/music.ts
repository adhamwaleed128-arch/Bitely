export type Mood = 'Chill' | 'Electronic' | 'Focus' | 'Late Night' | 'Indie' | 'Ambient';

export type GrooveStyle = 'synthwave' | 'lofi' | 'ambient' | 'indie' | 'electronic' | 'piano';

export type RepeatMode = 'off' | 'all' | 'one';

export type ThemeMode = 'dark' | 'light' | 'system';

export type VisualizerMode = 'bars' | 'wave' | 'ambient';

export type LanguageCode = 'en' | 'es' | 'fr' | 'de' | 'ru' | 'ar' | 'ja';

export type LyricsSize = 'sm' | 'md' | 'lg';

export type LyricsMode = 'word' | 'line';

export type RightDrawerTab = 'queue' | 'eq' | 'lyrics';

export interface LyricWord {
  text: string;
  start: number;
  end: number;
}

export interface LyricLine {
  time: number;
  endTime: number;
  text: string;
  translation?: string;
  words: LyricWord[];
}

export interface TrackSynthDNA {
  style: GrooveStyle;
  bpm: number;
  rootMidi: number;
  scale: 'minor' | 'major' | 'dorian' | 'pentatonic';
  chordProgression: number[];
  energy: number;
  warmth: number;
}

export interface Track {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  albumId: string;
  albumTitle: string;
  coverUrl: string | null;
  cropCover?: boolean;
  accentColor: string;
  duration: number;
  year: number;
  genre: string;
  mood: Mood;
  plays: number;
  bpm: number;
  explicit?: boolean;
  isLocal?: boolean;
  isPreview?: boolean;
  source?: 'catalog' | 'local' | 'audius' | 'itunes';
  externalId?: string;
  previewUrl?: string | null;
  audioUrl?: string;
  synth: TrackSynthDNA;
  lyrics: LyricLine[];
  lyricsSource?: string;
}

export interface Album {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  year: number;
  type: 'Album' | 'EP' | 'Single';
  genre: string;
  coverUrl: string | null;
  cropCover?: boolean;
  accentColor: string;
  description: string;
  trackIds: string[];
  trackCount?: number;
  source?: 'catalog' | 'itunes';
}

export interface Artist {
  id: string;
  name: string;
  monthlyListeners: string;
  bio: string;
  origin: string;
  avatarUrl: string | null;
  accentColor: string;
  albumIds: string[];
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  coverUrl: string | null;
  cropCover?: boolean;
  accentColor: string;
  trackIds: string[];
  isSystem?: boolean;
  createdAt: number;
}

export interface EQPreset {
  id: string;
  label: string;
  gains: number[];
}

export interface AppSettings {
  theme: ThemeMode;
  language: LanguageCode;
  crossfade: number;
  volumeNormalization: boolean;
  gaplessPlayback: boolean;
  ambientBlur: boolean;
  compactRows: boolean;
  audioQuality: 'High (320 kbps)' | 'Lossless (FLAC)' | 'Balanced (192 kbps)';
  lyricsAutoScroll: boolean;
  lyricsShowTranslation: boolean;
  lyricsMode: LyricsMode;
  lyricsSize: LyricsSize;
  visualizerMode: VisualizerMode;
  defaultPlaybackRate: number;
  autoPlayNext: boolean;
}

export interface RoomMessage {
  id: string;
  sender: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface RoomState {
  code: string;
  name: string;
  hostName: string;
  listeners: string[];
  queueTrackIds: string[];
  messages: RoomMessage[];
  syncedTrackId: string | null;
  syncedIsPlaying: boolean;
  syncedTime: number;
  updatedAt: number;
}

export type AppView =
  | { type: 'home' }
  | { type: 'search'; query?: string }
  | { type: 'library'; tab?: 'playlists' | 'liked' | 'albums' | 'following' | 'local' }
  | { type: 'album'; id: string }
  | { type: 'artist'; id: string }
  | { type: 'playlist'; id: string }
  | { type: 'import' }
  | { type: 'rooms' }
  | { type: 'settings' };
