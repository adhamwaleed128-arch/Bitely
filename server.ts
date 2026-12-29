import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { parseLrc, parseLrclibLyricsFile } from './src/utils/lyrics.ts';

const PORT = Number(process.env.PORT) || 3000;
const AUDIUS_BASE = 'https://discoveryprovider.audius.co/v1';
const AUDIUS_APP_NAME = 'Bitely';
const ALLOWED_ITUNES_AUDIO_HOSTS = new Set([
  'audio-ssl.itunes.apple.com',
  'audio-ssl.mzstatic.com',
]);

// Lightweight in-memory TTL cache to keep searches & lyrics snappy
const cache = new Map<string, { expires: number; data: unknown }>();
function getCached<T>(key: string): T | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expires) {
    cache.delete(key);
    return null;
  }
  return hit.data as T;
}
function setCached(key: string, data: unknown, ttlMs = 5 * 60 * 1000) {
  if (cache.size > 300) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { expires: Date.now() + ttlMs, data });
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 7000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'BitelyWebMusicPlayer/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function sanitizeQuery(raw: unknown, maxLen = 120): string {
  return String(raw ?? '').trim().slice(0, maxLen);
}

function upgradeItunesArt(url?: string): string | null {
  if (!url || typeof url !== 'string') return null;
  return url.replace(/\/\d+x\d+bb\.(jpg|png|webp)/i, '/600x600bb.$1');
}

const MOOD_ACCENTS: Record<string, string> = {
  Electronic: '#3b82f6',
  'Hip-Hop/Rap': '#f59e0b',
  Pop: '#ec4899',
  Rock: '#ef4444',
  'R&B/Soul': '#8b5cf6',
  Ambient: '#14b8a6',
  LoFi: '#a16207',
  Alternative: '#6366f1',
  Indie: '#d946ef',
  Default: '#f43f5e',
};

function mapGenreToMood(genreRaw?: string): 'Chill' | 'Electronic' | 'Focus' | 'Late Night' | 'Indie' | 'Ambient' {
  const g = (genreRaw || '').toLowerCase();
  if (g.includes('electr') || g.includes('house') || g.includes('techno') || g.includes('dub') || g.includes('trap') || g.includes('dance')) return 'Electronic';
  if (g.includes('ambient') || g.includes('drone') || g.includes('sleep')) return 'Ambient';
  if (g.includes('classic') || g.includes('piano') || g.includes('study') || g.includes('jazz') || g.includes('instrument')) return 'Focus';
  if (g.includes('indie') || g.includes('rock') || g.includes('alt')) return 'Indie';
  if (g.includes('r&b') || g.includes('hip') || g.includes('rap') || g.includes('soul')) return 'Late Night';
  return 'Chill';
}

function pickAccent(genreRaw?: string): string {
  if (!genreRaw) return MOOD_ACCENTS.Default;
  for (const [k, v] of Object.entries(MOOD_ACCENTS)) {
    if (genreRaw.toLowerCase().includes(k.toLowerCase().split('/')[0])) return v;
  }
  return '#f43f5e';
}

interface NormalizedAudiusTrack {
  id?: string;
  title?: string;
  duration?: number;
  genre?: string;
  mood?: string;
  play_count?: number;
  release_date?: string;
  is_streamable?: boolean;
  artwork?: { '150x150'?: string; '480x480'?: string; '1000x1000'?: string };
  user?: { id?: string; name?: string; handle?: string };
}

