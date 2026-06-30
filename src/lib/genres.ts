// Spotify tags *artists* (not tracks) with very granular genres. We collapse
// them into big buckets via keyword matching. Jazz/classical are intentionally
// excluded — tracks mapping only to those (or to nothing) are dropped.

import type { GenreDef } from '../types'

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

const GENRE_BY_KEY = new Map(GENRES.map((g) => [g.key, g]))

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
