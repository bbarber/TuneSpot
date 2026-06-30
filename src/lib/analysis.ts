// Loud-intro detection via the audio-analysis endpoint.
//
// Spotify deprecated this endpoint for apps created after Nov 2024. We degrade
// gracefully: if it 403/404s we just play from 0:00 and never skip the track.

import { api, SpotifyApiError } from './apiClient'
import type { IntroResult } from '../types'

interface AnalysisSegment {
  start: number
  loudness_max?: number
}

interface AudioAnalysis {
  segments?: AnalysisSegment[]
}

/** Once we learn analysis is unavailable, stop hammering the endpoint. */
let analysisDisabled = false

export function isAnalysisDisabled(): boolean {
  return analysisDisabled
}

/**
 * Find a good playback start: the first reasonably loud segment within the
 * intro window. Returns startMs=0 / loudEnough=true when analysis can't help,
 * so callers don't skip tracks unnecessarily.
 */
export async function getIntroStart(
  trackId: string,
  { scanMs = 8000, thresholdDb = -22 }: { scanMs?: number; thresholdDb?: number } = {}
): Promise<IntroResult> {
  if (analysisDisabled) return { available: false, startMs: 0, loudEnough: true }
  try {
    const data = await api<AudioAnalysis>(`/audio-analysis/${trackId}`)
    const segments = data.segments ?? []
    for (const seg of segments) {
      const startMs = Math.round(seg.start * 1000)
      if (startMs > scanMs) break
      if ((seg.loudness_max ?? -60) >= thresholdDb) {
        return { available: true, startMs, loudEnough: true }
      }
    }
    return { available: true, startMs: 0, loudEnough: false }
  } catch (e) {
    if (e instanceof SpotifyApiError && (e.status === 403 || e.status === 404)) {
      analysisDisabled = true
    }
    return { available: false, startMs: 0, loudEnough: true }
  }
}
