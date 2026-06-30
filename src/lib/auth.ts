// Spotify Authorization Code flow with PKCE — runs entirely in the browser,
// no client secret, so the app can be served as a static site.

import { CLIENT_ID, REDIRECT_URI, SCOPES } from './config'

const AUTH_ENDPOINT = 'https://accounts.spotify.com/authorize'
const TOKEN_ENDPOINT = 'https://accounts.spotify.com/api/token'

const LS = {
  access: 'sl_access_token',
  refresh: 'sl_refresh_token',
  expires: 'sl_expires_at',
  verifier: 'sl_pkce_verifier',
  state: 'sl_oauth_state',
} as const

interface TokenResponse {
  access_token: string
  refresh_token?: string
  expires_in: number
}

function randomString(len: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~'
  const arr = new Uint8Array(len)
  crypto.getRandomValues(arr)
  return Array.from(arr, (b) => chars[b % chars.length]).join('')
}

function base64url(bytes: ArrayBuffer): string {
  let str = ''
  const view = new Uint8Array(bytes)
  for (let i = 0; i < view.length; i++) str += String.fromCharCode(view[i])
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function sha256(plain: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(plain))
}

/** Begin the login redirect to Spotify. */
export async function login(): Promise<void> {
  if (!CLIENT_ID) throw new Error('Missing VITE_SPOTIFY_CLIENT_ID')
  const verifier = randomString(64)
  const challenge = base64url(await sha256(verifier))
  const state = randomString(16)
  localStorage.setItem(LS.verifier, verifier)
  localStorage.setItem(LS.state, state)

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    redirect_uri: REDIRECT_URI,
    scope: SCOPES,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state,
  })
  window.location.href = `${AUTH_ENDPOINT}?${params.toString()}`
}

/** Handle the ?code=... redirect on load. Returns true if a code was exchanged. */
export async function handleRedirectCallback(): Promise<boolean> {
  const url = new URL(window.location.href)
  const code = url.searchParams.get('code')
  const returnedState = url.searchParams.get('state')
  const error = url.searchParams.get('error')

  if (error) {
    cleanUrl()
    throw new Error(`Spotify auth error: ${error}`)
  }
  if (!code) return false

  if (!returnedState || returnedState !== localStorage.getItem(LS.state)) {
    cleanUrl()
    throw new Error('OAuth state mismatch — please log in again.')
  }

  const verifier = localStorage.getItem(LS.verifier) ?? ''
  const body = new URLSearchParams({
    client_id: CLIENT_ID,
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT_URI,
    code_verifier: verifier,
  })

  const res = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!res.ok) {
    cleanUrl()
    throw new Error('Failed to exchange authorization code.')
  }
  storeTokens((await res.json()) as TokenResponse)
  localStorage.removeItem(LS.verifier)
  localStorage.removeItem(LS.state)
  cleanUrl()
  return true
}

function cleanUrl(): void {
  const path = REDIRECT_URI.replace(window.location.origin, '') || '/'
  window.history.replaceState({}, document.title, path)
}

function storeTokens(data: TokenResponse): void {
  localStorage.setItem(LS.access, data.access_token)
  if (data.refresh_token) localStorage.setItem(LS.refresh, data.refresh_token)
  const expiresAt = Date.now() + (data.expires_in - 60) * 1000 // refresh 1 min early
  localStorage.setItem(LS.expires, String(expiresAt))
}

export function isLoggedIn(): boolean {
  return Boolean(localStorage.getItem(LS.refresh) || localStorage.getItem(LS.access))
}

async function refreshAccessToken(): Promise<string> {
  const refresh = localStorage.getItem(LS.refresh)
  if (!refresh) {
    logout()
    throw new Error('No refresh token — please log in again.')
  }
  const body = new URLSearchParams({
    client_id: CLIENT_ID,
    grant_type: 'refresh_token',
    refresh_token: refresh,
  })
  const res = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!res.ok) {
    logout()
    throw new Error('Session expired — please log in again.')
  }
  const data = (await res.json()) as TokenResponse
  storeTokens(data)
  return data.access_token
}

/** Return a valid access token, refreshing if expired/near-expiry. */
export async function getValidToken(): Promise<string> {
  const access = localStorage.getItem(LS.access)
  const expiresAt = Number(localStorage.getItem(LS.expires) ?? 0)
  if (access && Date.now() < expiresAt) return access
  return refreshAccessToken()
}

export function logout(): void {
  Object.values(LS).forEach((k) => localStorage.removeItem(k))
}
