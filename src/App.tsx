import { useCallback, useEffect, useState } from 'react'
import { useAuth } from './hooks/useAuth'
import { DEFAULT_MIN_POPULARITY } from './lib/config'
import { loadCache, clearCache } from './lib/pool'
import { Login } from './components/Login'
import { Setup } from './components/Setup'
import { PoolBuilder } from './components/PoolBuilder'
import { GenreSelect } from './components/GenreSelect'
import { Game } from './components/Game'
import type { SongPool, SourceKey } from './types'

type Step = 'setup' | 'building' | 'genre' | 'game'

const DEFAULT_SOURCES: SourceKey[] = ['liked', 'albums', 'top', 'playlists']

export default function App() {
  const { status, error: authError, logout } = useAuth()

  const [step, setStep] = useState<Step>('setup')
  const [sources, setSources] = useState<SourceKey[]>(DEFAULT_SOURCES)
  const [minPopularity, setMinPopularity] = useState(DEFAULT_MIN_POPULARITY)
  const [pool, setPool] = useState<SongPool | null>(null)
  const [genreKey, setGenreKey] = useState<string | null>(null)
  const [buildError, setBuildError] = useState<string | null>(null)

  // On login, reuse a cached pool if we have one.
  useEffect(() => {
    if (status === 'authed' && !pool) {
      const cached = loadCache()
      if (cached) {
        setPool(cached)
        setSources(cached.sources)
        setStep('genre')
      }
    }
  }, [status, pool])

  const onPoolReady = useCallback((p: SongPool) => {
    setPool(p)
    setStep('genre')
  }, [])

  const onPoolError = useCallback((msg: string) => {
    setBuildError(msg)
    setStep('setup')
  }, [])

  function startBuild(srcs: SourceKey[], minPop: number) {
    setSources(srcs)
    setMinPopularity(minPop)
    setBuildError(null)
    clearCache()
    setPool(null)
    setStep('building')
  }

  function rebuild() {
    clearCache()
    setPool(null)
    setGenreKey(null)
    setStep('setup')
  }

  return (
    <div className="app">
      <div className="container">
        <div className="brand">
          <span>Songless</span>
          <span className="dot">●</span>
        </div>
        <p className="tagline">your Spotify library · unlimited shuffles</p>

        {status === 'checking' && <div className="spinner" />}

        {status === 'anon' && <Login error={authError} />}

        {status === 'authed' && (
          <>
            {step === 'setup' && (
              <>
                {buildError && <p className="error">{buildError}</p>}
                <Setup
                  initialSources={sources}
                  initialMinPopularity={minPopularity}
                  onStart={startBuild}
                />
              </>
            )}

            {step === 'building' && (
              <PoolBuilder sources={sources} onReady={onPoolReady} onError={onPoolError} />
            )}

            {step === 'genre' && pool && (
              <GenreSelect
                pool={pool}
                minPopularity={minPopularity}
                onPick={(key) => {
                  setGenreKey(key)
                  setStep('game')
                }}
                onReconfigure={rebuild}
              />
            )}

            {step === 'game' && pool && genreKey && (
              <Game
                pool={pool}
                genreKey={genreKey}
                minPopularity={minPopularity}
                onChangeGenre={() => setStep('genre')}
              />
            )}

            <div className="center">
              <button className="footer-link" onClick={logout}>
                Log out
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
