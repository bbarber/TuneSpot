// Centralized runtime configuration sourced from Vite env vars.

export const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID ?? ''

// Defaults to origin + Vite base path (BASE_URL has a trailing slash), so it
// works at a domain root AND under a GitHub Pages project subpath.
export const REDIRECT_URI =
  import.meta.env.VITE_SPOTIFY_REDIRECT_URI ||
  `${window.location.origin}${import.meta.env.BASE_URL}`

export function isConfigured(): boolean {
  return Boolean(CLIENT_ID)
}

// OAuth scopes — see README for what each unlocks.
export const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-modify-playback-state',
  'user-read-playback-state',
  'user-library-read',
  'user-top-read',
  'playlist-read-private',
  'playlist-read-collaborative',
].join(' ')

// Heardle-style escalating snippet lengths (ms). 6 stages => 6 guesses.
export const SNIPPET_STAGES_MS = [1000, 2000, 4000, 7000, 11000, 16000]
export const MAX_GUESSES = SNIPPET_STAGES_MS.length

// Default popularity floor. Kept moderate so less-mainstream libraries still
// produce a pool; the cubic popularity weighting in pickWeighted does the heavy
// lifting of favoring hits. Users can raise this in Setup.
export const DEFAULT_MIN_POPULARITY = 30
