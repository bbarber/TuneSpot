import { GENRES, MIXED_GENRE, ALL_GENRE_KEY } from '../lib/genres'
import { genreCounts } from '../lib/pool'
import type { SongPool } from '../types'

/** Genre picker showing how many songs each bucket has in the built pool. */
export function GenreSelect({
  pool,
  minPopularity,
  onPick,
  onReconfigure,
}: {
  pool: SongPool
  minPopularity: number
  onPick: (genreKey: string) => void
  onReconfigure: () => void
}) {
  // Auto-relax the popularity floor for *display* so we never falsely show an
  // empty picker when the pool does have songs (just below the chosen floor).
  let floor = minPopularity
  let counts = genreCounts(pool, floor)
  if ((counts[ALL_GENRE_KEY] ?? 0) === 0) {
    floor = 0
    counts = genreCounts(pool, floor)
  }

  const available = GENRES.filter((g) => (counts[g.key] ?? 0) > 0)
  const total = counts[ALL_GENRE_KEY] ?? 0

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Pick a genre</h3>

      {total === 0 ? (
        <p className="error">
          Your pool has no playable songs. Try adding more sources, then rebuild.
        </p>
      ) : (
        <>
          {floor < minPopularity && (
            <p className="note" style={{ marginTop: 0 }}>
              Not many hits above popularity {minPopularity} in your library — showing everything.
            </p>
          )}
          <div className="genre-grid">
            {/* Mixed is always offered so the game works even when genre tags are sparse. */}
            <button className="genre-tile" onClick={() => onPick(ALL_GENRE_KEY)}>
              <div className="emoji">{MIXED_GENRE.emoji}</div>
              <div className="name">{MIXED_GENRE.label}</div>
              <div className="count">{total} songs</div>
            </button>
            {available.map((g) => (
              <button key={g.key} className="genre-tile" onClick={() => onPick(g.key)}>
                <div className="emoji">{g.emoji}</div>
                <div className="name">{g.label}</div>
                <div className="count">{counts[g.key]} songs</div>
              </button>
            ))}
          </div>
        </>
      )}

      <button className="footer-link" style={{ marginTop: 16 }} onClick={onReconfigure}>
        ← Change sources / popularity
      </button>
    </div>
  )
}
