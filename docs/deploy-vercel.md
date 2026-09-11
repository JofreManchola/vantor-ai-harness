# Deploying to Vercel

The repo is deploy-ready: `vercel.json` sets `buildCommand: pnpm build` and
`outputDirectory: dist`, and `scripts/assemble-dist.mjs` produces

```
dist/index.html    landing
dist/app/          Mirador (vite build, base /app/)
dist/slides/       slide deck (vite build, base /slides/)
api/*.ts           serverless functions (picked up automatically)
```

`functions.includeFiles: fixtures/**` ships the recorded fixtures into every
function bundle so the offline fallback works in production too.

## One-time steps (require the account owner)

1. Import the repo at vercel.com/new → pick `vantor-ai-harness` → framework
   preset **Other** → leave build/output as detected from `vercel.json`.
2. Add Environment Variables (Production + Preview):
   - `VANTOR_API_KEY` — from hub.vantor.com
   - `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` — Groq (or another
     OpenAI-compatible provider)
   - Leave `MIRADOR_FORCE_FIXTURES` unset (or `0`) for live mode.
3. Deploy. Verify in an incognito window:
   - `/` landing, `/app/` Mirador with Vivid basemap, `/slides/` deck,
     `/api/health` → `{"mode":"live"}`.

## If Vercel is unavailable

`pnpm build && npx serve dist` serves the static tier; the `api/` functions
need a Node host (the same Web-standard handlers run under
`node scripts/dev-api.mjs` for a fully local demo).
