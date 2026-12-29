import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Album,
  AppSettings,
  AppView,
  Artist,
  LyricLine,
  Playlist,
  RepeatMode,
  RightDrawerTab,
  RoomState,
  Track,
} from './types/music';
import { ALBUMS, ARTISTS, INITIAL_PLAYLISTS, TRACKS } from './data/catalog';
import { I18N } from './data/i18n';
import { audioEngine } from './audio/AudioEngine';
import {
  fetchDiscover,
  fetchOnlineAlbum,
  fetchOnlineArtist,
  fetchOnlineLyrics,
  resolveFullLengthStream,
  searchOnline,
  type DiscoverResponse,
  type LyricSearchHit,
  type OnlineSearchResponse,
} from './api/musicApi';
import { parseLrc } from './utils/lyrics';
import {
  EQ_PRESETS,
  clampEqGain,
  generateRoomCode,
  getNextIndex,
  getPrevIndex,
  reorderList,
  shuffleKeepingCurrent,
} from './utils/playerLogic';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { PlayerBar } from './components/PlayerBar';
import { RightDrawer } from './components/RightDrawer';
import { FullscreenLyrics } from './components/FullscreenLyrics';
import { MiniPlayer } from './components/MiniPlayer';
import { AddToPlaylistModal, PlaylistFormModal } from './components/Modals';
import { HomeView } from './components/views/HomeView';
import { SearchView } from './components/views/SearchView';
import {
  AlbumView,
  ArtistView,
  PlaylistView,
} from './components/views/AlbumArtistPlaylistViews';
import { LibraryView } from './components/views/LibraryView';
import { ImportView } from './components/views/ImportView';
import { RoomsView } from './components/views/RoomsView';
import { SettingsView } from './components/views/SettingsView';

const STORAGE_KEYS = {
  settings: 'bitely_settings_v1',
  library: 'bitely_library_v1',
  audio: 'bitely_audio_v1',
  username: 'bitely_username_v1',
  onlineCache: 'bitely_online_cache_v1',
};

interface OnlineCacheState {
  tracks: Record<string, Track>;
  albums: Record<string, Album>;
  artists: Record<string, Artist>;
}

function readOnlineCache(): OnlineCacheState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.onlineCache);
    if (!raw) return { tracks: {}, albums: {}, artists: {} };
    const parsed = JSON.parse(raw) as Partial<OnlineCacheState>;
    return {
      tracks: parsed.tracks && typeof parsed.tracks === 'object' ? parsed.tracks : {},
      albums: parsed.albums && typeof parsed.albums === 'object' ? parsed.albums : {},
      artists: parsed.artists && typeof parsed.artists === 'object' ? parsed.artists : {},
    };
  } catch {
    return { tracks: {}, albums: {}, artists: {} };
  }
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  language: 'en',
  crossfade: 4,
  volumeNormalization: true,
  gaplessPlayback: true,
  ambientBlur: true,
  compactRows: false,
  audioQuality: 'Lossless (FLAC)',
  lyricsAutoScroll: true,
  lyricsShowTranslation: false,
  lyricsMode: 'word',
  lyricsSize: 'md',
  visualizerMode: 'bars',
  defaultPlaybackRate: 1.0,
  autoPlayNext: true,
};

interface PersistedLibrary {
  playlists: Playlist[];
  likedTrackIds: string[];
  savedAlbumIds: string[];
  followedArtistIds: string[];
  recentTrackIds: string[];
  customLyricsByTrackId: Record<string, LyricLine[]>;
}

