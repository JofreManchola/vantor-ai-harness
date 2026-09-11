# Vantor Hub endpoints — verified against the live API

Verified 2026-09-10 with a real account key. Re-run any time with:

```bash
node scripts/validate-vantor.mjs --fixtures
```

All endpoints live on `api.maxar.com` (the host kept the Maxar name after the
Vantor rebrand — see [vantor-vs-maxar.md](vantor-vs-maxar.md)). Authenticate with
the `maxar-api-key` header or the `maxar_api_key` query parameter. Keys expire
180 days after creation.

## Discovery (STAC)

```
GET https://api.maxar.com/discovery/v1/catalogs/imagery/search
    ?bbox=<minLon,minLat,maxLon,maxLat>
    &datetime=<from>/<to>
    &limit=<n>
    &area-based-calc=true
```

- Returns a STAC `FeatureCollection`. `area-based-calc=true` adds
  `area:cloud_cover_percentage` and `area:avg_off_nadir_angle` computed **within
  the AOI**, not for the whole strip — much more useful for small AOIs.
- Each item carries a `browse` asset (a small GeoTIFF thumbnail) and `order-*`
  links into the Ordering API.
- Sub-catalogs: `imagery`, `basemaps`, `analytics`, `3d`, browsable at
  `/discovery/v1/catalogs/{id}`.
- **Gotcha:** `GET /discovery/v1` (root catalog) returns 404 — go straight to a
  sub-catalog or `/search`.

## Streaming Basemaps (Vivid Mosaic)

WMTS (GeoWebCache):

```
GET https://api.maxar.com/basemaps/v1/ogc/gwc/service/wmts
    ?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0
    &LAYER=Maxar:VividStandard
    &TILEMATRIXSET=EPSG:3857&TILEMATRIX=EPSG:3857:<z>
    &TILEROW=<y>&TILECOL=<x>&FORMAT=image/jpeg
```

Confirmed layers (GetCapabilities):

| Layer | Product |
|---|---|
| `Maxar:VividStandard` | Vivid Standard, 30 cm HD |
| `Maxar:VividAdvanced15` | Vivid Advanced, 15 cm HD |
| `Maxar:VividBasic` | Vivid Basic |
| `Maxar:Imagery`, `Maxar:EnhancedImagery`, `Maxar:EnhancedAccuracy`, `Maxar:FinishedFeature`, `Maxar:RasterFeature` | other streaming layers |

WMS is at `/basemaps/v1/ogc/wms`, WFS at `/basemaps/v1/ogc/wfs`, seamlines under
`/basemaps/v1/seamlines/...`. TileMatrixSets: `EPSG:3857`, `EPSG:4326` (+ `x2`
retina variants).

## Raster Analytics (IPE — Image Processing Engine)

```
GET https://api.maxar.com/analytics/v1/raster/<script>/geotiff
    ?function=<ipe_function>
    &p=<param>="<value>"   (repeatable; URL-encode the quotes)
```

Example: `script=browse`, `function=browse`, `p=collect_identifier="<item id>"`.

- **Gotcha:** returns a *virtual GeoTIFF* — the endpoint requires HTTP `Range`
  headers and answers `206`. Plain full-file GET → `400 Required Header [range]
  not specified`. Consume it via GDAL `/vsicurl/` or a server-side proxy that
  issues range requests (see [adr/0002-server-side-vantor-proxy.md](adr/0002-server-side-vantor-proxy.md)).
- `collect_identifier` is the STAC item id (e.g. `B030001100EE2610`).
- Other IPE functions: `pansharp_ortho`, `acomp`, `dra`, `hd`, band assignment.

## Vector Analytics (Change Monitoring)

```
GET https://api.maxar.com/analytics/v1/vector/change-detection/Maxar/ows
```

OGC WFS/WMS. Layers per type+year:

- `Maxar:layer_pcm_eo_YYYY` — electro-optical, 1985–2022 (Sentinel-2 &c.)
- `Maxar:layer_pcm_sar_YYYY` — SAR, 2014–2024 (Sentinel-1)

- **Gotcha:** feature geometry is stored in EPSG:3857 (`change_area_polygon_3857`)
  and `bbox=` filters are evaluated in that SRS — pass metres, not lon/lat.
  Colombia-wide bbox ≈ `-8800000,-100000,-7350000,1400000`.
- Properties include `sensor`, `change_timestamp`, `change_area_size_sqm`,
  `geohash_6`, `world_cover`. Scale: ~326k SAR features matched in Colombia for
  2024, so always set `maxFeatures` and expect some queries to be slow.
- WMS `GetMap` works for rendering polygons directly as a map overlay.

## Demo AOI

The AOI is **not fixed** — it is a runtime/validation parameter. Default for
checks and the demo: Cartagena de Indias
(`bbox=-75.60,10.37,-75.50,10.47`, WMTS tile `EPSG:3857:10/297/482`).
Override via `VANTOR_DEMO_BBOX` / `VANTOR_DEMO_TILE`.

Field notes from validation: the Roldanillo area (`-76.20,4.36,-76.10,4.46`)
has plenty of Vivid/Discovery coverage but **zero SAR-2024 change detections** —
always pick the change-monitoring AOI from live data (query a wide bbox, find a
`geohash_6` cluster) rather than assuming coverage.

## Recorded fixtures

Sanitized responses live in `fixtures/vantor/` and back the demo's offline mode.
Recorded from the Roldanillo AOI before the default moved to Cartagena — still
valid as representative payloads:

| File | Origin |
|---|---|
| `discovery-search-aoi.json` | imagery search, `limit=3`, area-based-calc |
| `basemap-vividstandard-z10-tile.jpeg` | real Vivid Standard tile |
| `browse-B0400011009A9110.tif` | discovery `browse` asset GeoTIFF (Cartagena, wv03-vnir) |
| `preview-cartagena.png` | rendered IPE `browse` output — offline preview fallback |
| `raster-falsocolor-cartagena.png` | rendered IPE `ortho` nir1,red,green output — offline compose fallback |
| `cm-sar-2024-wms-empty.png` | WMS GetMap with no detections — kept as the "empty result" case |
