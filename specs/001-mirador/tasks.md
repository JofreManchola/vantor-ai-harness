# Tasks — 001-mirador

1. [x] Workspace scaffold: `apps/web` (Vite+React+TS+MapLibre), `api/` functions, root vercel.json
2. [x] `/api/tiles` proxy → Vivid WMTS (OSM fallback) — AC1
3. [x] `/api/catalog/search` → Discovery STAC normalize (fixture fallback) — AC3
4. [x] `/api/nl2query` → LLM parse + deterministic fallback — AC2
5. [x] `/api/preview` → browse GeoTIFF → PNG+bounds server-side — AC4
6. [x] `/api/raster` → intent→IPE recipe → PNG+bounds — AC5
7. [x] Web UI: map, query box, result list, preview overlay, intent box — AC1-AC5
8. [x] Fixture-mode offline run — AC7 (`MIRADOR_FORCE_FIXTURES=1` verified)
9. [x] Contract tests vs fixtures + build clean — AC6, AC8

Verification: live-tested against real API on 2026-09-11 — LLM recipe
generation (Groq), Discovery over Cartagena, IPE browse preview and
ortho-with-overviews false-colour composition all returned real data.
