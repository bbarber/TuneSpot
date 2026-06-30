# CLAUDE.md

Guidance for working in this repo.

## What this is

A static, client-only React + TypeScript SPA: a Heardle/Songless clone that
plays snippets from the signed-in user's **own Spotify library**. No backend —
auth is Spotify Authorization Code + PKCE in the browser, and playback uses the
Spotify Web Playback SDK (requires Premium).

## Commands

```bash
npm run dev        # dev server at http://127.0.0.1:5173 (must be 127.0.0.1, not localhost)
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + vite build -> dist/
npm run preview    # serve the production build
```

There are no automated tests; `npm run build` (which type-checks first) is the
gate. CI runs it on every push/PR.

## Architecture

Strict separation: **`lib/` is framework-agnostic logic, `components/` is
presentational, `hooks/` is the glue/state.** UI never calls `fetch` directly —
everything goes through `lib/`.

```
src/
  types.ts              Shared domain types (Track, SongPool, IntroResult, ...).
  lib/
    config.ts           Env-derived config: CLIENT_ID, REDIRECT_URI, SCOPES, snippet stages.
    auth.ts             PKCE login, code exchange, token storage + refresh, logout.
    apiClient.ts        api()/paginate(): auth header, 401-refresh + 429-backoff retry, SpotifyApiError.
    spotifyTypes.ts     Minimal raw API response shapes.
    library.ts          Library fetchers (liked/albums/top/playlists), normalizeTrack, genre + popularity enrichment.
    search.ts           Catalog search for autocomplete.
    analysis.ts         Loud-intro detection via audio-analysis; self-disables on 403/404.
    genres.ts           GENRES buckets + keyword mapping (artist genres -> bucket keys).
    matching.ts         isSameSong(): id match OR normalized-title + shared-artist.
    pool.ts             buildPool() (+ 12h localStorage cache), candidatesFor(), pickWeighted().
    player.ts           Web Playback SDK wrapper; playSnippet() polls position then pauses.
  hooks/
    useAuth.ts          Handles the OAuth redirect on load; exposes status/logout.
    useGame.ts          The game state machine (pick/play/guess/skip/shuffle, streak).
  components/
    Login, Setup, PoolBuilder, GenreSelect, Game, SearchBox, Reveal
  App.tsx               Step router: setup -> building -> genre -> game.
  vite-env.d.ts         Vite env types + minimal Spotify Web Playback SDK typings.
```

### Flow
1. `useAuth` exchanges the `?code=` redirect → tokens in `localStorage`.
2. `Setup` chooses sources + popularity floor → `PoolBuilder` runs `buildPool`.
3. `buildPool` fetches/dedupes/enriches tracks, attaches genre buckets, caches.
4. `GenreSelect` shows per-bucket counts; picking a genre enters `Game`.
5. `useGame` picks a weighted-random track, finds a loud start, plays escalating
   snippets, and scores guesses via `isSameSong`.

## Key constraints & decisions

- **Premium required.** Playback is the Web Playback SDK; Free accounts can't play.
- **No `preview_url`, no `audio-features`.** Deprecated for new apps (late 2024).
  `analysis.ts` treats `audio-analysis` as best-effort and sets a module-level
  `analysisDisabled` flag after the first 403/404 so we stop retrying.
- **Genres are artist-level.** Spotify doesn't tag tracks; we bucket artist
  genres by keyword in `genres.ts`. Jazz/classical have no bucket → excluded.
- **Popularity weighting** is `popularity³` in `pickWeighted` ("heavily weight
  popular" per product intent). The popularity *floor* is a separate UI filter.
- **Snippet timing** is done by polling `getCurrentState().position` and pausing,
  not `setTimeout`, to stay accurate despite stream-startup latency.
- **Hosting is static.** `base` is env-driven (`VITE_BASE`) so the same build
  works at a domain root or a GitHub Pages subpath. `REDIRECT_URI` defaults to
  `origin + import.meta.env.BASE_URL`.

## Conventions

- TypeScript strict; no `any` in new code. Use the types in `types.ts`.
- Add new Spotify calls as helpers in the relevant `lib/` module via `api()` /
  `paginate()` — don't call `fetch` from components/hooks.
- Tune game feel via `SNIPPET_STAGES_MS` / `DEFAULT_MIN_POPULARITY` in `config.ts`.
- Add genres by extending `GENRES` in `genres.ts` (key + emoji + keywords).

## Gotchas

- Redirect URIs must match Spotify dashboard **exactly**, trailing slash included,
  and loopback must be `127.0.0.1`.
- `tsconfig.node.json` covers `vite.config.ts` only; app code is under `tsconfig.json`.
- The pool cache key is `sl_pool_v1` — bump it if the cached shape changes.
