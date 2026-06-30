import { GENRES } from '../lib/genres'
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
  const counts = genreCounts(pool, minPopularity)
  const available = GENRES.filter((g) => (counts[g.key] ?? 0) > 0)

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Pick a genre</h3>
      {available.length === 0 ? (
        <p className="error">
          No genres have songs at popularity ≥ {minPopularity}. Lower the filter or add sources.
        </p>
      ) : (
        <div className="genre-grid">
          {available.map((g) => (
            <button key={g.key} className="genre-tile" onClick={() => onPick(g.key)}>
              <div className="emoji">{g.emoji}</div>
              <div className="name">{g.label}</div>
              <div className="count">{counts[g.key]} songs</div>
            </button>
          ))}
        </div>
      )}
      <button className="footer-link" style={{ marginTop: 16 }} onClick={onReconfigure}>
        ← Change sources / popularity
      </button>
    </div>
  )
}
