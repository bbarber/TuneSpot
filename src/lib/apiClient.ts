// Low-level Spotify Web API client: auth header injection, token-refresh retry,
// and 429 rate-limit backoff. Everything else builds on `api()`.

import { getValidToken } from './auth'

const BASE = 'https://api.spotify.com/v1'

export class SpotifyApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'SpotifyApiError'
    this.status = status
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

interface ApiOptions {
  method?: 'GET' | 'PUT' | 'POST' | 'DELETE'
  body?: unknown
  _retry?: number
}

export async function api<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  const { method = 'GET', body, _retry = 0 } = opts
  const token = await getValidToken()
  const res = await fetch(path.startsWith('http') ? path : `${BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  if (res.status === 429 && _retry < 3) {
    const wait = Number(res.headers.get('Retry-After') || 1)
    await sleep((wait + 0.5) * 1000)
    return api<T>(path, { method, body, _retry: _retry + 1 })
  }
  if (res.status === 401 && _retry < 1) {
    return api<T>(path, { method, body, _retry: _retry + 1 })
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new SpotifyApiError(res.status, `Spotify API ${res.status}: ${text.slice(0, 200)}`)
  }
  if (res.status === 204) return null as T
  const ct = res.headers.get('content-type') || ''
  return (ct.includes('application/json') ? await res.json() : null) as T
}

/** Generic cursor pagination over Spotify "paging object" endpoints. */
export async function paginate<TItem>(
  firstPath: string,
  max = Infinity,
  pick: (data: { items?: TItem[]; next?: string | null }) => TItem[] = (d) => d.items ?? []
): Promise<TItem[]> {
  const out: TItem[] = []
  let next: string | null = firstPath
  while (next && out.length < max) {
    const data: { items?: TItem[]; next?: string | null } = await api(next)
    out.push(...pick(data))
    next = data.next ?? null
  }
  return out.slice(0, max)
}