function mapAudiusTrack(item: NormalizedAudiusTrack) {
  if (!item?.id || !item?.title || item.is_streamable === false) return null;
  const cover =
    item.artwork?.['480x480'] ||
    item.artwork?.['1000x1000'] ||
    item.artwork?.['150x150'] ||
    null;
  const genre = item.genre || 'Electronic';
  const year = item.release_date ? Number(item.release_date.slice(0, 4)) || 2026 : 2026;
  return {
    id: `audius-${item.id}`,
    externalId: item.id,
    source: 'audius' as const,
    isPreview: false,
    title: item.title,
    artistId: `audius-artist-${item.user?.id || item.user?.handle || 'unknown'}`,
    artistName: item.user?.name || 'Independent Artist',
    albumId: `audius-single-${item.id}`,
    albumTitle: `${item.title} (Single)`,
    coverUrl: cover,
    accentColor: pickAccent(genre),
    duration: Math.max(15, Number(item.duration) || 180),
    year,
    genre,
    mood: mapGenreToMood(item.mood || genre),
    plays: Number(item.play_count) || 0,
    bpm: 112,
    audioUrl: `/api/stream/audius/${encodeURIComponent(item.id)}`,
    synth: {
      style: 'electronic' as const,
      bpm: 112,
      rootMidi: 57,
      scale: 'minor' as const,
      chordProgression: [0, 5, 3, 4],
      energy: 0.7,
      warmth: 0.6,
    },
    lyrics: [],
    lyricsSource: 'Online lyrics lookup',
  };
}

interface ItunesItem {
  wrapperType?: string;
  kind?: string;
  trackId?: number;
  collectionId?: number;
  artistId?: number;
  trackName?: string;
  collectionName?: string;
  artistName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
  releaseDate?: string;
  primaryGenreName?: string;
  trackCount?: number;
  collectionType?: string;
}

function mapItunesTrack(item: ItunesItem) {
  if (!item?.trackId || !item?.trackName) return null;
  const genre = item.primaryGenreName || 'Pop';
  const cover = upgradeItunesArt(item.artworkUrl100 || item.artworkUrl60);
  const year = item.releaseDate ? Number(item.releaseDate.slice(0, 4)) || 2025 : 2025;
  const preview = item.previewUrl && item.previewUrl.startsWith('https://') ? item.previewUrl : null;
  return {
    id: `itunes-${item.trackId}`,
    externalId: String(item.trackId),
    source: 'itunes' as const,
    isPreview: true,
    title: item.trackName,
    artistId: `itunes-artist-${item.artistId || 0}`,
    artistName: item.artistName || 'Artist',
    albumId: `itunes-album-${item.collectionId || 0}`,
    albumTitle: item.collectionName || 'Single',
    coverUrl: cover,
    accentColor: pickAccent(genre),
    duration: Math.max(30, Math.round((item.trackTimeMillis || 200000) / 1000)),
    year,
    genre,
    mood: mapGenreToMood(genre),
    plays: 0,
    bpm: 118,
    audioUrl: preview ? `/api/stream/itunes?url=${encodeURIComponent(preview)}` : undefined,
    previewUrl: preview,
    synth: {
      style: 'synthwave' as const,
      bpm: 118,
      rootMidi: 57,
      scale: 'minor' as const,
      chordProgression: [0, 5, 3, 4],
      energy: 0.72,
      warmth: 0.65,
    },
    lyrics: [],
    lyricsSource: 'Online lyrics lookup',
  };
}

function mapItunesAlbum(item: ItunesItem) {
  if (!item?.collectionId || !item?.collectionName) return null;
  const genre = item.primaryGenreName || 'Music';
  const year = item.releaseDate ? Number(item.releaseDate.slice(0, 4)) || 2025 : 2025;
  return {
    id: `itunes-album-${item.collectionId}`,
    externalId: String(item.collectionId),
    source: 'itunes' as const,
    title: item.collectionName,
    artistId: `itunes-artist-${item.artistId || 0}`,
    artistName: item.artistName || 'Artist',
    year,
    type: item.collectionType === 'Single' ? ('Single' as const) : ('Album' as const),
    genre,
    coverUrl: upgradeItunesArt(item.artworkUrl100 || item.artworkUrl60),
    accentColor: pickAccent(genre),
    description: `${genre} release by ${item.artistName || 'Artist'} (${year}).`,
    trackIds: [] as string[],
    trackCount: item.trackCount || 0,
  };
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  if (/^(fc|fd|fe80)/i.test(h)) return true;
  return false;
}

