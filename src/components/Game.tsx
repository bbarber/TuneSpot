import { useGame } from '../hooks/useGame'
import { MAX_GUESSES, SNIPPET_STAGES_MS } from '../lib/config'
import { genreByKey } from '../lib/genres'
import { isAnalysisDisabled } from '../lib/analysis'
import { SearchBox } from './SearchBox'
import { Reveal } from './Reveal'
import type { GuessResult, SongPool } from '../types'

const TOTAL_MS = SNIPPET_STAGES_MS[SNIPPET_STAGES_MS.length - 1]

export function Game({
  pool,
  genreKey,
  minPopularity,
  onChangeGenre,
}: {
  pool: SongPool
  genreKey: string
  minPopularity: number
  onChangeGenre: () => void
}) {
  const g = useGame(pool, genreKey, minPopularity)
  const genre = genreByKey(genreKey)
  const heardMs = SNIPPET_STAGES_MS[g.stageIndex]
  const over = g.phase === 'won' || g.phase === 'lost'

  return (
    <div className="card">
      <div className="topbar">
        <button className="chip" onClick={onChangeGenre}>
          {genre?.emoji} {genre?.label} ↺
        </button>
        <span className="chip">
          🔥 streak <span className="streak">{g.streak}</span>
        </span>
      </div>

      {g.error && <p className="error">{g.error}</p>}

      {g.phase === 'empty' && (
        <p className="error">
          Ran out of suitable songs in this genre. Try another genre or shuffle.
        </p>
      )}

      {g.phase === 'picking' && !g.error && (
        <div className="center">
          <div className="spinner" />
          <p className="progress-label">Picking a song…</p>
        </div>
      )}

      {(g.phase === 'playing' || over) && g.answer && (
        <>
          {/* Snippet timeline */}
          <div className="timeline">
            <div className="heard" style={{ width: `${(heardMs / TOTAL_MS) * 100}%` }} />
            <div className="ticks">
              {SNIPPET_STAGES_MS.slice(0, -1).map((ms) => (
                <span key={ms} className="tick" style={{ left: `${(ms / TOTAL_MS) * 100}%` }} />
              ))}
            </div>
          </div>
          <div className="time-labels">
            <span>{(heardMs / 1000).toFixed(0)}s</span>
            <span>{TOTAL_MS / 1000}s</span>
          </div>

          {!over && (
            <button
              className={`play-btn ${g.isPlaying ? 'playing' : ''}`}
              onClick={g.play}
              disabled={g.isPlaying}
              aria-label="Play snippet"
            >
              {g.isPlaying ? '♪' : '▶'}
            </button>
          )}

          {/* Guess rows */}
          <div className="guess-list">
            {Array.from({ length: MAX_GUESSES }).map((_, i) => (
              <GuessRow key={i} result={g.guesses[i]} active={i === g.guesses.length && !over} />
            ))}
          </div>

          {over ? (
            <Reveal
              track={g.answer}
              won={g.phase === 'won'}
              guessCount={g.guesses.length}
              onNext={g.nextSong}
            />
          ) : (
            <>
              <SearchBox disabled={g.isPlaying} onGuess={g.guess} />
              <div className="btn-row">
                <button className="btn-ghost" onClick={g.skip}>
                  Skip (+{((SNIPPET_STAGES_MS[Math.min(g.stageIndex + 1, MAX_GUESSES - 1)] - heardMs) / 1000) || 0}s)
                </button>
                <button className="btn-ghost" onClick={g.shuffle}>
                  🔀 New song
                </button>
              </div>
            </>
          )}
        </>
      )}

      <p className="note">
        {isAnalysisDisabled()
          ? 'Snippets play from the start of each track.'
          : 'Snippets start at the first loud moment; quiet intros are skipped.'}{' '}
        {g.candidateCount} songs in this genre.
      </p>
    </div>
  )
}

function GuessRow({ result, active }: { result?: GuessResult; active: boolean }) {
  if (!result) {
    return <div className={`guess-row empty ${active ? 'active' : ''}`}>{active ? '🎧 Listening…' : ''}</div>
  }
  if (result.kind === 'skip') {
    return (
      <div className="guess-row skip">
        <span className="icon">⏭</span>
        <span className="txt">Skipped</span>
      </div>
    )
  }
  if (result.kind === 'correct') {
    return (
      <div className="guess-row" style={{ borderColor: 'var(--accent)' }}>
        <span className="icon">✅</span>
        <span className="txt">
          {result.track.name} — {result.track.artistNames}
        </span>
      </div>
    )
  }
  return (
    <div className="guess-row wrong">
      <span className="icon">❌</span>
      <span className="txt">
        {result.track.name} — {result.track.artistNames}
      </span>
    </div>
  )
}
