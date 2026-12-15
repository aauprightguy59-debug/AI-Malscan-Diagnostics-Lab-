# Deploying AI-MalScan Suite V1.0 (Live AI)

AI-MalScan is a **full-stack** app: a React front-end + an Express server that exposes the
AI endpoints (`/api/diagnose`, `/api/records`, …) and calls Google **Gemini** for live vision
diagnosis.

## ⚠️ Two hosting realities

| Host | What runs | AI behaviour |
|------|-----------|--------------|
| **GitHub Pages** (this repo's `deploy.yml`) | Static front-end only | Uses the **on-device browser diagnostic engine** (no backend, works offline) |
| **Node host** (Render / Railway / VPS) | Express `server.ts` + React | Uses **live Gemini AI** when `GEMINI_API_KEY` is set |

GitHub Pages is **static**, so it cannot run the Express backend or call Gemini — that's why
the live-AI experience needs a Node host. The front-end gracefully falls back to the on-device
engine when the API is unavailable, so the Pages demo still works.

## Run with live AI (Node host)

1. Build + start (already scripted):
   ```bash
   npm install
   npm run build      # builds dist/ (front-end) + dist/server.cjs (server)
   npm start          # node dist/server.cjs  — serves the app AND /api/* with Gemini
   ```
2. Set the API key as an **environment variable on the host** (never commit it):
   ```
   GEMINI_API_KEY = <your Google AI Studio key>   # https://aistudio.google.com/apikey
   PORT = 3000                                     # host usually injects this
   ```
3. Health check: `GET /api/health` → `{"status":"ok","api_key_configured":true}`.
   A `POST /api/diagnose` response with `"source":"gemini_3.5_flash_lite"` confirms live AI.

## Local development

```bash
npm run dev          # tsx server.ts  → http://localhost:3000
```
Create a `.env` in the project root (git-ignored):
```
GEMINI_API_KEY="AIza..."
```

## Security

- `.env` is **git-ignored** — the key is never committed.
- Never bake the key into the front-end bundle. All Gemini calls go through the server.
- The `deploy.yml` GitHub Pages workflow only publishes static files (no secrets).