const DEFAULT_LIBRARY: PersistedLibrary = {
  playlists: INITIAL_PLAYLISTS,
  likedTrackIds: ['track-midnight-signal', 'track-velvet-horizon'],
  savedAlbumIds: ['album-midnight-signal'],
  followedArtistIds: ['artist-kaelen'],
  recentTrackIds: [
    'track-midnight-signal',
    'track-glass-atrium',
    'track-velvet-horizon',
    'track-solar-drift',
    'track-analog-rain',
  ],
  customLyricsByTrackId: {},
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() =>
    readStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS)
  );
  const [library, setLibrary] = useState<PersistedLibrary>(() =>
    readStorage(STORAGE_KEYS.library, DEFAULT_LIBRARY)
  );
  const [audioPrefs, setAudioPrefs] = useState(() =>
    readStorage(STORAGE_KEYS.audio, {
      volume: 0.78,
      eqGains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] as number[],
      eqPreset: 'flat',
      playbackRate: 1.0,
      vocalRemover: false,
    })
  );
  const [username, setUsername] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.username) || 'Listener';
    } catch {
      return 'Listener';
    }
  });

  // Local imported audio tracks (session ObjectURLs)
  const [localTracks, setLocalTracks] = useState<Track[]>([]);

  // Live online catalog & discovery state
  const [onlineCache, setOnlineCache] = useState<OnlineCacheState>(readOnlineCache);
  const [discoverData, setDiscoverData] = useState<DiscoverResponse | null>(null);
  const [activeGenre, setActiveGenre] = useState('All');
  const [isDiscoverLoading, setIsDiscoverLoading] = useState(true);
  const [discoverRefreshKey, setDiscoverRefreshKey] = useState(0);
  const [onlineSearchResults, setOnlineSearchResults] = useState<OnlineSearchResponse | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [loadingAlbumId, setLoadingAlbumId] = useState<string | null>(null);
  const [loadingArtistId, setLoadingArtistId] = useState<string | null>(null);

  // Refs to guard async online updates
  const lyricsFetchedRef = useRef<Set<string>>(new Set());
  const resolvedStreamRef = useRef<Map<string, Track | null>>(new Map());
  const currentTrackIdRef = useRef<string | null>(null);
  const hasUserStartedPlaybackRef = useRef(false);

  // Navigation history stack
  const [history, setHistory] = useState<AppView[]>([{ type: 'home' }]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const view = history[historyIdx] || { type: 'home' };

  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [miniPlayerOpen, setMiniPlayerOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<RightDrawerTab>('queue');

  // Modals
  const [plModal, setPlModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    target?: Playlist;
  }>({ open: false, mode: 'create' });
  const [addToPlTrackId, setAddToPlTrackId] = useState<string | null>(null);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Register helpers for online entities
  const registerOnlineTracks = useCallback((items: Track[]) => {
    if (!items.length) return;
    setOnlineCache((prev) => {
      let changed = false;
      const nextTracks = { ...prev.tracks };
      for (const item of items) {
        if (!item?.id) continue;
        const existing = nextTracks[item.id];
        if (!existing) {
          nextTracks[item.id] = item;
          changed = true;
        } else if (
          (!existing.lyrics?.length && item.lyrics?.length) ||
          (!existing.audioUrl && item.audioUrl)
        ) {
          nextTracks[item.id] = {
            ...existing,
            ...item,
            lyrics: item.lyrics?.length ? item.lyrics : existing.lyrics,
            lyricsSource: item.lyrics?.length ? item.lyricsSource : existing.lyricsSource,
          };
          changed = true;
        }
      }
      return changed ? { ...prev, tracks: nextTracks } : prev;
    });
  }, []);

  const registerOnlineAlbums = useCallback((items: Album[]) => {
    if (!items.length) return;
    setOnlineCache((prev) => {
      let changed = false;
      const nextAlbums = { ...prev.albums };
      for (const item of items) {
        if (!item?.id) continue;
        const existing = nextAlbums[item.id];
        if (!existing || (item.trackIds.length > 0 && existing.trackIds.length === 0)) {
          nextAlbums[item.id] = item;
          changed = true;
        }
      }
      return changed ? { ...prev, albums: nextAlbums } : prev;
    });
  }, []);

  const registerOnlineArtists = useCallback((items: Artist[]) => {
    if (!items.length) return;
    setOnlineCache((prev) => {
      let changed = false;
      const nextArtists = { ...prev.artists };
      for (const item of items) {
        if (!item?.id) continue;
        const existing = nextArtists[item.id];
        if (
          !existing ||
          (item.albumIds.length > 0 && existing.albumIds.length === 0) ||
          (!existing.avatarUrl && item.avatarUrl)
        ) {
          nextArtists[item.id] = item;
          changed = true;
        }
      }
      return changed ? { ...prev, artists: nextArtists } : prev;
    });
  }, []);

  // Combined catalog with custom LRC overrides + cached online tracks + local tracks
  const allTracks = useMemo<Track[]>(() => {
    const applyOverride = (tr: Track): Track => {
      const override = library.customLyricsByTrackId[tr.id];
      return override ? { ...tr, lyrics: override, lyricsSource: 'Imported LRC' } : tr;
    };
    const mergedMap = new Map<string, Track>();
    for (const tr of Object.values(onlineCache.tracks)) {
      mergedMap.set(tr.id, applyOverride(tr));
    }
    for (const tr of TRACKS) {
      if (!mergedMap.has(tr.id)) mergedMap.set(tr.id, applyOverride(tr));
    }
    for (const tr of localTracks) {
      mergedMap.set(tr.id, applyOverride(tr));
    }
    return Array.from(mergedMap.values());
  }, [library.customLyricsByTrackId, onlineCache.tracks, localTracks]);

  const allAlbums = useMemo<Album[]>(() => {
    const map = new Map<string, Album>();
    for (const al of Object.values(onlineCache.albums)) map.set(al.id, al);
    for (const al of ALBUMS) {
      if (!map.has(al.id)) map.set(al.id, al);
    }
    return Array.from(map.values());
  }, [onlineCache.albums]);

  const allArtists = useMemo<Artist[]>(() => {
    const map = new Map<string, Artist>();
    for (const ar of Object.values(onlineCache.artists)) map.set(ar.id, ar);
    for (const ar of ARTISTS) {
      if (!map.has(ar.id)) map.set(ar.id, ar);
    }
    return Array.from(map.values());
  }, [onlineCache.artists]);

  const tracksById = useMemo(() => new Map(allTracks.map((t) => [t.id, t])), [allTracks]);
  const albumsById = useMemo(() => new Map(allAlbums.map((a) => [a.id, a])), [allAlbums]);
  const artistsById = useMemo(() => new Map(allArtists.map((a) => [a.id, a])), [allArtists]);
  const likedSet = useMemo(() => new Set(library.likedTrackIds), [library.likedTrackIds]);

  // Playback state (high-frequency currentTime/duration live in refs + isolated leaf hook)
  const [queueIds, setQueueIds] = useState<string[]>(() => TRACKS.map((t) => t.id));
  const [queueIndex, setQueueIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const currentTimeRef = useRef(0);
  const durationRef = useRef(TRACKS[0]?.duration ?? 186);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('all');

  const currentTrack = useMemo(
    () => tracksById.get(queueIds[queueIndex] || '') ?? allTracks[0] ?? null,
    [tracksById, queueIds, queueIndex, allTracks]
  );

  const queueTracks = useMemo(
    () => queueIds.map((id) => tracksById.get(id)).filter((x): x is Track => Boolean(x)),
    [queueIds, tracksById]
  );

  // Listening Room state + real BroadcastChannel sync across browser tabs
  const [room, setRoom] = useState<RoomState | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [historyIdx]);

  const t = I18N[settings.language] || I18N.en;

  // Apply theme & direction
  useEffect(() => {
    const root = document.documentElement;
    const resolveDark = () =>
      settings.theme === 'dark' ||
      (settings.theme === 'system' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    root.classList.toggle('dark', resolveDark());
    root.dir = t.dir;

    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => root.classList.toggle('dark', mq.matches);
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
  }, [settings.theme, t.dir]);

  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  // Debounced persistence so slider drags and rapid updates never block the main thread
  useEffect(() => {
    const tId = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
      } catch {}
    }, 250);
    return () => window.clearTimeout(tId);
  }, [settings]);

  useEffect(() => {
    const tId = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEYS.library, JSON.stringify(library));
      } catch {}
    }, 250);
    return () => window.clearTimeout(tId);
  }, [library]);

  useEffect(() => {
    const tId = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEYS.audio, JSON.stringify(audioPrefs));
      } catch {}
    }, 250);
    return () => window.clearTimeout(tId);
  }, [audioPrefs]);

  useEffect(() => {
    const tId = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEYS.username, username);
      } catch {}
    }, 250);
    return () => window.clearTimeout(tId);
  }, [username]);

  // Persist only referenced online tracks/albums/artists (debounced) so library survives reloads
  useEffect(() => {
    const tId = window.setTimeout(() => {
      try {
        const keptTrackIds = new Set<string>([
          ...library.likedTrackIds,
          ...library.recentTrackIds,
          ...library.playlists.flatMap((p) => p.trackIds),
        ]);
        const tracksToPersist: Record<string, Track> = {};
        for (const id of keptTrackIds) {
          const tr = onlineCache.tracks[id];
          if (tr && !tr.isLocal) {
            tracksToPersist[id] = { ...tr, lyrics: [] };
          }
        }
        const albumsToPersist: Record<string, Album> = {};
        for (const id of library.savedAlbumIds) {
          if (onlineCache.albums[id]) albumsToPersist[id] = onlineCache.albums[id];
        }
        const artistsToPersist: Record<string, Artist> = {};
        for (const id of library.followedArtistIds) {
          if (onlineCache.artists[id]) artistsToPersist[id] = onlineCache.artists[id];
        }
        localStorage.setItem(
          STORAGE_KEYS.onlineCache,
          JSON.stringify({
            tracks: tracksToPersist,
            albums: albumsToPersist,
            artists: artistsToPersist,
          })
        );
      } catch {}
    }, 400);
    return () => window.clearTimeout(tId);
  }, [onlineCache, library.likedTrackIds, library.recentTrackIds, library.playlists, library.savedAlbumIds, library.followedArtistIds]);

  // Fetch live online discovery feed (Audius trending + iTunes global charts & albums)
  useEffect(() => {
    const controller = new AbortController();
    setIsDiscoverLoading(true);
    fetchDiscover(activeGenre, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      if (data) {
        setDiscoverData(data);
        registerOnlineTracks([...data.trendingTracks, ...data.chartTracks]);
        registerOnlineAlbums(data.topAlbums);
        // Seed initial queue with live trending tracks before the user hits play
        if (!hasUserStartedPlaybackRef.current && data.trendingTracks.length > 0 && activeGenre === 'All') {
          setQueueIds(data.trendingTracks.map((tr) => tr.id));
          setQueueIndex(0);
          currentTimeRef.current = 0;
          durationRef.current = data.trendingTracks[0].duration;
          audioEngine.loadTrack(data.trendingTracks[0], false, 0);
        }
      }
      setIsDiscoverLoading(false);
    });
    return () => controller.abort();
  }, [activeGenre, discoverRefreshKey, registerOnlineTracks, registerOnlineAlbums]);

  // Debounced live online search across Audius + iTunes + LRCLIB
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setOnlineSearchResults(null);
      setIsSearching(false);
      return;
    }
    const controller = new AbortController();
    setIsSearching(true);
    const timer = window.setTimeout(() => {
      searchOnline(q, controller.signal).then((res) => {
        if (controller.signal.aborted) return;
        if (res) {
          setOnlineSearchResults(res);
          registerOnlineTracks(res.tracks);
          registerOnlineAlbums(res.albums);
          registerOnlineArtists(res.artists);
        }
        setIsSearching(false);
      });
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, registerOnlineTracks, registerOnlineAlbums, registerOnlineArtists]);

  // Track currentTrack id for safe async updates
  useEffect(() => {
    currentTrackIdRef.current = currentTrack?.id ?? null;
  }, [currentTrack?.id]);

  // Auto-fetch real word-synced / LRC lyrics from LRCLIB for active online or local track
  const activeTrackId = currentTrack?.id ?? null;
  const activeTrackHasLyrics = Boolean(currentTrack?.lyrics && currentTrack.lyrics.length > 0);
  const activeTrackSource = currentTrack?.source;
  const activeTrackRef = useRef<Track | null>(currentTrack);
  activeTrackRef.current = currentTrack;

  useEffect(() => {
    const tr = activeTrackRef.current;
    if (!tr || !activeTrackId) return;
    const isCatalogTrack = !activeTrackSource || activeTrackSource === 'catalog';
    if (isCatalogTrack) return;
    if (library.customLyricsByTrackId[activeTrackId]) return;
    if (activeTrackHasLyrics) return;
    if (lyricsFetchedRef.current.has(activeTrackId)) return;

    lyricsFetchedRef.current.add(activeTrackId);
    const targetId = activeTrackId;
    fetchOnlineLyrics(tr.artistName, tr.title, tr.duration).then((res) => {
      if (!res) return;
      setOnlineCache((prev) => {
        const existing = prev.tracks[targetId] || tr;
        return {
          ...prev,
          tracks: {
            ...prev.tracks,
            [targetId]: {
              ...existing,
              lyrics: res.lines,
              lyricsSource: res.source,
            },
          },
        };
      });
    });
  }, [activeTrackId, activeTrackSource, activeTrackHasLyrics, library.customLyricsByTrackId]);

  // Sync audio engine DSP parameters
  useEffect(() => {
    audioEngine.setVolume(audioPrefs.volume);
    audioEngine.setMuted(muted);
    audioEngine.setEqGains(audioPrefs.eqGains);
    audioEngine.setPlaybackRate(audioPrefs.playbackRate);
    audioEngine.setVocalRemover(audioPrefs.vocalRemover);
    audioEngine.setNormalize(settings.volumeNormalization);
  }, [audioPrefs, muted, settings.volumeNormalization]);

  // Initial load without autoplay
  const initialLoadDone = useRef(false);
  useEffect(() => {
    if (!initialLoadDone.current && currentTrack) {
      initialLoadDone.current = true;
      audioEngine.loadTrack(currentTrack, false, 0);
      durationRef.current = currentTrack.duration;
    }
  }, [currentTrack]);

  // Navigation helpers
  const navigate = useCallback((nextView: AppView) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIdx + 1);
      return [...sliced, nextView];
    });
    setHistoryIdx((idx) => idx + 1);
  }, [historyIdx]);

  const goBack = useCallback(() => {
    setHistoryIdx((idx) => Math.max(0, idx - 1));
  }, []);

  const goForward = useCallback(() => {
    setHistoryIdx((idx) => Math.min(history.length - 1, idx + 1));
  }, [history.length]);

  const pushRecent = useCallback((trackId: string) => {
    setLibrary((prev) => ({
      ...prev,
      recentTrackIds: [trackId, ...prev.recentTrackIds.filter((id) => id !== trackId)].slice(0, 12),
    }));
  }, []);

  const broadcastRoom = useCallback((payload: Record<string, unknown>) => {
    if (!channelRef.current || !room) return;
    channelRef.current.postMessage({ ...payload, roomCode: room.code });
  }, [room]);

  const playTrack = useCallback(
    (track: Track, contextQueue?: Track[], startAt = 0, fromSync = false) => {
      hasUserStartedPlaybackRef.current = true;
      if (track.source === 'audius' || track.source === 'itunes') {
        registerOnlineTracks([track]);
      }
      if (contextQueue && contextQueue.length > 0) {
        const onlineCtx = contextQueue.filter((x) => x.source === 'audius' || x.source === 'itunes');
        if (onlineCtx.length > 0) registerOnlineTracks(onlineCtx);
      }

      const isSame = currentTrack?.id === track.id;
      if (isSame && !contextQueue && startAt === 0 && !fromSync) {
        if (isPlaying) {
          audioEngine.pause();
          setIsPlaying(false);
          broadcastRoom({ type: 'playback', isPlaying: false, trackId: track.id, time: currentTimeRef.current });
        } else {
          audioEngine.play();
          setIsPlaying(true);
          broadcastRoom({ type: 'playback', isPlaying: true, trackId: track.id, time: currentTimeRef.current });
        }
        return;
      }

      if (contextQueue && contextQueue.length > 0) {
        const ids = contextQueue.map((x) => x.id);
        const idx = ids.indexOf(track.id);
        setQueueIds(ids);
        setQueueIndex(idx >= 0 ? idx : 0);
      } else {
        const existingIdx = queueIds.indexOf(track.id);
        if (existingIdx >= 0) {
          setQueueIndex(existingIdx);
        } else {
          setQueueIds((prev) => {
            const next = [...prev];
            next.splice(queueIndex + 1, 0, track.id);
            return next;
          });
          setQueueIndex((idx) => idx + 1);
        }
      }

      // Check cached Audius full-length upgrade if this is an iTunes preview
      const cachedResolved = resolvedStreamRef.current.get(track.id);
      const trackToLoad: Track =
        track.isPreview && cachedResolved?.audioUrl
          ? {
              ...track,
              audioUrl: cachedResolved.audioUrl,
              isPreview: false,
              duration: cachedResolved.duration || track.duration,
            }
          : track;

      audioEngine.loadTrack(trackToLoad, true, startAt);
      setIsPlaying(true);
      currentTimeRef.current = startAt;
      durationRef.current = trackToLoad.duration;
      pushRecent(track.id);

      // In background, attempt to upgrade iTunes 30s preview to a full-length Audius stream
      if (track.source === 'itunes' && track.isPreview && !resolvedStreamRef.current.has(track.id)) {
        const reqTrackId = track.id;
        resolveFullLengthStream(track.artistName, track.title).then((res) => {
          const matched = res?.matched || null;
          resolvedStreamRef.current.set(reqTrackId, matched);
          if (matched?.audioUrl && currentTrackIdRef.current === reqTrackId) {
            const upgraded: Track = {
              ...track,
              audioUrl: matched.audioUrl,
              isPreview: false,
              duration: matched.duration || track.duration,
            };
            registerOnlineTracks([upgraded]);
            const resumeAt = audioEngine.getCurrentTime();
            audioEngine.loadTrack(upgraded, true, resumeAt);
            durationRef.current = upgraded.duration;
            showToast('Upgraded to full-length stream');
          }
        });
      }

      if (!fromSync) {
        broadcastRoom({ type: 'playback', isPlaying: true, trackId: track.id, time: startAt });
      }
    },
    [
      currentTrack,
      isPlaying,
      queueIds,
      queueIndex,
      pushRecent,
      broadcastRoom,
      registerOnlineTracks,
      showToast,
    ]
  );

  const togglePlay = useCallback(() => {
    if (!currentTrack) return;
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
      broadcastRoom({ type: 'playback', isPlaying: false, trackId: currentTrack.id, time: currentTimeRef.current });
    } else {
      hasUserStartedPlaybackRef.current = true;
      audioEngine.play();
      setIsPlaying(true);
      broadcastRoom({ type: 'playback', isPlaying: true, trackId: currentTrack.id, time: currentTimeRef.current });
    }
  }, [currentTrack, isPlaying, broadcastRoom]);

  const handleSeek = useCallback(
    (time: number, fromSync = false) => {
      audioEngine.seek(time);
      currentTimeRef.current = time;
      if (!fromSync && currentTrack) {
        broadcastRoom({ type: 'seek', time, trackId: currentTrack.id });
      }
    },
    [currentTrack, broadcastRoom]
  );

  const playNext = useCallback(
    (isManual = true) => {
      if (queueIds.length === 0) return;
      const nextIdx = getNextIndex(queueIndex, queueIds.length, repeat, isManual);
      if (nextIdx === -1) {
        if (settings.autoPlayNext && allTracks.length > 0) {
          const fallback = allTracks[Math.floor(Math.random() * allTracks.length)];
          playTrack(fallback, allTracks);
        } else {
          setIsPlaying(false);
        }
        return;
      }
      const nextTrack = tracksById.get(queueIds[nextIdx]);
      if (!nextTrack) return;
      setQueueIndex(nextIdx);
      audioEngine.loadTrack(nextTrack, true, 0);
      setIsPlaying(true);
      currentTimeRef.current = 0;
      durationRef.current = nextTrack.duration;
      pushRecent(nextTrack.id);
      broadcastRoom({ type: 'playback', isPlaying: true, trackId: nextTrack.id, time: 0 });
    },
    [queueIds, queueIndex, repeat, settings.autoPlayNext, allTracks, tracksById, playTrack, pushRecent, broadcastRoom]
  );

  const playPrev = useCallback(() => {
    if (currentTimeRef.current > 3.5) {
      handleSeek(0);
      return;
    }
    const prevIdx = getPrevIndex(queueIndex, queueIds.length, repeat);
    const prevTrack = tracksById.get(queueIds[prevIdx]);
    if (!prevTrack) return;
    setQueueIndex(prevIdx);
    audioEngine.loadTrack(prevTrack, true, 0);
    setIsPlaying(true);
    currentTimeRef.current = 0;
    durationRef.current = prevTrack.duration;
    pushRecent(prevTrack.id);
    broadcastRoom({ type: 'playback', isPlaying: true, trackId: prevTrack.id, time: 0 });
  }, [queueIndex, queueIds, repeat, tracksById, handleSeek, pushRecent, broadcastRoom]);

  // Wire audio engine timeupdate (refs only — zero App re-renders!), ended & error events
  const playNextRef = useRef(playNext);
  playNextRef.current = playNext;
  useEffect(() => {
    const offTime = audioEngine.onTimeUpdate((time, dur) => {
      currentTimeRef.current = time;
      if (dur > 0) durationRef.current = dur;
    });
    const offEnd = audioEngine.onEnded(() => {
      playNextRef.current(false);
    });
    const offErr = audioEngine.onError((msg) => {
      setIsPlaying(false);
      showToast(msg);
    });
    return () => {
      offTime();
      offEnd();
      offErr();
    };
  }, [showToast]);

  // Setup stable BroadcastChannel for real multi-tab Listening Rooms using refs
  const roomRef = useRef(room);
  roomRef.current = room;
  const tracksByIdRef = useRef(tracksById);
  tracksByIdRef.current = tracksById;
  const playTrackRef = useRef(playTrack);
  playTrackRef.current = playTrack;
  const handleSeekRef = useRef(handleSeek);
  handleSeekRef.current = handleSeek;

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('bitely_rooms_v1');
    channelRef.current = ch;
    ch.onmessage = (ev) => {
      const data = ev.data;
      const activeRoom = roomRef.current;
      if (!data || !activeRoom || data.roomCode !== activeRoom.code) return;

      if (data.type === 'room_state' && data.room) {
        setRoom(data.room);
      } else if (data.type === 'chat' && data.message) {
        setRoom((prev) =>
          prev
            ? { ...prev, messages: [...prev.messages, data.message] }
            : prev
        );
      } else if (data.type === 'join' && data.username) {
        setRoom((prev) => {
          if (!prev) return prev;
          const listeners = Array.from(new Set([...prev.listeners, data.username]));
          return {
            ...prev,
            listeners,
            messages: [
              ...prev.messages,
              {
                id: `sys-${Date.now()}`,
                sender: 'System',
                text: `${data.username} joined the room`,
                timestamp: Date.now(),
                isSystem: true,
              },
            ],
          };
        });
      } else if (data.type === 'queue_add' && data.trackId) {
        setRoom((prev) =>
          prev ? { ...prev, queueTrackIds: [...prev.queueTrackIds, data.trackId] } : prev
        );
      } else if (data.type === 'playback' && data.trackId) {
        const target = tracksByIdRef.current.get(data.trackId);
        if (target) {
          if (data.isPlaying) {
            playTrackRef.current(target, undefined, data.time ?? 0, true);
          } else {
            audioEngine.pause();
            setIsPlaying(false);
          }
        }
      } else if (data.type === 'seek' && typeof data.time === 'number') {
        handleSeekRef.current(data.time, true);
      }
    };
    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, []);

  // Global keyboard shortcuts (stable — reads refs instead of re-attaching on every tick)
  const togglePlayRef = useRef(togglePlay);
  togglePlayRef.current = togglePlay;
  const drawerTabRef = useRef(drawerTab);
  drawerTabRef.current = drawerTab;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        setFullscreenOpen(false);
        setPlModal((p) => ({ ...p, open: false }));
        setAddToPlTrackId(null);
        return;
      }

      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (typing) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayRef.current();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeekRef.current(Math.min(durationRef.current, currentTimeRef.current + 5));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeekRef.current(Math.max(0, currentTimeRef.current - 5));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAudioPrefs((p) => ({ ...p, volume: Math.min(1, Number((p.volume + 0.05).toFixed(2))) }));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAudioPrefs((p) => ({ ...p, volume: Math.max(0, Number((p.volume - 0.05).toFixed(2))) }));
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'l') {
        setFullscreenOpen((o) => !o);
      } else if (e.key.toLowerCase() === 'q') {
        setDrawerOpen((o) => (o && drawerTabRef.current === 'queue' ? false : true));
        setDrawerTab('queue');
      } else if (e.key.toLowerCase() === 'e') {
        setDrawerOpen((o) => (o && drawerTabRef.current === 'eq' ? false : true));
        setDrawerTab('eq');
      } else if (e.key.toLowerCase() === 's') {
        setShuffle((s) => !s);
      } else if (e.key.toLowerCase() === 'r') {
        setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Actions
  const handleToggleLike = (trackId: string, trackHint?: Track) => {
    if (trackHint && (trackHint.source === 'audius' || trackHint.source === 'itunes')) {
      registerOnlineTracks([trackHint]);
    }
    setLibrary((prev) => {
      const exists = prev.likedTrackIds.includes(trackId);
      const next = exists
        ? prev.likedTrackIds.filter((id) => id !== trackId)
        : [trackId, ...prev.likedTrackIds];
      showToast(exists ? 'Removed from Liked Songs' : 'Saved to Liked Songs');
      return { ...prev, likedTrackIds: next };
    });
  };

  const handleToggleSaveAlbum = (albumId: string) => {
    setLibrary((prev) => {
      const exists = prev.savedAlbumIds.includes(albumId);
      const next = exists
        ? prev.savedAlbumIds.filter((id) => id !== albumId)
        : [albumId, ...prev.savedAlbumIds];
      showToast(exists ? 'Album removed from Library' : 'Album saved to Library');
      return { ...prev, savedAlbumIds: next };
    });
  };

  const handleToggleFollow = (artistId: string) => {
    setLibrary((prev) => {
      const exists = prev.followedArtistIds.includes(artistId);
      const next = exists
        ? prev.followedArtistIds.filter((id) => id !== artistId)
        : [artistId, ...prev.followedArtistIds];
      showToast(exists ? 'Unfollowed artist' : 'Following artist');
      return { ...prev, followedArtistIds: next };
    });
  };

  const handleAddToQueue = (trackId: string, trackHint?: Track) => {
    if (trackHint && (trackHint.source === 'audius' || trackHint.source === 'itunes')) {
      registerOnlineTracks([trackHint]);
    }
    setQueueIds((prev) => [...prev, trackId]);
    const tr = trackHint || tracksById.get(trackId);
    showToast(`Added “${tr?.title || 'track'}” to queue`);
  };

  const handleOpenAlbum = useCallback(
    (albumId: string, albumHint?: Album) => {
      if (albumHint) registerOnlineAlbums([albumHint]);
      navigate({ type: 'album', id: albumId });
      if (albumId.startsWith('itunes-album-')) {
        const existing = albumsById.get(albumId);
        if (!existing || existing.trackIds.length === 0) {
          setLoadingAlbumId(albumId);
          fetchOnlineAlbum(albumId).then((res) => {
            if (res) {
              registerOnlineTracks(res.tracks);
              registerOnlineAlbums([res.album]);
            }
            setLoadingAlbumId((cur) => (cur === albumId ? null : cur));
          });
        }
      }
    },
    [navigate, albumsById, registerOnlineAlbums, registerOnlineTracks]
  );

  const handleOpenArtist = useCallback(
    (artistId: string, artistHint?: Artist) => {
      if (artistHint) registerOnlineArtists([artistHint]);
      navigate({ type: 'artist', id: artistId });
      if (artistId.startsWith('itunes-artist-')) {
        const existing = artistsById.get(artistId);
        if (!existing || existing.albumIds.length === 0) {
          setLoadingArtistId(artistId);
          fetchOnlineArtist(artistId).then((res) => {
            if (res) {
              registerOnlineTracks(res.tracks);
              registerOnlineAlbums(res.albums);
              registerOnlineArtists([res.artist]);
            }
            setLoadingArtistId((cur) => (cur === artistId ? null : cur));
          });
        }
      }
    },
    [navigate, artistsById, registerOnlineArtists, registerOnlineAlbums, registerOnlineTracks]
  );

  const handlePlayLyricHit = useCallback(
    async (hit: LyricSearchHit) => {
      const targetTitle = hit.title.toLowerCase();
      const targetArtist = hit.artistName.toLowerCase();
      const artistToken = targetArtist.split(' ')[0];
      const existing = allTracks.find(
        (tr) =>
          tr.title.toLowerCase().includes(targetTitle) &&
          tr.artistName.toLowerCase().includes(artistToken)
      );
      if (existing) {
        playTrack(existing, undefined, hit.lineTime);
        return;
      }
      showToast(`Loading “${hit.title}”...`);
      const res = await searchOnline(`${hit.artistName} ${hit.title}`);
      if (res?.tracks && res.tracks.length > 0) {
        registerOnlineTracks(res.tracks);
        const bestMatch =
          res.tracks.find(
            (tr) =>
              tr.title.toLowerCase() === targetTitle &&
              tr.artistName.toLowerCase().includes(artistToken)
          ) ||
          res.tracks.find(
            (tr) =>
              tr.title.toLowerCase().includes(targetTitle) &&
              tr.artistName.toLowerCase().includes(artistToken)
          ) ||
          res.tracks.find((tr) => tr.title.toLowerCase().includes(targetTitle)) ||
          res.tracks[0];
        playTrack(bestMatch, res.tracks, hit.lineTime);
      } else {
        showToast('Could not locate playable stream for that lyric match');
      }
    },
    [allTracks, playTrack, registerOnlineTracks, showToast]
  );

  const handleToggleShuffle = () => {
    setShuffle((prev) => {
      const next = !prev;
      if (next && queueIds.length > 1) {
        const shuffled = shuffleKeepingCurrent(queueIds, queueIndex);
        setQueueIds(shuffled);
        setQueueIndex(0);
      }
      return next;
    });
  };

  const handleShufflePlay = (list: Track[]) => {
    if (list.length === 0) return;
    const onlineItems = list.filter((x) => x.source === 'audius' || x.source === 'itunes');
    if (onlineItems.length > 0) registerOnlineTracks(onlineItems);
    const localMap = new Map(list.map((t) => [t.id, t]));
    const ids = shuffleKeepingCurrent(
      list.map((t) => t.id),
      Math.floor(Math.random() * list.length)
    );
    const first = localMap.get(ids[0]) || tracksById.get(ids[0]);
    if (!first) return;
    hasUserStartedPlaybackRef.current = true;
    setShuffle(true);
    setQueueIds(ids);
    setQueueIndex(0);
    audioEngine.loadTrack(first, true, 0);
    setIsPlaying(true);
    currentTimeRef.current = 0;
    durationRef.current = first.duration;
    pushRecent(first.id);
  };

  const handlePlayWave = (freshness: 'all' | 'favorites' | 'discovery') => {
    const onlinePool = [
      ...(discoverData?.trendingTracks || []),
      ...(discoverData?.chartTracks || []),
    ];
    let pool = onlinePool.length > 0 ? onlinePool : allTracks;
    if (freshness === 'favorites') {
      const favs = allTracks.filter((tr) => likedSet.has(tr.id));
      if (favs.length > 0) pool = favs;
    } else if (freshness === 'discovery') {
      const fresh = pool.filter((tr) => !library.recentTrackIds.includes(tr.id));
      if (fresh.length > 0) pool = fresh;
    }
    if (pool.length === 0) pool = allTracks;
    handleShufflePlay(pool);
  };

  const handleCreateOrEditPlaylist = (title: string, description: string) => {
    if (plModal.mode === 'edit' && plModal.target) {
      setLibrary((prev) => ({
        ...prev,
        playlists: prev.playlists.map((p) =>
          p.id === plModal.target!.id ? { ...p, title, description } : p
        ),
      }));
      showToast('Playlist updated');
    } else {
      const newPl: Playlist = {
        id: `pl-${Date.now()}`,
        title,
        description,
        coverUrl: null,
        accentColor: '#f43f5e',
        trackIds: [],
        isSystem: false,
        createdAt: Date.now(),
      };
      setLibrary((prev) => ({ ...prev, playlists: [newPl, ...prev.playlists] }));
      navigate({ type: 'playlist', id: newPl.id });
      showToast(`Created playlist “${title}”`);
    }
  };

  const handleDeletePlaylist = (playlistId: string) => {
    setLibrary((prev) => ({
      ...prev,
      playlists: prev.playlists.filter((p) => p.id !== playlistId),
    }));
    navigate({ type: 'library', tab: 'playlists' });
    showToast('Playlist deleted');
  };

  const handleToggleTrackInPlaylist = (playlistId: string, trackId: string) => {
    setLibrary((prev) => ({
      ...prev,
      playlists: prev.playlists.map((p) => {
        if (p.id !== playlistId) return p;
        const has = p.trackIds.includes(trackId);
        showToast(has ? `Removed from “${p.title}”` : `Added to “${p.title}”`);
        return {
          ...p,
          trackIds: has ? p.trackIds.filter((id) => id !== trackId) : [...p.trackIds, trackId],
          coverUrl: p.coverUrl || tracksById.get(trackId)?.coverUrl || null,
        };
      }),
    }));
  };

  const handleImportLocalFiles = (files: FileList | File[]) => {
    const arr = Array.from(files).filter(
      (f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac)$/i.test(f.name)
    );
    if (arr.length === 0) {
      showToast('No supported audio files found');
      return;
    }

    arr.forEach((file) => {
      const url = URL.createObjectURL(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '');
      const parts = cleanName.split(' - ');
      const artistName = parts.length >= 2 ? parts[0].trim() : 'Local Artist';
      const title = parts.length >= 2 ? parts.slice(1).join(' - ').trim() : cleanName;
      const trackId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const tempAudio = new Audio(url);
      tempAudio.addEventListener('loadedmetadata', () => {
        const dur = Number.isFinite(tempAudio.duration) ? tempAudio.duration : 180;
        setLocalTracks((prev) =>
          prev.map((tr) => (tr.id === trackId ? { ...tr, duration: dur } : tr))
        );
      });

      const newTrack: Track = {
        id: trackId,
        title,
        artistId: 'local',
        artistName,
        albumId: 'local',
        albumTitle: 'Local Files',
        coverUrl: null,
        accentColor: '#f43f5e',
        duration: 180,
        year: new Date().getFullYear(),
        genre: 'Local Audio',
        mood: 'Chill',
        plays: 0,
        bpm: 100,
        isLocal: true,
        audioUrl: url,
        synth: {
          style: 'ambient',
          bpm: 100,
          rootMidi: 57,
          scale: 'minor',
          chordProgression: [0, 3, 5, 4],
          energy: 0.5,
          warmth: 0.7,
        },
        lyrics: [],
      };
      setLocalTracks((prev) => [newTrack, ...prev]);
    });
    showToast(`Added ${arr.length} local audio file${arr.length > 1 ? 's' : ''}`);
  };

  const handleImportLrc = (trackId: string, raw: string) => {
    const parsed = parseLrc(raw, durationRef.current);
    if (parsed.length === 0) {
      showToast('Could not parse timestamps from LRC file');
      return;
    }
    setLibrary((prev) => ({
      ...prev,
      customLyricsByTrackId: { ...prev.customLyricsByTrackId, [trackId]: parsed },
    }));
    showToast(`Loaded ${parsed.length} synced lyric lines`);
  };

  const handleToggleDrawer = (tab: RightDrawerTab) => {
    if (drawerOpen && drawerTab === tab) {
      setDrawerOpen(false);
    } else {
      setDrawerTab(tab);
      setDrawerOpen(true);
    }
  };

  const handleCreateRoom = (name: string) => {
    const code = generateRoomCode();
    const newRoom: RoomState = {
      code,
      name,
      hostName: username || 'Listener',
      listeners: [username || 'Listener'],
      queueTrackIds: currentTrack ? [currentTrack.id] : [],
      messages: [
        {
          id: `sys-${Date.now()}`,
          sender: 'System',
          text: `Room ${code} created. Open another tab and join this code to listen in sync.`,
          timestamp: Date.now(),
          isSystem: true,
        },
      ],
      syncedTrackId: currentTrack?.id ?? null,
      syncedIsPlaying: isPlaying,
      syncedTime: currentTimeRef.current,
      updatedAt: Date.now(),
    };
    setRoom(newRoom);
    showToast(`Created room ${code}`);
  };

  const handleJoinRoom = (code: string) => {
    const joined: RoomState = {
      code,
      name: `Room ${code}`,
      hostName: 'Host',
      listeners: [username || 'Listener'],
      queueTrackIds: currentTrack ? [currentTrack.id] : [],
      messages: [
        {
          id: `sys-${Date.now()}`,
          sender: 'System',
          text: `Joined room ${code}. Playback sync is active across open tabs.`,
          timestamp: Date.now(),
          isSystem: true,
        },
      ],
      syncedTrackId: currentTrack?.id ?? null,
      syncedIsPlaying: isPlaying,
      syncedTime: currentTimeRef.current,
      updatedAt: Date.now(),
    };
    setRoom(joined);
    setTimeout(() => {
      channelRef.current?.postMessage({ type: 'join', roomCode: code, username: username || 'Listener' });
    }, 60);
    showToast(`Joined room ${code}`);
  };

  const handleExportBackup = () => {
    const data = JSON.stringify({ settings, library, audioPrefs }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bitely-library-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported library backup');
  };

  const handleResetAll = () => {
    localStorage.removeItem(STORAGE_KEYS.settings);
    localStorage.removeItem(STORAGE_KEYS.library);
    localStorage.removeItem(STORAGE_KEYS.audio);
    setSettings(DEFAULT_SETTINGS);
    setLibrary(DEFAULT_LIBRARY);
    setAudioPrefs({
      volume: 0.78,
      eqGains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      eqPreset: 'flat',
      playbackRate: 1.0,
      vocalRemover: false,
    });
    showToast('Library reset to defaults');
  };

  // Render active view
  const renderView = () => {
    const trendingTracks =
      discoverData && discoverData.trendingTracks.length > 0
        ? discoverData.trendingTracks
        : TRACKS.slice(0, 8);
    const chartTracks = discoverData?.chartTracks || [];
    const topAlbums =
      discoverData && discoverData.topAlbums.length > 0
        ? discoverData.topAlbums
        : ALBUMS;
    const recentTracks = library.recentTrackIds
      .map((id) => tracksById.get(id))
      .filter((x): x is Track => Boolean(x));

    switch (view.type) {
      case 'home':
        return (
          <HomeView
            trendingTracks={trendingTracks}
            chartTracks={chartTracks}
            topAlbums={topAlbums}
            playlists={library.playlists}
            recentTracks={recentTracks}
            likedIds={likedSet}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            compactRows={settings.compactRows}
            isLoading={isDiscoverLoading}
            activeGenre={activeGenre}
            onSelectGenre={setActiveGenre}
            onRefresh={() => setDiscoverRefreshKey((k) => k + 1)}
            t={t}
            onPlayTrack={playTrack}
            onPlayWave={handlePlayWave}
            onOpenAlbum={handleOpenAlbum}
            onOpenArtist={handleOpenArtist}
            onOpenPlaylist={(id) => navigate({ type: 'playlist', id })}
            onToggleLike={handleToggleLike}
            onAddToQueue={handleAddToQueue}
            onAddToPlaylist={(id, hint) => {
              if (hint) registerOnlineTracks([hint]);
              setAddToPlTrackId(id);
            }}
          />
        );
      case 'search':
        return (
          <SearchView
            query={searchQuery}
            onQueryChange={setSearchQuery}
            onlineResults={onlineSearchResults}
            isSearching={isSearching}
            tracks={allTracks}
            albums={allAlbums}
            artists={allArtists}
            playlists={library.playlists}
            likedIds={likedSet}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onPlayTrack={(tr, ctx, start) => playTrack(tr, ctx, start)}
            onPlayLyricHit={handlePlayLyricHit}
            onOpenAlbum={handleOpenAlbum}
            onOpenArtist={handleOpenArtist}
            onOpenPlaylist={(id) => navigate({ type: 'playlist', id })}
            onToggleLike={handleToggleLike}
            onAddToQueue={handleAddToQueue}
            onAddToPlaylist={(id, hint) => {
              if (hint) registerOnlineTracks([hint]);
              setAddToPlTrackId(id);
            }}
          />
        );
      case 'album': {
        const album = albumsById.get(view.id) || allAlbums[0] || ALBUMS[0];
        const albumTracks =
          album.trackIds.length > 0
            ? album.trackIds
                .map((id) => tracksById.get(id))
                .filter((x): x is Track => Boolean(x))
            : allTracks.filter((tr) => tr.albumId === album.id);
        return (
          <AlbumView
            album={album}
            tracks={albumTracks}
            otherAlbums={allAlbums.filter((a) => a.id !== album.id)}
            isSaved={library.savedAlbumIds.includes(album.id)}
            likedIds={likedSet}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            compactRows={settings.compactRows}
            isLoading={loadingAlbumId === album.id}
            onPlayTrack={playTrack}
            onShufflePlay={handleShufflePlay}
            onToggleSaveAlbum={handleToggleSaveAlbum}
            onToggleLike={handleToggleLike}
            onAddToQueue={handleAddToQueue}
            onAddToPlaylist={(id) => setAddToPlTrackId(id)}
            onOpenArtist={handleOpenArtist}
            onOpenAlbum={handleOpenAlbum}
          />
        );
      }
      case 'artist': {
        const artist = artistsById.get(view.id) || allArtists[0] || ARTISTS[0];
        const artistTracks = allTracks.filter(
          (tr) =>
            tr.artistId === artist.id ||
            tr.artistName.toLowerCase() === artist.name.toLowerCase()
        );
        const artistAlbums = allAlbums.filter(
          (a) =>
            a.artistId === artist.id ||
            artist.albumIds.includes(a.id)
        );
        return (
          <ArtistView
            artist={artist}
            tracks={artistTracks}
            albums={artistAlbums}
            isFollowing={library.followedArtistIds.includes(artist.id)}
            likedIds={likedSet}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            isLoading={loadingArtistId === artist.id}
            onPlayTrack={playTrack}
            onToggleFollow={handleToggleFollow}
            onToggleLike={handleToggleLike}
            onAddToQueue={handleAddToQueue}
            onAddToPlaylist={(id) => setAddToPlTrackId(id)}
            onOpenAlbum={handleOpenAlbum}
          />
        );
      }
      case 'playlist': {
        const pl = library.playlists.find((p) => p.id === view.id) || library.playlists[0];
        if (!pl) return null;
        const plTracks = pl.trackIds
          .map((id) => tracksById.get(id))
          .filter((x): x is Track => Boolean(x));
        return (
          <PlaylistView
            playlist={pl}
            tracks={plTracks}
            likedIds={likedSet}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            compactRows={settings.compactRows}
            onPlayTrack={playTrack}
            onShufflePlay={handleShufflePlay}
            onEditPlaylist={(target) => setPlModal({ open: true, mode: 'edit', target })}
            onDeletePlaylist={handleDeletePlaylist}
            onRemoveTrack={(pid, tid) => handleToggleTrackInPlaylist(pid, tid)}
            onReorderTrack={(pid, from, to) =>
              setLibrary((prev) => ({
                ...prev,
                playlists: prev.playlists.map((item) =>
                  item.id === pid ? { ...item, trackIds: reorderList(item.trackIds, from, to) } : item
                ),
              }))
            }
            onToggleLike={handleToggleLike}
            onAddToQueue={handleAddToQueue}
            onAddToPlaylist={(id) => setAddToPlTrackId(id)}
            onOpenArtist={handleOpenArtist}
            onOpenAlbum={handleOpenAlbum}
          />
        );
      }
      case 'library': {
        const likedTracks = library.likedTrackIds
          .map((id) => tracksById.get(id))
          .filter((x): x is Track => Boolean(x));
        const savedAlbums = library.savedAlbumIds
          .map((id) => albumsById.get(id))
          .filter((x): x is Album => Boolean(x));
        const followedArtists = library.followedArtistIds
          .map((id) => artistsById.get(id))
          .filter((x): x is Artist => Boolean(x));
        return (
          <LibraryView
            tab={view.tab || 'playlists'}
            onChangeTab={(nextTab) => navigate({ type: 'library', tab: nextTab })}
            playlists={library.playlists}
            likedTracks={likedTracks}
            savedAlbums={savedAlbums}
            followedArtists={followedArtists}
            localTracks={localTracks}
            likedIds={likedSet}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            compactRows={settings.compactRows}
            onPlayTrack={playTrack}
            onOpenPlaylist={(id) => navigate({ type: 'playlist', id })}
            onOpenAlbum={handleOpenAlbum}
            onOpenArtist={handleOpenArtist}
            onCreatePlaylist={() => setPlModal({ open: true, mode: 'create' })}
            onToggleLike={handleToggleLike}
            onAddToQueue={handleAddToQueue}
            onAddToPlaylist={(id) => setAddToPlTrackId(id)}
            onImportLocalFiles={handleImportLocalFiles}
            onRemoveLocalTrack={(tid) =>
              setLocalTracks((prev) => prev.filter((x) => x.id !== tid))
            }
          />
        );
      }
      case 'import':
        return (
          <ImportView
            catalog={allTracks}
            onRegisterOnlineTracks={registerOnlineTracks}
            onCreateImportedPlaylist={(name, trackIds, source) => {
              const newPl: Playlist = {
                id: `pl-${Date.now()}`,
                title: name,
                description: `Imported from ${source}`,
                coverUrl: tracksById.get(trackIds[0])?.coverUrl || null,
                cropCover: tracksById.get(trackIds[0])?.cropCover,
                accentColor: tracksById.get(trackIds[0])?.accentColor || '#f43f5e',
                trackIds,
                isSystem: false,
                createdAt: Date.now(),
              };
              setLibrary((prev) => ({ ...prev, playlists: [newPl, ...prev.playlists] }));
              navigate({ type: 'playlist', id: newPl.id });
              showToast(`Created “${name}” (${trackIds.length} tracks)`);
            }}
          />
        );
      case 'rooms':
        return (
          <RoomsView
            room={room}
            username={username}
            onUsernameChange={setUsername}
            catalog={allTracks}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onLeaveRoom={() => setRoom(null)}
            onSendMessage={(text) => {
              if (!room) return;
              const msg = {
                id: `m-${Date.now()}`,
                sender: username || 'Listener',
                text,
                timestamp: Date.now(),
              };
              setRoom((prev) =>
                prev ? { ...prev, messages: [...prev.messages, msg] } : prev
              );
              broadcastRoom({ type: 'chat', message: msg });
            }}
            onAddTrackToRoomQueue={(trackId) => {
              if (!room) return;
              setRoom((prev) =>
                prev ? { ...prev, queueTrackIds: [...prev.queueTrackIds, trackId] } : prev
              );
              broadcastRoom({ type: 'queue_add', trackId });
            }}
            onPlayRoomTrack={(tr) => playTrack(tr)}
          />
        );
      case 'settings':
        return (
          <SettingsView
            settings={settings}
            onUpdate={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            onExportBackup={handleExportBackup}
            onResetAll={handleResetAll}
          />
        );
    }
  };

  const addToPlTrack = addToPlTrackId ? tracksById.get(addToPlTrackId) : null;

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-zinc-50 text-zinc-900 dark:bg-[#09090B] dark:text-zinc-100">
      {/* Main workspace row */}
      <div className="flex-1 min-h-0 flex">
        <Sidebar
          view={view}
          playlists={library.playlists}
          likedCount={library.likedTrackIds.length}
          localCount={localTracks.length}
          t={t}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onNavigate={navigate}
          onCreatePlaylist={() => setPlModal({ open: true, mode: 'create' })}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <TopBar
            searchQuery={searchQuery}
            onSearchChange={(q) => {
              setSearchQuery(q);
              if (q.trim() && view.type !== 'search') {
                navigate({ type: 'search', query: q });
              }
            }}
            onSearchSubmit={() => navigate({ type: 'search', query: searchQuery })}
            canGoBack={historyIdx > 0}
            canGoForward={historyIdx < history.length - 1}
            onBack={goBack}
            onForward={goForward}
            isDark={isDark}
            onToggleTheme={() =>
              setSettings((prev) => ({
                ...prev,
                theme: isDark ? 'light' : 'dark',
              }))
            }
            miniPlayerOpen={miniPlayerOpen}
            onToggleMiniPlayer={() => setMiniPlayerOpen((o) => !o)}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            searchInputRef={searchInputRef}
            t={t}
          />

          <main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto">{renderView()}</main>
        </div>

        <RightDrawer
          open={drawerOpen}
          tab={drawerTab}
          onChangeTab={setDrawerTab}
          onClose={() => setDrawerOpen(false)}
          currentTrack={currentTrack}
          queueTracks={queueTracks}
          currentQueueIndex={queueIndex}
          onPlayQueueIndex={(idx) => {
            const target = queueTracks[idx];
            if (!target) return;
            hasUserStartedPlaybackRef.current = true;
            setQueueIndex(idx);
            audioEngine.loadTrack(target, true, 0);
            setIsPlaying(true);
            currentTimeRef.current = 0;
            durationRef.current = target.duration;
            pushRecent(target.id);
          }}
          onRemoveQueueIndex={(idx) => {
            setQueueIds((prev) => prev.filter((_, i) => i !== idx));
            if (idx < queueIndex) setQueueIndex((i) => Math.max(0, i - 1));
          }}
          onMoveQueueItem={(from, to) => {
            setQueueIds((prev) => reorderList(prev, from, to));
            if (from === queueIndex) setQueueIndex(to);
          }}
          onClearUpcoming={() => {
            if (!currentTrack) return;
            setQueueIds([currentTrack.id]);
            setQueueIndex(0);
          }}
          onShuffleUpcoming={() => {
            setQueueIds((prev) => shuffleKeepingCurrent(prev, queueIndex));
            setQueueIndex(0);
          }}
          onSeek={(sec) => handleSeek(sec)}
          eqGains={audioPrefs.eqGains}
          activeEqPreset={audioPrefs.eqPreset}
          onChangeEqBand={(idx, gain) =>
            setAudioPrefs((prev) => {
              const nextGains = [...prev.eqGains];
              nextGains[idx] = clampEqGain(gain);
              return { ...prev, eqGains: nextGains, eqPreset: 'custom' };
            })
          }
          onApplyEqPreset={(presetId) => {
            const preset = EQ_PRESETS.find((p) => p.id === presetId);
            if (!preset) return;
            setAudioPrefs((prev) => ({
              ...prev,
              eqGains: [...preset.gains],
              eqPreset: preset.id,
            }));
          }}
          onResetEq={() =>
            setAudioPrefs((prev) => ({
              ...prev,
              eqGains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
              eqPreset: 'flat',
            }))
          }
          playbackRate={audioPrefs.playbackRate}
          onChangePlaybackRate={(rate) =>
            setAudioPrefs((prev) => ({ ...prev, playbackRate: rate }))
          }
          vocalRemover={audioPrefs.vocalRemover}
          onToggleVocalRemover={() =>
            setAudioPrefs((prev) => {
              showToast(!prev.vocalRemover ? 'Vocal Remover enabled' : 'Vocal Remover off');
              return { ...prev, vocalRemover: !prev.vocalRemover };
            })
          }
          normalize={settings.volumeNormalization}
          onToggleNormalize={() =>
            setSettings((prev) => ({
              ...prev,
              volumeNormalization: !prev.volumeNormalization,
            }))
          }
        />
      </div>

      {/* Persistent bottom player */}
      <PlayerBar
        track={currentTrack}
        isPlaying={isPlaying}
        volume={audioPrefs.volume}
        muted={muted}
        shuffle={shuffle}
        repeat={repeat}
        isLiked={currentTrack ? likedSet.has(currentTrack.id) : false}
        vocalRemover={audioPrefs.vocalRemover}
        drawerOpen={drawerOpen}
        drawerTab={drawerTab}
        onTogglePlay={togglePlay}
        onPrev={playPrev}
        onNext={() => playNext(true)}
        onSeek={(sec) => handleSeek(sec)}
        onVolumeChange={(v) => {
          setMuted(false);
          setAudioPrefs((prev) => ({ ...prev, volume: v }));
        }}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleShuffle={handleToggleShuffle}
        onCycleRepeat={() =>
          setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
        }
        onToggleLike={() => currentTrack && handleToggleLike(currentTrack.id, currentTrack)}
        onToggleVocalRemover={() =>
          setAudioPrefs((prev) => ({ ...prev, vocalRemover: !prev.vocalRemover }))
        }
        onOpenFullscreen={() => setFullscreenOpen(true)}
        onToggleDrawer={handleToggleDrawer}
        onOpenAlbum={(id) => {
          if (id.startsWith('audius-')) return;
          handleOpenAlbum(id);
        }}
        onOpenArtist={(id) => {
          if (id.startsWith('audius-')) return;
          handleOpenArtist(id);
        }}
      />

      {/* Fullscreen Word-Synced Lyrics */}
      <FullscreenLyrics
        open={fullscreenOpen}
        track={currentTrack}
        isPlaying={isPlaying}
        shuffle={shuffle}
        repeat={repeat}
        isLiked={currentTrack ? likedSet.has(currentTrack.id) : false}
        vocalRemover={audioPrefs.vocalRemover}
        settings={settings}
        onClose={() => setFullscreenOpen(false)}
        onTogglePlay={togglePlay}
        onPrev={playPrev}
        onNext={() => playNext(true)}
        onSeek={(sec) => handleSeek(sec)}
        onToggleShuffle={handleToggleShuffle}
        onCycleRepeat={() =>
          setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
        }
        onToggleLike={() => currentTrack && handleToggleLike(currentTrack.id)}
        onToggleVocalRemover={() =>
          setAudioPrefs((prev) => ({ ...prev, vocalRemover: !prev.vocalRemover }))
        }
        onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        onImportLrc={handleImportLrc}
      />

      {/* Draggable Floating Mini-Player */}
      {miniPlayerOpen && (
        <MiniPlayer
          track={currentTrack}
          isPlaying={isPlaying}
          isLiked={currentTrack ? likedSet.has(currentTrack.id) : false}
          drawerOpen={drawerOpen}
          onTogglePlay={togglePlay}
          onPrev={playPrev}
          onNext={() => playNext(true)}
          onToggleLike={() => currentTrack && handleToggleLike(currentTrack.id)}
          onExpand={() => {
            setMiniPlayerOpen(false);
            setFullscreenOpen(true);
          }}
          onClose={() => setMiniPlayerOpen(false)}
        />
      )}

      {/* Modals */}
      <PlaylistFormModal
        open={plModal.open}
        mode={plModal.mode}
        initialTitle={plModal.target?.title}
        initialDescription={plModal.target?.description}
        onClose={() => setPlModal((p) => ({ ...p, open: false }))}
        onSubmit={handleCreateOrEditPlaylist}
      />

      <AddToPlaylistModal
        open={Boolean(addToPlTrackId)}
        trackId={addToPlTrackId}
        trackTitle={addToPlTrack?.title || ''}
        playlists={library.playlists}
        onClose={() => setAddToPlTrackId(null)}
        onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
        onCreateNew={() => setPlModal({ open: true, mode: 'create' })}
      />

      {/* Quiet Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 text-xs font-medium shadow-xl pointer-events-none"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
