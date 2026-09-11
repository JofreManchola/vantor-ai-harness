# ADR 0002 — Proxy all Vantor calls server-side and decode GeoTIFF on the server

- **Status:** accepted
- **Date:** 2026-09-10

## Context

Mirador needs three things from Vantor Hub:

1. **Vivid Mosaic 30 cm** basemap tiles (WMTS).
2. **Discovery** STAC search results.
3. **Raster Analytics** processed imagery — the "exploit image" capability, where the agent composes
   a processing recipe (`bands`, `dra`, `acomp`, `hd`) from a natural-language intent.

Two hard constraints shape the design.

**Constraint 1 — the API key travels in the query string.** Raster Analytics is designed to be
consumed by GDAL and tile clients, so it accepts `?maxar_api_key=...`. If the browser built these
URLs, the key would be visible in page source, in `devtools`, in browser history, and in any
intermediate CDN or proxy log. The deployment target is a public URL. This is disqualifying.

**Constraint 2 — Raster Analytics returns a virtual GeoTIFF, not tiles.** There is no WMTS or
`{z}/{x}/{y}` endpoint; the documented API surface is "get a byte range from a virtual GeoTIFF from
an IPE function". A single collect can be enormous — `gdalinfo` on the documented example reports
43,762 × 137,641 pixels. Consuming it means HTTP range reads and client-side decoding.

## Decision

**All Vantor traffic goes through Vercel serverless functions. The browser never holds a key and
never decodes a GeoTIFF.**

```
browser  →  /api/basemap   →  Vantor WMTS            (tile passthrough)
browser  →  /api/catalog   →  Vantor Discovery       (STAC search)
browser  →  /api/raster    →  Vantor Raster Analytics (range reads → PNG + bounds)
browser  →  /api/nl2query  →  Groq                   (intent → structured query / IPE recipe)
```

Specifically for imagery: `/api/raster` composes the IPE URL, reads the virtual GeoTIFF with
`geotiff.js` **in Node**, selects an appropriate overview level from `ortho-with-overviews`, and
returns a **PNG plus its geographic bounds**. The browser adds that as an image overlay on MapLibre.

## Rationale

Doing the decode server-side solves four problems with one decision:

1. **Secret containment.** The key never leaves the server. Non-negotiable, and sufficient on its own.
2. **CORS.** `api.maxar.com` is not obliged to send permissive CORS headers for range requests from
   an arbitrary origin. Server-side, CORS does not apply.
3. **Client cost.** Decoding a multi-gigapixel raster in a browser tab during a live demo, over
   conference wifi, is not a risk worth taking. `ortho-with-overviews` makes reading a low-resolution
   pyramid level cheap, but the decode still belongs somewhere with a predictable CPU budget.
4. **Cacheability.** A PNG response is trivially cacheable by URL; a stream of range reads is not.

The same pipeline serves both the cheap `browse` preview and the full IPE composition, so the cost of
building it is paid once.

## Consequences

**Positive**

- No credential ever reaches the client.
- The browser code stays simple: fetch JSON, fetch PNG, draw.
- Responses are cacheable, which matters when the same demo query is run repeatedly during rehearsal.

**Negative**

- Serverless execution time and memory become a constraint. Mitigations: request modest AOIs, prefer
  higher overview levels, and keep pre-generated PNGs as a rehearsed fallback.
- The proxy is a single point of failure for the live demo. Mitigation: recorded fixtures allow the
  entire app to run offline.
- Tile passthrough for the basemap adds latency versus hitting Vantor directly. Acceptable, and
  unavoidable given constraint 1.

## Fallbacks

| Failure | Response |
|---|---|
| No `VANTOR_API_KEY` | Basemap falls back to OSM; catalogue and imagery served from recorded fixtures |
| Raster Analytics slow or failing | Serve pre-generated PNGs for the rehearsed demo AOIs |
| Serverless timeout | Reduce AOI, increase overview level |
| No network at all | Run entirely from fixtures |
