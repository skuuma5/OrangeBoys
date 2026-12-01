# OrangeBoys Player Backend Deployment Guide (Render + Vercel)

## 1. Architecture Overview

OrangeBoys separates stream discovery/aggregation from the main Next.js web application while keeping the existing Native Player interface unchanged:

- **Vercel (Main Website + Playback Proxy + Subtitles):**
  - Hosts the Next.js frontend, auth, Prisma/PostgreSQL integration, TMDB catalog pages, `/api/player/proxy`, `/api/player/subtitle`, and `/api/player/report`.
  - `/api/player/sources` and `/api/player/providers` forward authenticated server-to-server requests to Render when `PLAYER_BACKEND_URL` is configured, then preserve `/api/player/proxy` URL rewriting for VixSrc HLS streams.
- **Render (Standalone Player Extraction Backend):**
  - Hosts `player-backend/server.ts` (compiled to `dist-player-backend/player-backend/server.js`) from the **same repository**.
  - Reuses all existing extraction, validation, ranking, health tracking, SSRF protection (`lib/player/security/ssrf.ts`), OpenSubtitles discovery, and report-token minting modules in `lib/player/`.

## 2. How Vercel Communicates with Render

1. Browser calls `GET https://<your-vercel-domain>/api/player/sources?type=...&tmdbId=...`
2. Vercel validates the query, applies Vercel-side rate/concurrency limits, and sends a server-to-server request:
   - `GET https://<your-render-service>.onrender.com/sources?...`
   - Header: `x-player-backend-secret: <PLAYER_BACKEND_SECRET>` (never exposed to browsers)
3. Render validates the secret using `crypto.timingSafeEqual`, runs `aggregateSources()`, and returns the `AggregationResponse` JSON.
4. Vercel rewrites playable `vixsrc` URLs to `/api/player/proxy?url=...` on the Vercel origin and returns the payload to the Native Player.
5. Relative OpenSubtitles URLs (`/api/player/subtitle?provider=opensubtitles&fileId=...`) continue resolving against the Vercel domain.

> **Report Tokens:** Render mints `reportToken` values and Vercel verifies them in `/api/player/report`. Both services must share the exact same `PLAYER_REPORT_SECRET`. Replay protection remains instance-local on Vercel warm instances.

## 3. Render Web Service Configuration

Create a **Web Service** on Render connected to this GitHub repository:

- **Runtime:** `Node`
- **Root Directory:** *(leave blank / repository root)*
- **Build Command:**
  ```bash
  npm ci --include=dev && npm run player-backend:build
  ```
  *(Uses `--include=dev` so `typescript` is available to compile `player-backend/tsconfig.json` even when `NODE_ENV=production` is set.)*
- **Start Command:**
  ```bash
  npm run player-backend:start
  ```
  *(Runs `node dist-player-backend/player-backend/server.js`, binding to `0.0.0.0:$PORT`.)*
- **Health Check Path:** `/health`

## 4. Required Environment Variables

Use strong random secrets (for example, `openssl rand -hex 32`). Never expose these in client code or `NEXT_PUBLIC_*` variables.

### Render Environment Variables
| Variable | Required | Purpose |
|---|---|---|
| `NODE_ENV` | Yes (`production`) | Production runtime mode |
| `PLAYER_BACKEND_SECRET` | Yes | Shared secret validated via `x-player-backend-secret` |
| `PLAYER_REPORT_SECRET` | Recommended | Must match Vercel so `reportToken` verification succeeds |
| `OPENSUBTITLES_API_KEY` | Recommended | Required for `aggregateSources()` to include OpenSubtitles tracks |
| `OPENSUBTITLES_USER_AGENT` | Optional | Custom OpenSubtitles API user-agent (defaults to `OrangeBoysPlayer v1.0`) |

### Vercel Environment Variables
| Variable | Required | Purpose |
|---|---|---|
| `PLAYER_BACKEND_URL` | Yes | Base URL of Render service (e.g. `https://orangeboys-player.onrender.com`) |
| `PLAYER_BACKEND_SECRET` | Yes | Must match Render `PLAYER_BACKEND_SECRET` |
| `PLAYER_REPORT_SECRET` | Recommended | Must match Render `PLAYER_REPORT_SECRET` |
| `OPENSUBTITLES_API_KEY` | Recommended | Required by `/api/player/subtitle` on Vercel to download & convert VTTs |

