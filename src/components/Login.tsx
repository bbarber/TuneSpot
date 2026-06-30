import { login } from '../lib/auth'
import { isConfigured } from '../lib/config'

export function Login({ error }: { error?: string | null }) {
  const configured = isConfigured()
  return (
    <div className="card center">
      <p className="tagline" style={{ marginTop: 0 }}>
        Guess the song from your own Spotify library. Hear a sliver, name the track, hear less than
        anyone. Unlimited shuffles.
      </p>

      {error && <p className="error">{error}</p>}

      {!configured && (
        <p className="error">
          No Spotify Client ID configured. Set <code>VITE_SPOTIFY_CLIENT_ID</code> in your{' '}
          <code>.env</code> file (see README).
        </p>
      )}

      <button className="btn-primary spotify-btn" disabled={!configured} onClick={() => void login()}>
        <SpotifyMark /> Log in with Spotify
      </button>

      <p className="note">
        Requires <strong>Spotify Premium</strong> (needed for in-browser playback). We only read
        your library and control playback — nothing is stored on a server.
      </p>
    </div>
  )
}

function SpotifyMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="#06210f" aria-hidden>
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.5 17.3c-.22.36-.68.47-1.04.25-2.85-1.74-6.44-2.14-10.66-1.17-.41.09-.82-.16-.91-.57-.09-.41.16-.82.57-.91 4.62-1.06 8.59-.6 11.79 1.36.36.22.47.68.25 1.04zm1.47-3.27c-.28.45-.86.59-1.31.31-3.26-2-8.23-2.58-12.09-1.41-.5.15-1.04-.13-1.19-.63-.15-.5.13-1.04.63-1.19 4.41-1.34 9.89-.69 13.64 1.61.45.28.59.86.32 1.31zm.13-3.41C15.13 8.2 8.9 7.99 5.2 9.11c-.6.18-1.24-.16-1.42-.76-.18-.6.16-1.24.76-1.42 4.25-1.29 11.13-1.04 15.51 1.56.55.32.73 1.03.41 1.58-.32.54-1.03.73-1.58.41z" />
    </svg>
  )
}
