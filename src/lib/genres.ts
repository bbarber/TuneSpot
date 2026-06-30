// Spotify tags *artists* (not tracks) with very granular genres. We collapse
// them into big buckets via keyword matching. Jazz/classical are excluded.
//
// IMPORTANT: artist.genres is empty for a large fraction of artists, so we do
// NOT drop untagged tracks — they're kept and surfaced under the "Mixed" genre.
// We only drop tracks that are *explicitly* jazz/classical (etc.) with no
// mappable bucket. The 'all' key below is a synthetic "Mixed" bucket.

import type { GenreDef } from '../types'

/** Synthetic genre key for "any track in the pool". */
export const ALL_GENRE_KEY = 'all'

export const MIXED_GENRE: GenreDef = {
  key: ALL_GENRE_KEY,
  label: 'Mixed (anything)',
  emoji: '🎲',
  keywords: [],
}

// Genres we deliberately drop when they're a track's *only* classification.
const EXCLUDED_KEYWORDS = ['jazz', 'classical', 'orchestra', 'baroque', 'opera', 'soundtrack', 'lo-fi beats']

export const GENRES: GenreDef[] = [
  { key: 'pop', label: 'Pop', emoji: '🎤', keywords: ['pop', 'k-pop', 'boy band', 'girl group'] },
  { key: 'rap', label: 'Hip-Hop / Rap', emoji: '🎧', keywords: ['hip hop', 'hip-hop', 'rap', 'trap', 'drill', 'grime'] },
  { key: 'rock', label: 'Rock', emoji: '🎸', keywords: ['rock', 'punk', 'grunge', 'britpop', 'emo', 'garage'] },
  { key: 'metal', label: 'Metal', emoji: '🤘', keywords: ['metal', 'metalcore', 'hardcore', 'deathcore', 'djent'] },
  { key: 'rnb', label: 'R&B / Soul', emoji: '💜', keywords: ['r&b', 'rnb', 'soul', 'funk', 'motown', 'neo soul'] },
  { key: 'country', label: 'Country', emoji: '🤠', keywords: ['country', 'americana', 'bluegrass', 'nashville'] },
  { key: 'edm', label: 'Electronic / Dance', emoji: '🔊', keywords: ['edm', 'house', 'techno', 'trance', 'dubstep', 'electro', 'dance', 'drum and bass', 'dnb', 'big room', 'future bass'] },
  { key: 'indie', label: 'Indie / Alternative', emoji: '🌙', keywords: ['indie', 'alternative', 'alt z', 'shoegaze', 'dream pop', 'bedroom'] },
  { key: 'latin', label: 'Latin', emoji: '🌶️', keywords: ['latin', 'reggaeton', 'salsa', 'bachata', 'cumbia', 'corrido', 'regional mexican', 'banda'] },
]

const GENRE_BY_KEY = new Map([MIXED_GENRE, ...GENRES].map((g) => [g.key, g]))

export function genreByKey(key: string): GenreDef | undefined {
  return GENRE_BY_KEY.get(key)
}

/** Map a set of raw artist-genre strings to our bucket keys. */
export function bucketsForGenres(rawGenres: string[]): string[] {
  const found = new Set<string>()
  for (const g of rawGenres) {
    const lower = g.toLowerCase()
    for (const bucket of GENRES) {
      if (bucket.keywords.some((kw) => lower.includes(kw))) found.add(bucket.key)
    }
  }
  return [...found]
}

/**
 * Whether a track should be excluded from the pool entirely. Only true when the
 * artist genres are explicitly jazz/classical (etc.) AND map to no kept bucket.
 * Untagged tracks (empty genres) are NOT excluded — they fall under "Mixed".
 */
export function isExcludedOnly(rawGenres: string[], buckets: string[]): boolean {
  if (buckets.length > 0) return false
  return rawGenres.some((g) => {
    const lower = g.toLowerCase()
    return EXCLUDED_KEYWORDS.some((kw) => lower.includes(kw))
  })
}
