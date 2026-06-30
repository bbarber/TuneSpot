// Web Playback SDK wrapper. Creates a browser playback device and plays precise
// snippets (start offset + duration) by polling position and pausing — robust
// against network/stream-startup latency. Requires Spotify Premium.

import { getValidToken } from './auth'
import { api } from './apiClient'

let player: Spotify.Player | null = null
let deviceId: string | null = null
let readyPromise: Promise<string> | null = null
let stopTimer: ReturnType<typeof setInterval> | null = null

function waitForSDK(): Promise<void> {
  return new Promise((resolve) => {
    if (window.Spotify) return resolve()
    window.onSpotifyWebPlaybackSDKReady = () => resolve()
  })
}

/** Initialize once; resolves with the device id when the device is ready. */
export function initPlayer(): Promise<string> {
  if (readyPromise) return readyPromise
  readyPromise = (async () => {
    await waitForSDK()
    player = new window.Spotify.Player({
      name: 'Songless 🎵',
      getOAuthToken: (cb) => {
        void getValidToken().then(cb)
      },
      volume: 0.8,
    })

    player.addListener('initialization_error', ({ message }) => console.error('init_error', message))
    player.addListener('authentication_error', ({ message }) => console.error('auth_error', message))
    player.addListener('account_error', ({ message }) =>
      console.error('account_error (Premium required?)', message)
    )

    const ready = new Promise<string>((resolve, reject) => {
      player!.addListener('ready', ({ device_id }) => {
        deviceId = device_id
        resolve(device_id)
      })
      player!.addListener('not_ready', ({ device_id }) =>
        console.warn('Device went offline', device_id)
      )
      setTimeout(() => reject(new Error('Player init timed out')), 15000)
    })

    const connected = await player.connect()
    if (!connected) throw new Error('Failed to connect Web Playback SDK')
    return ready
  })()
  return readyPromise
}

export function getDeviceId(): string | null {
  return deviceId
}

function clearStop(): void {
  if (stopTimer) {
    clearInterval(stopTimer)
    stopTimer = null
  }
}

/** Play `uri` from `startMs`, auto-pausing after `durationMs` of audio. */
export async function playSnippet(uri: string, startMs: number, durationMs: number): Promise<void> {
  if (!deviceId) await initPlayer()
  clearStop()

  await api(`/me/player/play?device_id=${deviceId}`, {
    method: 'PUT',
    body: { uris: [uri], position_ms: startMs },
  })

  const target = startMs + durationMs
  return new Promise<void>((resolve) => {
    const finish = async () => {
      clearStop()
      if (safety) clearTimeout(safety)
      await player!.pause().catch(() => {})
      resolve()
    }
    // Safety net: never hang if playback fails to start/report position.
    const safety = setTimeout(() => void finish(), durationMs + 6000)

    stopTimer = setInterval(async () => {
      const state = await player!.getCurrentState()
      if (!state) return
      if (state.paused && state.position <= startMs + 50) return // not started yet
      if (state.position >= target || (state.paused && state.position > startMs)) {
        void finish()
      }
    }, 50)
  })
}

export async function pause(): Promise<void> {
  clearStop()
  if (player) await player.pause()
}

export async function setVolume(v: number): Promise<void> {
  if (player) await player.setVolume(v)
}