Keep all existing Vercel variables (`DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `TMDB_API_KEY`, etc.) unchanged.

## 5. Verification Commands

Replace placeholders with your actual service URL and secret:

### Test `/health` (public)
```bash
curl -sS https://YOUR-RENDER-SERVICE.onrender.com/health
```
Expected: HTTP `200` with `{"status":"ok","service":"orangeboys-player-backend",...}`.

### Test `/sources` (protected)
- **Unauthorized check (must return `401`):**
  ```bash
  curl -i "https://YOUR-RENDER-SERVICE.onrender.com/sources?type=movie&tmdbId=299534"
  ```
- **Authorized check (movie & TV):**
  ```bash
  curl -sS -H "x-player-backend-secret: YOUR_PLAYER_BACKEND_SECRET" \
    "https://YOUR-RENDER-SERVICE.onrender.com/sources?type=movie&tmdbId=299534"

  curl -sS -H "x-player-backend-secret: YOUR_PLAYER_BACKEND_SECRET" \
    "https://YOUR-RENDER-SERVICE.onrender.com/sources?type=tv&tmdbId=42009&season=1&episode=1"
  ```

### Check Provider Errors & Health
- Direct on Render:
  ```bash
  curl -sS -H "x-player-backend-secret: YOUR_PLAYER_BACKEND_SECRET" \
    "https://YOUR-RENDER-SERVICE.onrender.com/providers"
  ```
- Through Vercel (reflects Render when `PLAYER_BACKEND_URL` is configured):
  ```bash
  curl -sS https://YOUR-VERCEL-DOMAIN/api/player/providers
  ```
Inspect `health.lastError` and `providerErrors` in `/sources` for sanitized upstream status codes (e.g., `HTTP 403` from VixSrc or `HTTP 428` on VidLink MP4 probes).

## 6. Timeouts & Render Cold Starts

The Vercel-to-Render `/sources` path uses tiered timeouts to tolerate Render free-tier cold starts and parallel provider probes:

- **Vercel `/api/player/sources` (`app/api/player/sources/route.ts`):** `export const maxDuration = 60;` (60 seconds). Supported by Next.js 14 and Vercel Hobby/Pro plans (Vercel allows up to 300s with Fluid Compute enabled, or 1–60s on standard Hobby; ensure Fluid Compute is enabled in Vercel **Project Settings → Functions** if deploying on a legacy 10s-capped Hobby configuration).
- **Vercel remote backend client (`lib/player/engine/remote-backend.ts`):** `45,000ms` (45 seconds) default timeout for `fetchSourcesFromRemoteBackend`, giving Render free-tier cold starts headroom while failing inside Vercel's `60s` ceiling.
- **Render server (`player-backend/server.ts`):** `server.requestTimeout = 30_000` (30 seconds) so parallel extraction and stream validation finish well before Vercel's 45s client abort.

## 7. Troubleshooting Render Downtime & Errors

- **Vercel returns `504 Player backend timed out`:** Render free-tier services sleep after inactivity (a slow cold start plus extraction can still exceed 45s) or an upstream provider stalled. Retry after wake-up or use an always-on Render plan.
- **Vercel returns `502 Player backend authentication failed`:** `PLAYER_BACKEND_SECRET` differs between Vercel and Render (check trailing spaces/newlines).
- **Vercel returns `502 Player backend unavailable`:** `PLAYER_BACKEND_URL` is wrong, Render service is crashed, or Render `/health` is failing. Check Render service logs.
- **Sources are returned with `playable: false`:** This means upstream providers blocked requests from Render IPs (e.g. Cloudflare `HTTP 403`) or rejected browser probes (`HTTP 428`). The validator intentionally refuses to mark unverified streams as playable.

## 8. Reverting to the Previous Architecture

To roll back immediately without redeploying code:
1. In the Vercel project settings, remove `PLAYER_BACKEND_URL` (or leave it empty) and redeploy.
2. When `PLAYER_BACKEND_URL` is unset, `app/api/player/sources/route.ts` and `app/api/player/providers/route.ts` automatically fall back to running `lib/player` locally inside Vercel.
