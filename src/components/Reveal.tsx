import type { Track } from '../types'

export function Reveal({
  track,
  won,
  guessCount,
  onNext,
}: {
  track: Track
  won: boolean
  guessCount: number
  onNext: () => void
}) {
  return (
    <div className="card">
      <div className="reveal">
        {track.album.image && <img src={track.album.image} alt={track.album.name ?? ''} />}
        <div className={`verdict ${won ? 'win' : 'lose'}`}>
          {won ? `Got it in ${guessCount} 🎉` : 'Out of guesses 😬'}
        </div>
        <div className="title">{track.name}</div>
        <div className="artist">{track.artistNames}</div>
        <a
          className="spotify-link"
          href={`https://open.spotify.com/track/${track.id}`}
          target="_blank"
          rel="noreferrer"
        >
          Open in Spotify ↗
        </a>
      </div>
      <button className="btn-primary" style={{ marginTop: 18 }} onClick={onNext}>
        Next song →
      </button>
    </div>
  )
}
