# Spec 001 — Mirador

## Problem

A live-demoable GIS web app that proves the talk's thesis: natural-language
intent → structured geospatial query → discovery → on-demand processing →
visual result, all over Colombian territory, all through Vantor Hub APIs, with
no secret reaching the browser.

## Acceptance criteria

1. **AC1 — Basemap.** The map loads with the Vantor `Maxar:VividStandard`
   (30 cm) WMTS layer via `/api/tiles/{z}/{x}/{y}`; without `VANTOR_API_KEY`
   it falls back to OSM raster tiles and says so in the UI.
2. **AC2 — NL query.** A Spanish query ("imágenes recientes de Cartagena con
   pocas nubes") is translated to structured params `{bbox|place, datetime,
   maxCloudCover}` by `/api/nl2query`. With no `LLM_API_KEY` the deterministic
   parser produces an equivalent result for known places.
3. **AC3 — Discovery.** `/api/catalog/search` returns a normalized
   FeatureCollection: footprint geometry, datetime, platform, gsd,
   `eo:cloud_cover`, `area:cloud_cover_percentage`, browse availability.
   Fallback: `fixtures/vantor/discovery-search-aoi.json`.
4. **AC4 — Preview.** Selecting a result calls `/api/preview?item=<id>`,
   which range-reads the item's browse GeoTIFF (or IPE `browse`) server-side
   and returns `{png: dataURL|binary, bounds}`. Rendered as a MapLibre image
   overlay.
5. **AC5 — IPE composition.** `/api/raster` accepts `{item, intent}` where
   intent maps to IPE params (`acomp`, `hd`, `dra`, `bands`). Returns PNG +
   bounds. The mapping intent→params is produced by the LLM with a
   deterministic table as fallback. Never claims NDVI/NDWI.
6. **AC6 — Secrets.** No secret in any client bundle or `/api` response;
   `grep` of build output for env values finds nothing.
7. **AC7 — Offline mode.** With both keys unset, `pnpm dev` serves the app
   entirely from fixtures: map loads (OSM), search returns fixture items,
   preview/raster return recorded PNGs.
8. **AC8 — Build.** `pnpm -r build` and `pnpm -r test` pass clean on Node ≥20.

## Validation commands

```bash
node scripts/validate-vantor.mjs --fixtures   # endpoints + fixtures (live if key set)
pnpm -r build                                  # AC8
pnpm -r test                                   # AC8, contract tests vs fixtures
curl localhost:3000/api/health                 # reports key presence, never values
# Manual: pnpm dev → query in Spanish → footprints → preview → IPE overlay
```

## Interfaces

- `BasemapPort.tileUrlTemplate(): string` → `'/api/tiles/{z}/{x}/{y}.jpeg'` or OSM
- `CatalogPort.search(params): Promise<FeatureCollection>`
- `ProcessingPort.preview(itemId): Promise<{bounds, pngBytes}>`
- `ProcessingPort.compose(itemId, ipeParams): Promise<{bounds, pngBytes}>`
- `LlmPort.parseQuery(text): Promise<QueryParams>` and `ipeRecipe(text): Promise<IpeParams>`

## Out of scope

Ordering, tasking, 3D, drawing tools, auth, multi-user, mobile layout polish,
NDVI/NDWI indices, change-monitoring UI (endpoint verified; UI is Tier 2).
