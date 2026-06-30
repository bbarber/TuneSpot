// Minimal shapes for the Spotify Web API responses we consume.

export interface RawArtist {
  id: string
  name: string
  genres?: string[]
}

export interface RawImage {
  url: string
  width: number
  height: number
}

export interface RawAlbum {
  id: string
  name: string
  images?: RawImage[]
  popularity?: number
  tracks?: { items: RawTrack[] }
}

export interface RawTrack {
  id: string | null
  name: string
  uri: string
  duration_ms: number
  popularity?: number
  artists: RawArtist[]
  album?: RawAlbum
}

export interface SavedTrackItem {
  track: RawTrack | null
}

export interface SavedAlbumItem {
  album: RawAlbum | null
}

export interface PlaylistTrackItem {
  track: RawTrack | null
}

export interface SimplePlaylist {
  id: string
  name: string
}
