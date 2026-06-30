/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SPOTIFY_CLIENT_ID: string
  readonly VITE_SPOTIFY_REDIRECT_URI?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// --- Minimal Spotify Web Playback SDK typings (only what we use) ---
interface Window {
  Spotify: typeof Spotify
  onSpotifyWebPlaybackSDKReady: () => void
}

declare namespace Spotify {
  interface PlayerInit {
    name: string
    getOAuthToken: (cb: (token: string) => void) => void
    volume?: number
  }

  interface WebPlaybackTrack {
    uri: string
    id: string
    name: string
  }

  interface PlaybackState {
    paused: boolean
    position: number
    duration: number
    track_window: {
      current_track: WebPlaybackTrack
    }
  }

  type ErrorListener = (err: { message: string }) => void
  type ReadyListener = (device: { device_id: string }) => void
  type StateListener = (state: PlaybackState | null) => void

  class Player {
    constructor(init: PlayerInit)
    connect(): Promise<boolean>
    disconnect(): void
    addListener(event: 'ready' | 'not_ready', cb: ReadyListener): void
    addListener(
      event: 'initialization_error' | 'authentication_error' | 'account_error' | 'playback_error',
      cb: ErrorListener
    ): void
    addListener(event: 'player_state_changed', cb: StateListener): void
    getCurrentState(): Promise<PlaybackState | null>
    setVolume(volume: number): Promise<void>
    pause(): Promise<void>
    resume(): Promise<void>
    seek(positionMs: number): Promise<void>
  }
}
