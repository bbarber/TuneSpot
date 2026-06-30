// Fetchers for the user's library plus track normalization and enrichment.

import { api, paginate } from './apiClient'
import type { Track } from '../types'
import type {
  RawTrack,
  RawArtist,
  SavedTrackItem,
  SavedAlbumItem,
  PlaylistTrackItem,
  SimplePlaylist,
} from './spotifyTypes'

/** Convert a raw API track into our normalized domain Track. */
export function normalizeTrack(t: RawTrack): Track {
  const id = t.id ?? ''
  return {
    id,
    name: t.name,
    uri: t.uri || (id ? `spotify:track:${id}` : ''),
    durationMs: t.duration_ms,
    popularity: t.popularity ?? Number.NaN,
    artists: (t.artists ?? []).map((a) => ({ id: a.id, name: a.name })),
    artistNames: (t.artists ?? []).map((a) => a.name).join(', '),
    album: {
      id: t.album?.id,
      name: t.album?.name,
      image: t.album?.images?.[2]?.url ?? t.album?.images?.[0]?.url ?? null,
    },
  }
}

export async function getSavedTracks(max = 2000): Promise<RawTrack[]> {
  const items = await paginate<SavedTrackItem>('/me/tracks?limit=50', max)
  return items.map((i) => i.track).filter((t): t is RawTrack => Boolean(t))
}

export async function getSavedAlbumTracks(maxAlbums = 300): Promise<RawTrack[]> {
  const items = await paginate<SavedAlbumItem>('/me/albums?limit=50', maxAlbums)
  const tracks: RawTrack[] = []
  for (const { album } of items) {
    if (!album) continue
    for (const t of album.tracks?.items ?? []) {
      tracks.push({
        ...t,
        album: { id: album.id, name: album.name, images: album.images },
      })
    }
  }
  return tracks
}

export async function getTopTracks(): Promise<RawTrack[]> {
  const out: RawTrack[] = []
  for (const range of ['short_term', 'medium_term', 'long_term'] as const) {
    const data = await api<{ items: RawTrack[] }>(
      `/me/top/tracks?limit=50&time_range=${range}`
    )
    out.push(...(data.items ?? []))
  }
  return out
}

export async function getPlaylistTracks(maxTracks = 1500, maxPlaylists = 25): Promise<RawTrack[]> {
  const playlists = await paginate<SimplePlaylist>('/me/playlists?limit=50', maxPlaylists)
  const tracks: RawTrack[] = []
  for (const pl of playlists) {
    if (tracks.length >= maxTracks) break
    const fields =
      'items(track(id,name,uri,popularity,duration_ms,artists(id,name),album(id,name,images))),next'
    const items = await paginate<PlaylistTrackItem>(
      `/playlists/${pl.id}/tracks?limit=100&fields=${encodeURIComponent(fields)}`,
      Math.min(200, maxTracks - tracks.length)
    )
    for (const it of items) {
      if (it.track?.id) tracks.push(it.track)
    }
  }
  return tracks
}

/** Batch-fetch artist genres. Returns id -> genres[]. */
export async function getArtistGenres(ids: string[]): Promise<Map<string, string[]>> {
  const unique = [...new Set(ids.filter(Boolean))]
  const map = new Map<string, string[]>()
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50)
    const data = await api<{ artists: (RawArtist | null)[] }>(`/artists?ids=${batch.join(',')}`)
    for (const a of data.artists ?? []) {
      if (a) map.set(a.id, a.genres ?? [])
    }
  }
  return map
}

/** Saved-album tracks ship without popularity; backfill via /tracks?ids=. */
export async function backfillPopularity(tracks: Track[]): Promise<void> {
  const ids = [...new Set(tracks.filter((t) => Number.isNaN(t.popularity) && t.id).map((t) => t.id))]
  const popById = new Map<string, number>()
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50)
    const data = await api<{ tracks: (RawTrack | null)[] }>(`/tracks?ids=${batch.join(',')}`)
    for (const t of data.tracks ?? []) {
      if (t?.id != null) popById.set(t.id, t.popularity ?? 0)
    }
  }
  for (const t of tracks) {
    if (Number.isNaN(t.popularity)) t.popularity = popById.get(t.id) ?? 0
  }
}
