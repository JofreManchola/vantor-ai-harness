# Spec 002 — Real geospatial UX

## Problem

Mirador's UI is intentionally minimal after the 24-hour build. The map shows
results and overlays, but the user cannot draw an AOI, measure on the map,
adjust layer visibility, export metadata, share a map state, or operate the
app with a keyboard. This spec adds a basic but functional layer of
geospatial UX without touching the Vantor API surface.

## Acceptance criteria

1. **AC1 — Layer opacity and ordering.** The side panel lists active map
   layers (basemap, footprints, selected overlay) with an opacity slider per
   layer and up/down buttons to reorder overlay layers. Changes are reflected
   immediately on the map.
2. **AC2 — AOI drawing.** A "Dibujar AOI" button toggles draw mode. Clicks on
   the map add polygon vertices; a double-click or an explicit "Cerrar" button
   closes the polygon. The AOI is rendered as a translucent fill + outline.
   A "Borrar AOI" button clears it and exits draw mode.
3. **AC3 — Distance measurement.** A "Medir" button toggles measure mode.
   Clicks on the map drop segments; the cumulative geodesic distance is shown
   in the panel. A "Limpiar medición" button clears segments.
4. **AC4 — Metadata export.** A "Exportar GeoJSON" button downloads a
   `mirador-results.geojson` file containing the current search result
   FeatureCollection (or a fallback message when no results exist).
5. **AC5 — Permalink to map state.** The URL query string is synchronized with
   `{query, selected, intent, zoom, center, layers}` state. Reloading the URL
   restores the same query, selected item, intent string, map view, and active
   overlay if available.
6. **AC6 — Keyboard navigation.** Focusable controls have visible focus rings.
   Documented shortcuts: `/` focuses the search box, `Escape` clears active
   modes and dialogs, `Enter` submits the focused input, arrow keys move focus
   through result cards.
7. **AC7 — Accessibility pass.** All buttons and inputs carry `aria-label` or
   associated visible text, the busy state is announced via `aria-live`, and a
   skip link moves focus from the top of the panel to the map.
8. **AC8 — Build and tests.** `pnpm verify` (lint, typecheck, test, build)
   remains green. No new runtime dependencies are added.

## Validation commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
# Manual: pnpm dev → draw AOI → measure → adjust opacity → export GeoJSON →
# copy URL, reload, verify state restoration.
```

## Interfaces

No new backend interfaces. Client-only additions:

- `LayerConfig { id: string; label: string; opacity: number; before?: string }`
- `AoiState { mode: 'idle' | 'drawing'; points: [number, number][]; closed: boolean }`
- `MeasureState { mode: 'idle' | 'measuring'; points: [number, number][]; distanceKm: number }`

## Out of scope

- Editing polygon vertices after closure.
- Area measurement for the AOI (perimeter/distance only; area can be added
  later).
- Persistent user accounts or saved projects.
- Mobile/touch-specific gesture controls.
- Undo/redo history.
- Print layout or PDF export.
