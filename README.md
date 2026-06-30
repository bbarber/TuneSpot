# 🎵 Songless · your Spotify library

A [Songless](https://www.musicle.app/songless)/[Heardle](https://en.wikipedia.org/wiki/Heardle)-style
music guessing game that plays songs from **your own Spotify library**. Hear a
sliver of a track, name it in fewer seconds than you'd think you could, and
shuffle to a new song as many times as you like — **unlimited shuffles**.

- 🔐 **Log in with Spotify** (PKCE — no backend, no client secret)
- 📚 Song pool built from your **Liked Songs, Saved Albums, Top Tracks & Playlists**
- 🎚️ **Genre picker** (Pop, Rap, Rock, Metal, R&B, Country, Electronic, Indie, Latin — *no jazz/classical*)
- 🔥 Only **popular** tracks, heavily weighted toward your biggest hits
- 🔊 Snippets start at the **first loud moment** of the track (when Spotify's audio analysis is available; otherwise from 0:00)
- ⌨️ **Smart autocomplete** search across the whole Spotify catalog, just like Songless
- 🎧 Escalating snippets: **1s → 2s → 4s → 7s → 11s → 16s**

> **Requires Spotify Premium.** In-browser playback uses the Spotify Web
> Playback SDK, which only works for Premium accounts.

---

## 1. Create a Spotify app (one-time)

1. Go to the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and **Create app**.
2. Note the **Client ID** (you do **not** need the client secret — this app uses PKCE).
3. Under **Redirect URIs**, add every URL you'll run the app from, each ending in a trailing slash:
   - Local dev: `http://127.0.0.1:5173/`
   - GitHub Pages: `https://<your-username>.github.io/<your-repo>/`
   - Vercel/Netlify: `https://<your-app>.vercel.app/` (or your custom domain)
4. Under **APIs used**, select **Web API** and **Web Playback SDK**.

> ⚠️ Spotify requires loopback redirects to use `127.0.0.1`, **not** `localhost`.

## 2. Run locally

```bash
cp .env.example .env          # then paste your Client ID into VITE_SPOTIFY_CLIENT_ID
npm install
npm run dev                   # http://127.0.0.1:5173
```

## 3. Deploy

The app is a fully static SPA — host it anywhere. Three easy options:

### Option A — GitHub Pages (CI included)
1. Push this repo to GitHub.
2. Repo **Settings → Secrets and variables → Actions → New repository secret**:
   `VITE_SPOTIFY_CLIENT_ID` = your Client ID.
3. Repo **Settings → Pages → Build and deployment → Source = GitHub Actions**.
4. Push to `main`. The [`deploy`](.github/workflows/deploy.yml) workflow builds and
   publishes to `https://<user>.github.io/<repo>/`. Add that exact URL to your
   Spotify app's Redirect URIs.

### Option B — Vercel
Import the repo, set the env var `VITE_SPOTIFY_CLIENT_ID`, deploy. `vercel.json`
is already configured. Add the resulting URL to your Spotify Redirect URIs.

### Option C — Netlify
Import the repo, set `VITE_SPOTIFY_CLIENT_ID`, deploy. `netlify.toml` is included.

## Configuration

| Env var | Required | Description |
| --- | --- | --- |
| `VITE_SPOTIFY_CLIENT_ID` | ✅ | Your Spotify app's Client ID. |
| `VITE_SPOTIFY_REDIRECT_URI` | — | Override the OAuth redirect. Defaults to the current origin + base path. |
| `VITE_BASE` | — | Vite base path (set automatically to `/<repo>/` by the Pages workflow). |

OAuth scopes requested: `streaming`, `user-read-email`, `user-read-private`,
`user-modify-playback-state`, `user-read-playback-state`, `user-library-read`,
`user-top-read`, `playlist-read-private`, `playlist-read-collaborative`.

## How it works (short version)

1. **Auth** — Authorization Code + PKCE entirely in the browser.
2. **Pool** — Your library is fetched, deduped, popularity-backfilled, and tagged
   with genre buckets derived from *artist* genres (Spotify doesn't tag tracks).
   The result is cached in `localStorage` for 12h.
3. **Pick** — A weighted-random track (popularity³) is chosen for the genre. If
   audio analysis is available and the intro is quiet, it's skipped.
4. **Play** — The Web Playback SDK streams the track; we poll playback position
   and pause precisely to produce each snippet length.
5. **Guess** — Catalog autocomplete; a guess matches on track id *or* normalized
   title + shared artist (so remasters/alternate versions still count).

See [`CLAUDE.md`](./CLAUDE.md) for the full architecture map.

## A note on Spotify's API limits

Spotify deprecated 30-second `preview_url`s and the `audio-analysis` /
`audio-features` endpoints for **newly created** apps (late 2024). This app is
built around that reality:

- Playback uses the **Web Playback SDK** (full tracks, Premium) instead of previews.
- Loud-intro detection uses **audio analysis if your app has access**, and
  gracefully falls back to playing from `0:00` otherwise. Either way, shuffles
  are unlimited, so you can skip any dud.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server on `127.0.0.1:5173`. |
| `npm run build` | Type-check then build to `dist/`. |
| `npm run typecheck` | TypeScript check only. |
| `npm run preview` | Preview the production build locally. |

## License

MIT — personal project, do what you like.
