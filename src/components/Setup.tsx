import { useState } from 'react'
import type { SourceKey } from '../types'
import { ALL_SOURCES } from './PoolBuilder'

/** Lets the user pick which library sources to scan + the popularity floor. */
export function Setup({
  initialSources,
  initialMinPopularity,
  onStart,
}: {
  initialSources: SourceKey[]
  initialMinPopularity: number
  onStart: (sources: SourceKey[], minPopularity: number) => void
}) {
  const [selected, setSelected] = useState<Set<SourceKey>>(new Set(initialSources))
  const [minPop, setMinPop] = useState(initialMinPopularity)

  function toggle(key: SourceKey) {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Build your song pool</h3>
      <p className="note" style={{ textAlign: 'left', marginTop: 0 }}>
        Pick where your songs come from. Jazz & classical are always excluded, and only popular
        tracks are kept.
      </p>

      <div className="genre-grid">
        {ALL_SOURCES.map((s) => (
          <button
            key={s.key}
            className="genre-tile"
            style={{ borderColor: selected.has(s.key) ? 'var(--accent)' : undefined }}
            onClick={() => toggle(s.key)}
          >
            <div className="name">
              {selected.has(s.key) ? '✓ ' : ''}
              {s.label}
            </div>
          </button>
        ))}
      </div>

      <div style={{ marginTop: 22 }}>
        <label className="progress-label" style={{ display: 'block', textAlign: 'left' }}>
          Minimum popularity: <strong>{minPop}</strong> / 100
        </label>
        <input
          type="range"
          min={0}
          max={90}
          step={5}
          value={minPop}
          onChange={(e) => setMinPop(Number(e.target.value))}
          style={{ width: '100%', accentColor: 'var(--accent)' }}
        />
        <p className="note" style={{ marginTop: 4 }}>
          Higher = only the biggest hits. Lower if a genre comes up empty.
        </p>
      </div>

      <button
        className="btn-primary"
        style={{ marginTop: 16 }}
        disabled={selected.size === 0}
        onClick={() => onStart([...selected], minPop)}
      >
        Build song pool
      </button>
    </div>
  )
}
