# External services

`notes.md` originally required the harness to be *"auto-contenido, es decir, no debe depender de
ningún servicio externo"*. Taken literally that is impossible: cross-provider verification requires
more than one model provider, and a GIS app that shows satellite imagery requires a satellite
imagery provider.

The requirement was reinterpreted with the project owner as:

> **No proprietary SaaS backend of our own, and no circular dependencies.** Everything lives in the
> repository and runs locally. Model providers are pluggable. Every external service that *is* used
> is declared here, explained on stage, and has a defined failure mode.

This document is that declaration.

## Services used

| Service | Used for | Cost | Secret required | Failure mode |
|---|---|---|---|---|
| **Vantor Hub API** (`api.maxar.com`) | Vivid Mosaic 30 cm basemap, Discovery STAC search, Raster Analytics | Account entitlement | `VANTOR_API_KEY` | Fall back to recorded fixtures |
| **Vercel** | Static hosting + serverless proxies | Free tier | Deploy token (Vercel-managed) | Run the demo from `localhost` |
| **Groq** (`api.groq.com`) | Runtime LLM: natural language → structured query and IPE recipe | Free tier, no credit card | `GROQ_API_KEY` | Fall back to the deterministic parser |
| **GitHub** | Source hosting, Actions, Pages mirror | Free | SSH key (`personal-github`) | None — not needed at runtime |
| **Devin CLI model providers** (Anthropic, OpenAI, Google, Cognition) | The harness itself: implementation and cross-provider verification | Existing plan | Managed by the CLI | Verification degrades to deterministic gates only |
| **OpenStreetMap / MapLibre tiles** | Fallback basemap when no Vantor key is present | Free | None | Map renders without a basemap |
| **npm registry via pnpm** | Dependencies | Free | None | Lockfile is committed |

## Documented but not implemented

| Service | Why it was considered | Why it is not used |
|---|---|---|
| **Maxar Open Data** (`maxar-opendata.s3.amazonaws.com`) | Public STAC catalogue, no authentication, 55+ event collections, `CC-BY-NC-4.0` | It is a *static* catalogue, not a STAC API, and **it has no Colombia coverage**. Recorded fixtures from the real Vantor API are a better offline fallback because they contain Colombia. The `CatalogPort` interface is designed so this adapter can be added later. |
| **OpenRouter** | Alternative free LLM gateway | Free variants are capped at 50 requests/day without purchased credits — not enough for a day of development plus a live demo. Remains selectable via `LLM_BASE_URL`. |
| **Google Gemini** | Generous free tier | Groq was chosen for speed (sub-second responses matter on stage) and for open-weight models. Remains selectable via `LLM_BASE_URL`. |

## Why Groq

The runtime LLM is a dependency of the **app**, not of the harness. Selection criteria were: free
without a credit card, OpenAI-compatible (so the provider is a one-line change), supports structured
outputs and tool calling, and fast enough for a live demo.

Groq meets all four. Free-tier limits at time of writing: 30 RPM / 1,000 requests per day on
`openai/gpt-oss-20b`, 30 RPM / 14,400 per day on `llama-3.1-8b-instant`, 60 RPM on `qwen/qwen3-32b`.
Limits are per organisation, not per key.

Because the interface is OpenAI-compatible, `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY` are enough
to swap in OpenRouter, Gemini's compatibility endpoint, or a local model.

## No circular dependencies

The dependency direction is strictly one-way:

```
harness (.devin/, scripts/)  →  builds  →  Mirador (apps/, api/)  →  calls  →  Vantor, Groq
```

- The harness never calls Vantor or Groq. It has no runtime dependency on the app it produces.
- The app never invokes the harness. It does not know the harness exists.
- Neither depends on a service that we operate.

This is what makes the claim "the harness built this app" verifiable rather than circular: the
harness is the tool, the app is the artefact, and the evidence is in `specs/001-mirador/`.

## Secret handling

- Secrets live only in `.env` (git-ignored) locally and in Vercel environment variables in
  production. `.env.example` documents the variable names and contains no values.
- **No secret is ever exposed to the browser.** All Vantor and LLM calls are proxied server-side.
  This is not optional: Raster Analytics accepts the API key as a query string parameter, so a
  client-built URL would leak the key into page source, browser history and CDN logs.
- A `PreToolUse` hook (`scripts/secret-guard.sh`) blocks writing credential-shaped strings into
  tracked files.
- Key values are never printed to logs, terminal output or commit messages.

## Attribution obligations

- Vantor imagery and basemaps: per the account's licence agreement.
- Maxar Open Data, if the adapter is ever implemented: `CC-BY-NC-4.0`, attribution required,
  non-commercial use only.
- OpenStreetMap: `ODbL`, attribution required in the map UI.
