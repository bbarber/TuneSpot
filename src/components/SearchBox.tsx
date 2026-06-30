import { useEffect, useRef, useState } from 'react'
import { searchTracks } from '../lib/search'
import type { Track } from '../types'

/** Debounced catalog autocomplete. Selecting a result submits a guess. */
export function SearchBox({
  disabled,
  onGuess,
}: {
  disabled: boolean
  onGuess: (track: Track) => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Track[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const reqId = useRef(0)
  const wrapRef = useRef<HTMLDivElement>(null)

  // Debounced search.
  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      return
    }
    const id = ++reqId.current
    const t = setTimeout(async () => {
      try {
        const items = await searchTracks(query)
        if (id === reqId.current) {
          setResults(items)
          setActive(0)
          setOpen(true)
        }
      } catch {
        /* ignore transient search errors */
      }
    }, 220)
    return () => clearTimeout(t)
  }, [query])

  // Close on outside click.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  function choose(track: Track) {
    onGuess(track)
    setQuery('')
    setResults([])
    setOpen(false)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open || !results.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const pick = results[active]
      if (pick) choose(pick)
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className="search-wrap" ref={wrapRef}>
      <input
        className="search-input"
        placeholder="Know it? Search for the song…"
        value={query}
        disabled={disabled}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => results.length && setOpen(true)}
        onKeyDown={onKeyDown}
        autoComplete="off"
      />
      {open && results.length > 0 && (
        <div className="results">
          {results.map((t, i) => (
            <button
              key={t.id}
              className={`result ${i === active ? 'active' : ''}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(t)}
            >
              {t.album.image ? (
                <img src={t.album.image} alt="" />
              ) : (
                <div style={{ width: 38, height: 38, borderRadius: 6, background: 'var(--bg-elev-2)' }} />
              )}
              <div className="meta">
                <div className="t">{t.name}</div>
                <div className="a">{t.artistNames}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
