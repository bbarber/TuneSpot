import { useCallback, useEffect, useRef, useState } from 'react'
import { candidatesWithFallback, pickWeighted } from '../lib/pool'
import { getIntroStart } from '../lib/analysis'
import { isSameSong } from '../lib/matching'
import { initPlayer, playSnippet, pause } from '../lib/player'
import { MAX_GUESSES, SNIPPET_STAGES_MS } from '../lib/config'
import type { GuessResult, SongPool, Track } from '../types'

type Phase = 'picking' | 'playing' | 'won' | 'lost' | 'empty'

const MAX_INTRO_RETRIES = 6

export function useGame(pool: SongPool, genreKey: string, minPopularity: number) {
  const [phase, setPhase] = useState<Phase>('picking')
  const [answer, setAnswer] = useState<Track | null>(null)
  const [startMs, setStartMs] = useState(0)
  const [guesses, setGuesses] = useState<GuessResult[]>([])
  const [isPlaying, setIsPlaying] = useState(false)
  const [streak, setStreak] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const playedIds = useRef<Set<string>>(new Set())

  const candidates = candidatesWithFallback(pool, genreKey, minPopularity)
  const stageIndex = Math.min(guesses.length, MAX_GUESSES - 1)

  const pickSong = useCallback(async () => {
    setPhase('picking')
    setError(null)
    setGuesses([])
    setAnswer(null)

    try {
      await initPlayer()
    } catch (e) {
      setError(
        e instanceof Error
          ? `Playback unavailable: ${e.message}. A Spotify Premium account is required.`
          : 'Playback unavailable.'
      )
      return
    }

    let chosen: Track | null = null
    let chosenStart = 0
    for (let attempt = 0; attempt < MAX_INTRO_RETRIES; attempt++) {
      const candidate = pickWeighted(candidates, playedIds.current)
      if (!candidate) break
      const intro = await getIntroStart(candidate.id)
      // If analysis works and the intro is too quiet, skip to another track.
      if (intro.available && !intro.loudEnough) {
        playedIds.current.add(candidate.id)
        continue
      }
      chosen = candidate
      chosenStart = intro.startMs
      break
    }

    if (!chosen) {
      setPhase('empty')
      return
    }
    playedIds.current.add(chosen.id)
    setAnswer(chosen)
    setStartMs(chosenStart)
    setPhase('playing')
  }, [candidates])

  // Pick the first song on mount / when the genre changes.
  useEffect(() => {
    void pickSong()
    return () => {
      void pause()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genreKey])

  const play = useCallback(async () => {
    if (!answer || isPlaying) return
    setIsPlaying(true)
    try {
      await playSnippet(answer.uri, startMs, SNIPPET_STAGES_MS[stageIndex])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Playback error.')
    } finally {
      setIsPlaying(false)
    }
  }, [answer, isPlaying, startMs, stageIndex])

  const finishWrong = useCallback(
    (entry: GuessResult) => {
      setGuesses((prev) => {
        const next = [...prev, entry]
        if (next.length >= MAX_GUESSES) {
          void pause()
          setPhase('lost')
        }
        return next
      })
    },
    []
  )

  const guess = useCallback(
    (track: Track) => {
      if (phase !== 'playing' || !answer) return
      if (isSameSong(track, answer)) {
        void pause()
        setGuesses((prev) => [...prev, { kind: 'correct', track }])
        setStreak((s) => s + 1)
        setPhase('won')
      } else {
        setStreak(0)
        finishWrong({ kind: 'wrong', track })
      }
    },
    [phase, answer, finishWrong]
  )

  const skip = useCallback(() => {
    if (phase !== 'playing') return
    setStreak(0)
    finishWrong({ kind: 'skip' })
  }, [phase, finishWrong])

  // Unlimited shuffle: jump to a brand-new song at any time.
  const shuffle = useCallback(() => {
    setStreak(0)
    void pause()
    void pickSong()
  }, [pickSong])

  const nextSong = useCallback(() => {
    void pickSong()
  }, [pickSong])

  return {
    phase,
    answer,
    guesses,
    stageIndex,
    isPlaying,
    streak,
    error,
    candidateCount: candidates.length,
    play,
    guess,
    skip,
    shuffle,
    nextSong,
  }
}
