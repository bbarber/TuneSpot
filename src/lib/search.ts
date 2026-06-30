// Catalog search for the guess autocomplete.

import { api } from './apiClient'
import { normalizeTrack } from './library'
import type { Track } from '../types'
import type { RawTrack } from './spotifyTypes'

export async function searchTracks(query: string, limit = 8): Promise<Track[]> {
  const q = query.trim()
  if (!q) return []
  const data = await api<{ tracks?: { items: RawTrack[] } }>(
    `/search?type=track&limit=${limit}&q=${encodeURIComponent(q)}`
  )
  return (data.tracks?.items ?? []).map(normalizeTrack)
}
