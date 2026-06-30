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
import { bucketsForGenres, isExcludedOnly, ALL_GENRE_KEY } from './genres'
import { SpotifyApiError } from './apiClient'
import type { SongPool, SourceKey, Track } from '../types'
import type { RawTrack } from './spotifyTypes'

// v2: pool now keeps untagged tracks (buckets may be empty); old caches are stale.
const CACHE_KEY = 'sl_pool_v2'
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

  // 1) Gather raw tracks from each selected source. Track failures so we can
  //    distinguish "API denied access" from "library is genuinely empty".
  const raw: RawTrack[] = []
  const errors: unknown[] = []
  let succeeded = 0
  for (const src of sources) {
    onProgress(`Loading ${SOURCE_LABELS[src]}…`, done / steps)
    try {
      raw.push(...(await SOURCE_FETCHERS[src]()))
      succeeded += 1
    } catch (e) {
      console.warn(`Source "${src}" failed:`, e)
      errors.push(e)
    }
    tick(`Loaded ${SOURCE_LABELS[src]}`)
  }

  // If every source errored, surface the real cause instead of "no songs".
  if (succeeded === 0 && errors.length > 0) {
    throw toAccessError(errors[0])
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

  // 4) Attach genre buckets from artist genres. Genre lookup is best-effort:
  //    if it fails we keep all tracks as untagged ("Mixed") rather than failing.
  onProgress('Fetching genres…', done / steps)
  const artistIds = tracks.flatMap((t) => t.artists.map((a) => a.id))
  let genreMap = new Map<string, string[]>()
  try {
    genreMap = await getArtistGenres(artistIds)
  } catch (e) {
    console.warn('Genre lookup failed; treating all tracks as Mixed.', e)
  }
  for (const t of tracks) {
    const rawGenres = t.artists.flatMap((a) => genreMap.get(a.id) ?? [])
    t.buckets = bucketsForGenres(rawGenres)
    ;(t as Track & { _excluded?: boolean })._excluded = isExcludedOnly(rawGenres, t.buckets)
  }
  tick('Genres attached')

  // 5) Keep tracks with a known popularity that aren't explicitly jazz/classical.
  //    Untagged tracks are KEPT (available under "Mixed") so sparse-genre
  //    libraries still produce a playable pool.
  tracks = tracks.filter((t) => {
    const meta = t as Track & { _excluded?: boolean }
    return !Number.isNaN(t.popularity) && !meta._excluded
  })
  // Strip the internal marker before caching.
  for (const t of tracks) delete (t as Track & { _excluded?: boolean })._excluded
  tick('Done')

  if (tracks.length === 0 && raw.length === 0) {
    throw new Error(
      'No tracks were found in the selected sources. Try enabling more sources (Liked Songs, Playlists, Saved Albums, Top Tracks).'
    )
  }

  const pool: SongPool = { builtAt: Date.now(), sources, tracks }
  if (tracks.length > 0) saveCache(pool) // never cache an empty pool
  return pool
}

/** Convert a failed-fetch error into a user-facing message (dev-mode aware). */
function toAccessError(e: unknown): Error {
  if (e instanceof SpotifyApiError && (e.status === 403 || e.status === 401)) {
    return new Error(
      'Spotify denied access to your library (HTTP ' +
        e.status +
        '). This app may be in Spotify Development Mode, which only allows accounts the owner has added. Ask the owner to add your Spotify account under the app’s User Management.'
    )
  }
  return e instanceof Error ? e : new Error(String(e))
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

/** Track counts per genre bucket at/above a popularity floor (for the picker).
 *  Always includes the synthetic ALL_GENRE_KEY ("Mixed") = every track. */
export function genreCounts(pool: SongPool, minPopularity: number): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const t of pool.tracks) {
    if (t.popularity < minPopularity) continue
    counts[ALL_GENRE_KEY] = (counts[ALL_GENRE_KEY] ?? 0) + 1
    for (const b of t.buckets ?? []) counts[b] = (counts[b] ?? 0) + 1
  }
  return counts
}

export function candidatesFor(pool: SongPool, genreKey: string, minPopularity: number): Track[] {
  return pool.tracks.filter(
    (t) =>
      t.popularity >= minPopularity &&
      (genreKey === ALL_GENRE_KEY || (t.buckets ?? []).includes(genreKey))
  )
}

/**
 * Like candidatesFor, but if nothing matches at the requested floor it
 * progressively relaxes the popularity requirement so a player is never stuck
 * with an empty genre (smaller / less-mainstream libraries).
 */
export function candidatesWithFallback(
  pool: SongPool,
  genreKey: string,
  minPopularity: number
): Track[] {
  for (const floor of [minPopularity, Math.floor(minPopularity / 2), 0]) {
    const c = candidatesFor(pool, genreKey, floor)
    if (c.length > 0) return c
  }
  return []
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
