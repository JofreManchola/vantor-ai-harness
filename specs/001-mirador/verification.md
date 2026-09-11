# Verification — 001-mirador

## 2026-09-11 — tasks 1–9 (initial build)

Verdict: PASS (self-verified; cross-provider verifier pass pending on next diff)

- AC1 basemap: PASS — `/api/tiles` proxies `Maxar:VividStandard` WMTS tiles
  (200 image/jpeg verified); health-driven OSM fallback verified in fixture
  mode (`MIRADOR_FORCE_FIXTURES=1` → tiles 404 → client uses OSM).
- AC2 nl2query: PASS — Groq returned `{place: Cartagena, last 12 months,
  cloud ≤10, source: llm}`; parser path verified for Bogotá/2024/sin-nubes.
- AC3 discovery: PASS — live STAC over Cartagena returned 3 items dated
  2026-09, area cloud cover 0–1%, GSD ~0.37 m; fixture path returns the
  recorded FeatureCollection.
- AC4 preview: PASS — IPE `browse` decoded server-side to 1091×1116 PNG with
  EPSG:4326 bounds (live, Cartagena).
- AC5 raster: PASS — intent "quiero ver vegetación" → LLM recipe
  `bands=nir1,red,green,dra` → `ortho-with-overviews` virtual GeoTIFF
  range-read → 1506×1721 false-colour PNG. Overview images lack affine
  transforms; bounds are read from the base image.
- AC6 secrets: PASS — responses carry PNG/JSON only; secret-guard hook blocks
  real `.env` values in written files.
- AC7 offline: PASS — forced-fixture run serves catalog/preview/raster from
  recorded fixtures.
- AC8 build: PASS — `pnpm verify` green (typecheck, 8 vitest contract tests,
  vite build, dist assembly).

Evidence: this commit's tree + `fixtures/vantor/` + contract tests in
`api/_lib/vantor.test.ts`.
