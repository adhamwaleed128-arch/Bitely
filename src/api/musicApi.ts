import type { Album, Artist, LyricLine, Track } from '../types/music';

export interface DiscoverResponse {
  trendingTracks: Track[];
  chartTracks: Track[];
  topAlbums: Album[];
  updatedAt: number;
}

export interface LyricSearchHit {
  id: string;
  title: string;
  artistName: string;
  albumTitle: string;
  duration: number;
  lineText: string;
  lineTime: number;
}

export interface OnlineSearchResponse {
  tracks: Track[];
  albums: Album[];
  artists: Artist[];
  lyricHits: LyricSearchHit[];
}

export interface OnlineLyricsResponse {
  lines: LyricLine[];
  source: string;
  hasWordSync: boolean;
}

async function safeGetJson<T>(url: string, signal?: AbortSignal): Promise<T | null> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchDiscover(genre = 'All', signal?: AbortSignal): Promise<DiscoverResponse | null> {
  const qs = genre && genre !== 'All' ? `?genre=${encodeURIComponent(genre)}` : '';
  return safeGetJson<DiscoverResponse>(`/api/discover${qs}`, signal);
}

export async function searchOnline(query: string, signal?: AbortSignal): Promise<OnlineSearchResponse | null> {
  if (!query.trim()) return { tracks: [], albums: [], artists: [], lyricHits: [] };
  return safeGetJson<OnlineSearchResponse>(`/api/search?q=${encodeURIComponent(query.trim())}`, signal);
}

export async function fetchOnlineAlbum(albumId: string): Promise<{ album: Album; tracks: Track[] } | null> {
  return safeGetJson<{ album: Album; tracks: Track[] }>(`/api/album/${encodeURIComponent(albumId)}`);
}

export async function fetchOnlineArtist(artistId: string): Promise<{ artist: Artist; albums: Album[]; tracks: Track[] } | null> {
  return safeGetJson<{ artist: Artist; albums: Album[]; tracks: Track[] }>(`/api/artist/${encodeURIComponent(artistId)}`);
}

export async function fetchOnlineLyrics(
  artist: string,
  title: string,
  duration?: number
): Promise<OnlineLyricsResponse | null> {
  const params = new URLSearchParams({ artist, title });
  if (duration && duration > 0) params.set('duration', String(Math.round(duration)));
  return safeGetJson<OnlineLyricsResponse>(`/api/lyrics?${params.toString()}`);
}

export async function resolveFullLengthStream(
  artist: string,
  title: string
): Promise<{ matched: Track | null } | null> {
  const params = new URLSearchParams({ artist, title });
  return safeGetJson<{ matched: Track | null }>(`/api/resolve?${params.toString()}`);
}
