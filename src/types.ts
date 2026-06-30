// Shared domain types.

export interface ArtistRef {
  id: string
  name: string
}

export interface AlbumRef {
  id?: string
  name?: string
  image: string | null
}

/** A normalized track used throughout the app. */
export interface Track {
  id: string
  name: string
  uri: string
  durationMs: number
  popularity: number
  artists: ArtistRef[]
  artistNames: string
  album: AlbumRef
  /** Genre bucket keys this track belongs to (populated when building the pool). */
  buckets?: string[]
}

export type SourceKey = 'liked' | 'albums' | 'top' | 'playlists'

export interface SongPool {
  builtAt: number
  sources: SourceKey[]
  tracks: Track[]
}

export interface IntroResult {
  /** Whether the audio-analysis endpoint was reachable for this track. */
  available: boolean
  /** Recommended playback start offset in ms. */
  startMs: number
  /** False only when analysis worked but the intro was too quiet. */
  loudEnough: boolean
}

export interface GenreDef {
  key: string
  label: string
  emoji: string
  keywords: string[]
}

export type GuessResult =
  | { kind: 'correct'; track: Track }
  | { kind: 'wrong'; track: Track }
  | { kind: 'skip' }
