// Builds the playable song pool from selected sources, enriches with genre +
// popularity, caches it, and provides weighted-random selection.

import {
  getSavedTracks,
  getSavedAlbumTracks,
  getTopTracks,
  getPlaylistTracks,
  getArtistGenres,
  backfillPopularity,
  normalizeTrack,
} from './library'
import { bucketsForGenres } from './genres'
import type { SongPool, SourceKey, Track } from '../types'
import type { RawTrack } from './spotifyTypes'

const CACHE_KEY = 'sl_pool_v1'
const CACHE_TTL = 1000 * 60 * 60 * 12 // 12h

const SOURCE_FETCHERS: Record<SourceKey, () => Promise<RawTrack[]>> = {
  liked: () => getSavedTracks(),
  albums: () => getSavedAlbumTracks(),
  top: () => getTopTracks(),
  playlists: () => getPlaylistTracks(),
}

const SOURCE_LABELS: Record<SourceKey, string> = {
  liked: 'Liked Songs',
  albums: 'Saved Albums',
  top: 'Top Tracks',
  playlists: 'Playlists',
}

export type ProgressFn = (label: string, fraction: number) => void

export async function buildPool(
  sources: SourceKey[],
  onProgress: ProgressFn = () => {}
): Promise<SongPool> {
  const steps = sources.length + 3 // sources + popularity + genres + finalize
  let done = 0
  const tick = (label: string) => onProgress(label, ++done / steps)

  // 1) Gather raw tracks from each selected source.
  const raw: RawTrack[] = []
  for (const src of sources) {
    onProgress(`Loading ${SOURCE_LABELS[src]}…`, done / steps)
    try {
      raw.push(...(await SOURCE_FETCHERS[src]()))
    } catch (e) {
      console.warn(`Source "${src}" failed:`, e)
    }
    tick(`Loaded ${SOURCE_LABELS[src]}`)
  }

  // 2) Normalize + dedupe by id, keeping the higher-popularity record.
  const byId = new Map<string, Track>()
  for (const rawTrack of raw) {
    if (!rawTrack?.id) continue
    const t = normalizeTrack(rawTrack)
    const prev = byId.get(t.id)
    if (!prev) byId.set(t.id, t)
    else if (!Number.isNaN(t.popularity) && t.popularity > (prev.popularity || 0)) byId.set(t.id, t)
  }
  let tracks = [...byId.values()]

  // 3) Backfill missing popularity (saved-album tracks lack it).
  onProgress('Fetching popularity…', done / steps)
  await backfillPopularity(tracks)
  tick('Popularity ready')

  // 4) Attach genre buckets from artist genres.
  onProgress('Fetching genres…', done / steps)
  const artistIds = tracks.flatMap((t) => t.artists.map((a) => a.id))
  const genreMap = await getArtistGenres(artistIds)
  for (const t of tracks) {
    const rawGenres = t.artists.flatMap((a) => genreMap.get(a.id) ?? [])
    t.buckets = bucketsForGenres(rawGenres)
  }
  tick('Genres attached')

  // 5) Keep only tracks in a kept bucket with a known popularity.
  tracks = tracks.filter((t) => (t.buckets?.length ?? 0) > 0 && !Number.isNaN(t.popularity))
  tick('Done')

  const pool: SongPool = { builtAt: Date.now(), sources, tracks }
  saveCache(pool)
  return pool
}

export function loadCache(): SongPool | null {
  try {
    const data = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as SongPool | null
    if (!data?.tracks?.length) return null
    if (Date.now() - data.builtAt > CACHE_TTL) return null
    return data
  } catch {
    return null
  }
}

function saveCache(pool: SongPool): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(pool))
  } catch (e) {
    console.warn('Pool too large to cache; keeping in memory only.', e)
  }
}

export function clearCache(): void {
  localStorage.removeItem(CACHE_KEY)
}

/** Track counts per genre bucket at/above a popularity floor (for the picker). */
export function genreCounts(pool: SongPool, minPopularity: number): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const t of pool.tracks) {
    if (t.popularity < minPopularity) continue
    for (const b of t.buckets ?? []) counts[b] = (counts[b] ?? 0) + 1
  }
  return counts
}

export function candidatesFor(pool: SongPool, genreKey: string, minPopularity: number): Track[] {
  return pool.tracks.filter(
    (t) => (t.buckets ?? []).includes(genreKey) && t.popularity >= minPopularity
  )
}

/**
 * Weighted-random pick favoring popular songs (popularity^3, per the user's
 * "heavily weight popular" request). `exclude` holds already-played ids.
 */
export function pickWeighted(candidates: Track[], exclude: Set<string> = new Set()): Track | null {
  const avail = candidates.filter((t) => !exclude.has(t.id))
  const pool = avail.length ? avail : candidates
  if (!pool.length) return null

  const weights = pool.map((t) => Math.pow((t.popularity || 1) / 100, 3) + 0.0001)
  const total = weights.reduce((a, b) => a + b, 0)
  let r = Math.random() * total
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i]
    if (r <= 0) return pool[i]
  }
  return pool[pool.length - 1]
}