/**
 * Forward HTTP Range requests for smooth audio seeking & CORS-free Web Audio EQ processing.
 */
async function proxyAudioStream(
  upstreamUrl: string,
  req: Request,
  res: Response,
  allowedHosts?: Set<string>
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const headers: Record<string, string> = {
      'User-Agent': 'BitelyWebMusicPlayer/1.0',
    };
    if (typeof req.headers.range === 'string') {
      headers.Range = req.headers.range;
    }

    let currentUrl = upstreamUrl;
    let upstream: globalThis.Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      let parsed: URL;
      try {
        parsed = new URL(currentUrl);
      } catch {
        clearTimeout(timeout);
        res.status(400).json({ error: 'Invalid stream URL' });
        return;
      }
      if (parsed.protocol !== 'https:' || isPrivateOrLoopbackHost(parsed.hostname)) {
        clearTimeout(timeout);
        res.status(403).json({ error: 'Audio host not allowed' });
        return;
      }
      if (allowedHosts && !allowedHosts.has(parsed.hostname)) {
        clearTimeout(timeout);
        res.status(403).json({ error: 'Audio host not allowed' });
        return;
      }

      upstream = await fetch(parsed.toString(), {
        headers,
        redirect: 'manual',
        signal: controller.signal,
      });

      if (upstream.status >= 300 && upstream.status < 400) {
        const location = upstream.headers.get('location');
        if (!location) break;
        currentUrl = new URL(location, parsed).toString();
        continue;
      }
      break;
    }

    clearTimeout(timeout);

    if (!upstream || (!upstream.ok && upstream.status !== 206)) {
      res.status(upstream?.status === 404 ? 404 : 502).json({ error: 'Stream unavailable' });
      return;
    }

    const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
    const contentLength = upstream.headers.get('content-length');
    const contentRange = upstream.headers.get('content-range');
    const acceptRanges = upstream.headers.get('accept-ranges') || 'bytes';

    res.status(upstream.status);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Accept-Ranges', acceptRanges);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    if (contentRange) res.setHeader('Content-Range', contentRange);

    if (!upstream.body) {
      res.end();
      return;
    }

    const reader = upstream.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!res.writableEnded) {
        res.write(Buffer.from(value));
      } else {
        await reader.cancel();
        break;
      }
    }
    res.end();
  } catch {
    clearTimeout(timeout);
    if (!res.headersSent) {
      res.status(502).json({ error: 'Failed to stream audio' });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, uptime: Math.round(process.uptime()) });
  });

  // ==================== 1. DISCOVER (Live Trending Full-Length + Top Charts) ====================
  app.get('/api/discover', async (req: Request, res: Response) => {
    const genre = sanitizeQuery(req.query.genre, 40);
    const cacheKey = `discover:${genre || 'all'}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const audiusUrl = genre && genre !== 'All'
        ? `${AUDIUS_BASE}/tracks/trending?app_name=${AUDIUS_APP_NAME}&genre=${encodeURIComponent(genre)}&limit=18`
        : `${AUDIUS_BASE}/tracks/trending?app_name=${AUDIUS_APP_NAME}&limit=18`;

      const chartUrl = 'https://itunes.apple.com/us/rss/topsongs/limit=15/json';
      const albumChartUrl = 'https://itunes.apple.com/us/rss/topalbums/limit=10/json';

      const [audiusRes, chartRes, albumChartRes] = await Promise.allSettled([
        fetchJsonWithTimeout(audiusUrl, 7000),
        fetchJsonWithTimeout(chartUrl, 6000),
        fetchJsonWithTimeout(albumChartUrl, 6000),
      ]);

      const trendingTracks =
        audiusRes.status === 'fulfilled'
          ? (((audiusRes.value as { data?: NormalizedAudiusTrack[] })?.data || [])
              .map(mapAudiusTrack)
              .filter(Boolean))
          : [];

      const chartTracks: ReturnType<typeof mapItunesTrack>[] = [];
      if (chartRes.status === 'fulfilled') {
        const entries = ((chartRes.value as { feed?: { entry?: Array<Record<string, unknown>> } })?.feed?.entry || []);
        for (const entry of entries) {
          const idObj = entry.id as { attributes?: { 'im:id'?: string } } | undefined;
          const trackId = Number(idObj?.attributes?.['im:id'] || 0);
          const name = (entry['im:name'] as { label?: string } | undefined)?.label;
          const artist = (entry['im:artist'] as { label?: string; attributes?: { href?: string } } | undefined);
          const artistHref = artist?.attributes?.href || '';
          const artistIdMatch = /\/id(\d+)/.exec(artistHref);
          const imgs = (entry['im:image'] as Array<{ label?: string }> | undefined) || [];
          const art = imgs[imgs.length - 1]?.label;
          const coll = entry['im:collection'] as { 'im:name'?: { label?: string }; link?: { attributes?: { href?: string } } } | undefined;
          const collHref = coll?.link?.attributes?.href || '';
          const collIdMatch = /\/id(\d+)/.exec(collHref);
          const links = entry.link as Array<{ attributes?: { href?: string; type?: string } }> | undefined;
          const previewLink = Array.isArray(links)
            ? links.find((l) => (l.attributes?.type || '').includes('audio'))?.attributes?.href
            : undefined;
          const cat = (entry.category as { attributes?: { label?: string } } | undefined)?.attributes?.label;
          const release = (entry['im:releaseDate'] as { label?: string } | undefined)?.label;
          const mapped = mapItunesTrack({
            trackId,
            trackName: name,
            artistId: artistIdMatch ? Number(artistIdMatch[1]) : 0,
            artistName: artist?.label,
            collectionId: collIdMatch ? Number(collIdMatch[1]) : 0,
            collectionName: coll?.['im:name']?.label || 'Single',
            artworkUrl100: art,
            previewUrl: previewLink,
            primaryGenreName: cat || 'Pop',
            releaseDate: release,
            trackTimeMillis: 205000,
          });
          if (mapped) chartTracks.push(mapped);
        }
      }

      const topAlbums: ReturnType<typeof mapItunesAlbum>[] = [];
      if (albumChartRes.status === 'fulfilled') {
        const entries = ((albumChartRes.value as { feed?: { entry?: Array<Record<string, unknown>> } })?.feed?.entry || []);
        for (const entry of entries) {
          const idObj = entry.id as { attributes?: { 'im:id'?: string } } | undefined;
          const collectionId = Number(idObj?.attributes?.['im:id'] || 0);
          const name = (entry['im:name'] as { label?: string } | undefined)?.label;
          const artist = entry['im:artist'] as { label?: string; attributes?: { href?: string } } | undefined;
          const artistIdMatch = /\/id(\d+)/.exec(artist?.attributes?.href || '');
          const imgs = (entry['im:image'] as Array<{ label?: string }> | undefined) || [];
          const art = imgs[imgs.length - 1]?.label;
          const cat = (entry.category as { attributes?: { label?: string } } | undefined)?.attributes?.label;
          const release = (entry['im:releaseDate'] as { label?: string } | undefined)?.label;
          const mapped = mapItunesAlbum({
            collectionId,
            collectionName: name,
            artistId: artistIdMatch ? Number(artistIdMatch[1]) : 0,
            artistName: artist?.label,
            artworkUrl100: art,
            primaryGenreName: cat || 'Music',
            releaseDate: release,
          });
          if (mapped) topAlbums.push(mapped);
        }
      }

      const payload = {
        trendingTracks,
        chartTracks: chartTracks.filter(Boolean),
        topAlbums: topAlbums.filter(Boolean),
        updatedAt: Date.now(),
      };
      setCached(cacheKey, payload, 10 * 60 * 1000);
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Unable to load online discovery catalog' });
    }
  });

  // ==================== 2. SEARCH (Audius Full-Length + iTunes Songs/Albums/Artists + LRCLIB Lyrics) ====================
  app.get('/api/search', async (req: Request, res: Response) => {
    const q = sanitizeQuery(req.query.q, 100);
    if (!q) {
      res.json({ tracks: [], albums: [], artists: [], lyricHits: [] });
      return;
    }

    const cacheKey = `search:${q.toLowerCase()}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const [audiusRes, itunesSongsRes, itunesAlbumsRes, itunesArtistsRes, lrcRes] = await Promise.allSettled([
      fetchJsonWithTimeout(
        `${AUDIUS_BASE}/tracks/search?app_name=${AUDIUS_APP_NAME}&query=${encodeURIComponent(q)}&limit=12`,
        6500
      ),
      fetchJsonWithTimeout(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=18`,
        6500
      ),
      fetchJsonWithTimeout(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=album&limit=10`,
        6500
      ),
      fetchJsonWithTimeout(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=musicArtist&limit=8`,
        6500
      ),
      fetchJsonWithTimeout(
        `https://lrclib.net/api/search?q=${encodeURIComponent(q)}`,
        5500
      ),
    ]);

    const audiusTracks =
      audiusRes.status === 'fulfilled'
        ? (((audiusRes.value as { data?: NormalizedAudiusTrack[] })?.data || [])
            .map(mapAudiusTrack)
            .filter(Boolean))
        : [];

    const itunesTracks =
      itunesSongsRes.status === 'fulfilled'
        ? (((itunesSongsRes.value as { results?: ItunesItem[] })?.results || [])
            .map(mapItunesTrack)
            .filter(Boolean))
        : [];

    const albums =
      itunesAlbumsRes.status === 'fulfilled'
        ? (((itunesAlbumsRes.value as { results?: ItunesItem[] })?.results || [])
            .map(mapItunesAlbum)
            .filter(Boolean))
        : [];

    const artists =
      itunesArtistsRes.status === 'fulfilled'
        ? (((itunesArtistsRes.value as { results?: Array<{ artistId?: number; artistName?: string; primaryGenreName?: string }> })?.results || [])
            .filter((a) => a.artistId && a.artistName)
            .map((a) => ({
              id: `itunes-artist-${a.artistId}`,
              externalId: String(a.artistId),
              source: 'itunes' as const,
              name: a.artistName!,
              monthlyListeners: a.primaryGenreName || 'Artist',
              bio: `Explore albums and top songs by ${a.artistName!}.`,
              origin: a.primaryGenreName || 'International',
              avatarUrl: null,
              accentColor: pickAccent(a.primaryGenreName),
              albumIds: [] as string[],
            })))
        : [];

    const lyricHits =
      lrcRes.status === 'fulfilled' && Array.isArray(lrcRes.value)
        ? (lrcRes.value as Array<{ id: number; trackName?: string; artistName?: string; albumName?: string; duration?: number; syncedLyrics?: string }>)
            .filter((item) => item.trackName && item.artistName && item.syncedLyrics)
            .slice(0, 8)
            .map((item) => {
              const parsed = parseLrc(item.syncedLyrics || '', item.duration || 210);
              const qLower = q.toLowerCase();
              const matchedLine = parsed.find((l) => l.text.toLowerCase().includes(qLower)) || parsed[0];
              return matchedLine
                ? {
                    id: `lrc-${item.id}`,
                    title: item.trackName!,
                    artistName: item.artistName!,
                    albumTitle: item.albumName || 'Single',
                    duration: Math.round(item.duration || 200),
                    lineText: matchedLine.text,
                    lineTime: matchedLine.time,
                  }
                : null;
            })
            .filter(Boolean)
        : [];

    // Rank mainstream catalog results first, penalizing unofficial remixes/covers/instrumentals,
    // while keeping high-relevance full-length Audius streams mixed right below.
    const qLower = q.toLowerCase();
    const scoreTrack = (tr: { title: string; artistName: string; source: 'audius' | 'itunes'; plays: number }) => {
      const tLow = tr.title.toLowerCase();
      const aLow = tr.artistName.toLowerCase();
      let score = tr.source === 'itunes' ? 35 : 0;
      if (tLow === qLower) score += 60;
      else if (tLow.startsWith(qLower)) score += 35;
      else if (tLow.includes(qLower)) score += 18;
      if (aLow.includes(qLower)) score += 20;
      if (/\b(remix|cover|karaoke|instrumental|tribute|velocity|slowed|reverb|8d|lo-fi|lofi)\b/i.test(tr.title)) {
        score -= 28;
      }
      if (tr.plays > 5000) score += 6;
      return score;
    };

    const tracks = [...itunesTracks.slice(0, 16), ...audiusTracks.slice(0, 10)]
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => scoreTrack(b) - scoreTrack(a))
      .slice(0, 24);
    const payload = { tracks, albums, artists, lyricHits };
    setCached(cacheKey, payload, 5 * 60 * 1000);
    res.json(payload);
  });

  // ==================== 3. ALBUM LOOKUP ====================
  app.get('/api/album/:id', async (req: Request, res: Response) => {
    const rawId = sanitizeQuery(req.params.id, 40).replace(/^itunes-album-/, '');
    if (!/^\d+$/.test(rawId)) {
      res.status(400).json({ error: 'Invalid album id' });
      return;
    }

    const cacheKey = `album:${rawId}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const data = (await fetchJsonWithTimeout(
        `https://itunes.apple.com/lookup?id=${rawId}&entity=song`,
        7000
      )) as { results?: ItunesItem[] };

      const results = data.results || [];
      const albumRaw = results.find((r) => r.wrapperType === 'collection') || results[0];
      const album = albumRaw ? mapItunesAlbum(albumRaw) : null;
      const tracks = results
        .filter((r) => r.wrapperType === 'track' && r.kind === 'song')
        .map(mapItunesTrack)
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (!album) {
        res.status(404).json({ error: 'Album not found' });
        return;
      }

      album.trackIds = tracks.map((t) => t.id);
      const payload = { album, tracks };
      setCached(cacheKey, payload, 30 * 60 * 1000);
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Failed to load album' });
    }
  });

  // ==================== 4. ARTIST LOOKUP ====================
  app.get('/api/artist/:id', async (req: Request, res: Response) => {
    const rawId = sanitizeQuery(req.params.id, 40).replace(/^itunes-artist-/, '');
    if (!/^\d+$/.test(rawId)) {
      res.status(400).json({ error: 'Invalid artist id' });
      return;
    }

    const cacheKey = `artist:${rawId}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const [albumsRes, songsRes] = await Promise.allSettled([
        fetchJsonWithTimeout(`https://itunes.apple.com/lookup?id=${rawId}&entity=album&limit=12`, 7000),
        fetchJsonWithTimeout(`https://itunes.apple.com/lookup?id=${rawId}&entity=song&limit=15`, 7000),
      ]);

      const albumResults =
        albumsRes.status === 'fulfilled'
          ? (((albumsRes.value as { results?: ItunesItem[] })?.results || []))
          : [];
      const songResults =
        songsRes.status === 'fulfilled'
          ? (((songsRes.value as { results?: ItunesItem[] })?.results || []))
          : [];

      const artistRaw = albumResults.find((r) => r.wrapperType === 'artist') || songResults.find((r) => r.wrapperType === 'artist');
      const albums = albumResults
        .filter((r) => r.wrapperType === 'collection')
        .map(mapItunesAlbum)
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
      const tracks = songResults
        .filter((r) => r.wrapperType === 'track' && r.kind === 'song')
        .map(mapItunesTrack)
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (!artistRaw && albums.length === 0 && tracks.length === 0) {
        res.status(404).json({ error: 'Artist not found' });
        return;
      }

      const genre = artistRaw?.primaryGenreName || albums[0]?.genre || 'Music';
      const payload = {
        artist: {
          id: `itunes-artist-${rawId}`,
          name: artistRaw?.artistName || albums[0]?.artistName || tracks[0]?.artistName || 'Artist',
          monthlyListeners: `${genre} · Online Artist`,
          bio: `Discography and top tracks powered by live catalog lookup (${albums.length} releases shown).`,
          origin: genre,
          avatarUrl: albums[0]?.coverUrl || tracks[0]?.coverUrl || null,
          accentColor: pickAccent(genre),
          albumIds: albums.map((a) => a.id),
        },
        albums,
        tracks,
      };
      setCached(cacheKey, payload, 30 * 60 * 1000);
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Failed to load artist' });
    }
  });

  // ==================== 5. SYNCED LYRICS (LRCLIB Word-Level + LRC Fallback) ====================
  app.get('/api/lyrics', async (req: Request, res: Response) => {
    const artist = sanitizeQuery(req.query.artist, 100);
    const title = sanitizeQuery(req.query.title, 120);
    const duration = Math.max(0, Math.min(3600, Number(req.query.duration) || 0));

    if (!title) {
      res.json({ lines: [], source: 'None', hasWordSync: false });
      return;
    }

    const cacheKey = `lyrics:${artist.toLowerCase()}|${title.toLowerCase()}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    interface LrclibRecord {
      hasWordSync?: boolean;
      lyricsfile?: string | null;
      syncedLyrics?: string | null;
      plainLyrics?: string | null;
      duration?: number;
      instrumental?: boolean;
    }

    const parseRecord = (rec: LrclibRecord | null) => {
      if (!rec) return null;
      if (rec.hasWordSync && rec.lyricsfile) {
        const lines = parseLrclibLyricsFile(rec.lyricsfile);
        if (lines.length > 0) {
          return { lines, source: 'LRCLIB · Word-synced', hasWordSync: true };
        }
      }
      if (rec.syncedLyrics) {
        const lines = parseLrc(rec.syncedLyrics, rec.duration || duration || 240);
        if (lines.length > 0) {
          return { lines, source: 'LRCLIB · Synced', hasWordSync: false };
        }
      }
      if (rec.plainLyrics) {
        const rawLines = rec.plainLyrics
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const span = Math.max(120, rec.duration || duration || rawLines.length * 4);
        const step = span / Math.max(1, rawLines.length);
        const lines = rawLines.map((text, idx) => ({
          time: Number((idx * step).toFixed(2)),
          endTime: Number(((idx + 1) * step).toFixed(2)),
          text,
          words: [],
        }));
        return { lines, source: 'LRCLIB · Plain lyrics', hasWordSync: false };
      }
      if (rec.instrumental) {
        return { lines: [], source: 'Instrumental', hasWordSync: false };
      }
      return null;
    };

    // Strip common "(feat. ...)" / "(Single)" noise for better match rate
    const cleanTitle = title.replace(/\s*\((feat\.?|ft\.?|single|remaster(ed)?|radio edit)[^)]*\)/gi, '').trim();

    try {
      const exactUrl = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(cleanTitle)}${
        duration > 0 ? `&duration=${Math.round(duration)}` : ''
      }`;
      const exact = (await fetchJsonWithTimeout(exactUrl, 6000)) as LrclibRecord;
      const parsedExact = parseRecord(exact);
      if (parsedExact) {
        setCached(cacheKey, parsedExact, 60 * 60 * 1000);
        res.json(parsedExact);
        return;
      }
    } catch {
      // Fallback to search below
    }

    try {
      const searchUrl = `https://lrclib.net/api/search?q=${encodeURIComponent(`${artist} ${cleanTitle}`.trim())}`;
      const list = (await fetchJsonWithTimeout(searchUrl, 6000)) as LrclibRecord[];
      if (Array.isArray(list)) {
        const preferred =
          list.find((r) => r.hasWordSync && r.lyricsfile) ||
          list.find((r) => r.syncedLyrics) ||
          list.find((r) => r.plainLyrics) ||
          list[0];
        const parsedHit = parseRecord(preferred || null);
        if (parsedHit) {
          setCached(cacheKey, parsedHit, 60 * 60 * 1000);
          res.json(parsedHit);
          return;
        }
      }
    } catch {
      // Fall through to empty response
    }

    const empty = { lines: [], source: 'Not found', hasWordSync: false };
    setCached(cacheKey, empty, 10 * 60 * 1000);
    res.json(empty);
  });

  // ==================== 6. RESOLVE FULL-LENGTH AUDIO MATCH ON AUDIUS ====================
  app.get('/api/resolve', async (req: Request, res: Response) => {
    const artist = sanitizeQuery(req.query.artist, 80).toLowerCase();
    const title = sanitizeQuery(req.query.title, 100).toLowerCase();
    if (!title) {
      res.json({ matched: null });
      return;
    }

    const cacheKey = `resolve:${artist}|${title}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const cleanTitle = title.replace(/\s*\([^)]*\)/g, '').trim();
      const data = (await fetchJsonWithTimeout(
        `${AUDIUS_BASE}/tracks/search?app_name=${AUDIUS_APP_NAME}&query=${encodeURIComponent(`${artist} ${cleanTitle}`)}&limit=6`,
        5000
      )) as { data?: NormalizedAudiusTrack[] };

      const candidates = (data.data || []).filter((c) => c.id && c.title && c.is_streamable !== false);
      const exact = candidates.find((c) => {
        const cTitle = (c.title || '').toLowerCase();
        const cArtist = (c.user?.name || '').toLowerCase();
        return (
          cTitle.includes(cleanTitle) &&
          cleanTitle.length >= 3 &&
          (!artist || cArtist.includes(artist.split(' ')[0])) &&
          !cTitle.includes('remix') &&
          !cTitle.includes('cover') &&
          !cTitle.includes('instrumental')
        );
      });

      const payload = exact ? { matched: mapAudiusTrack(exact) } : { matched: null };
      setCached(cacheKey, payload, 20 * 60 * 1000);
      res.json(payload);
    } catch {
      res.json({ matched: null });
    }
  });

  // ==================== 7. CORS-SAFE RANGE-AWARE AUDIO STREAM PROXIES ====================
  app.get('/api/stream/audius/:id', async (req: Request, res: Response) => {
    const id = sanitizeQuery(req.params.id, 32);
    if (!/^[A-Za-z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid track id' });
      return;
    }
    const streamUrl = `${AUDIUS_BASE}/tracks/${encodeURIComponent(id)}/stream?app_name=${AUDIUS_APP_NAME}`;
    await proxyAudioStream(streamUrl, req, res);
  });

  app.get('/api/stream/itunes', async (req: Request, res: Response) => {
    const rawUrl = sanitizeQuery(req.query.url, 500);
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid audio URL' });
      return;
    }
    if (parsed.protocol !== 'https:' || !ALLOWED_ITUNES_AUDIO_HOSTS.has(parsed.hostname)) {
      res.status(403).json({ error: 'Audio host not allowed' });
      return;
    }
    await proxyAudioStream(parsed.toString(), req, res, ALLOWED_ITUNES_AUDIO_HOSTS);
  });

  // Mount Vite middleware in dev, or serve dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { maxAge: '1h' }));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bitely server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Bitely server:', err);
  process.exit(1);
});
