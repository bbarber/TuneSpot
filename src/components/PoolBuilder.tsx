import { useEffect, useRef, useState } from 'react'
import { buildPool } from '../lib/pool'
import type { SongPool, SourceKey } from '../types'

const ALL_SOURCES: { key: SourceKey; label: string }[] = [
  { key: 'liked', label: 'Liked Songs' },
  { key: 'albums', label: 'Saved Albums' },
  { key: 'top', label: 'Top Tracks' },
  { key: 'playlists', label: 'Playlists' },
]

/** Builds the song pool (with progress), then hands it up to the parent. */
export function PoolBuilder({
  sources,
  onReady,
  onError,
}: {
  sources: SourceKey[]
  onReady: (pool: SongPool) => void
  onError: (msg: string) => void
}) {
  const [label, setLabel] = useState('Starting…')
  const [fraction, setFraction] = useState(0)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    ;(async () => {
      try {
        const pool = await buildPool(sources, (l, f) => {
          setLabel(l)
          setFraction(f)
        })
        if (!pool.tracks.length) {
          onError(
            'No popular tracks in those genres were found in your library. Try adding more sources or lowering the popularity filter.'
          )
          return
        }
        onReady(pool)
      } catch (e) {
        onError(e instanceof Error ? e.message : String(e))
      }
    })()
  }, [sources, onReady, onError])

  return (
    <div className="card center">
      <div className="spinner" />
      <div className="progress-wrap">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${Math.round(fraction * 100)}%` }} />
        </div>
        <div className="progress-label">{label}</div>
      </div>
      <p className="note">
        Scanning {sources.map((s) => ALL_SOURCES.find((x) => x.key === s)?.label).join(', ')} and
        tagging genres. This runs once and is cached for 12 hours.
      </p>
    </div>
  )
}

export { ALL_SOURCES }
