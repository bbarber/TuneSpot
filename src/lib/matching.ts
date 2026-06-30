// Decide whether a guessed track is "the same song" as the answer. Spotify has
// many versions of the same song (remasters, deluxe, single vs album), so we
// accept an exact id match OR a normalized title + shared-artist match.

import type { Track } from '../types'

function normalizeTitle(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, '') // drop "(feat. ...)", "[remastered]"
    .replace(/-\s*(remaster(ed)?|live|radio edit|single version|deluxe).*$/i, '')
    .replace(/feat\.?.*$/i, '')
    .replace(/[^a-z0-9]+/g, '')
    .trim()
}

function artistKeys(t: Track): Set<string> {
  return new Set(t.artists.map((a) => a.name.toLowerCase().replace(/[^a-z0-9]+/g, '')))
}

export function isSameSong(guess: Track, answer: Track): boolean {
  if (guess.id && guess.id === answer.id) return true
  if (normalizeTitle(guess.name) !== normalizeTitle(answer.name)) return false
  const g = artistKeys(guess)
  const a = artistKeys(answer)
  for (const name of g) if (a.has(name)) return true
  return false
}
