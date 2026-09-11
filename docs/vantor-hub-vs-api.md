# Vantor Hub vs. "the Vantor API"

Requirement from `notes.md`: *"Necesito entender la diferencia entre el API de Vantor y el Vantor
hub"* and *"Necesito entender cómo funciona el Vantor hub."*

## Short answer

**They are not two products.** Vantor Hub is the product; the Hub APIs are the programmatic door
into that same product. Same house, different entrance.

- **Vantor Hub** — the platform. A web application at `hub.vantor.com` (formerly Maxar Geospatial
  Platform at `pro.maxar.com`) where you search the archive, task satellites, stream basemaps and
  3D models, and run analytics.
- **Vantor Hub APIs** — the REST/OGC surface of that platform, served from `api.maxar.com`.
  Anything you can do in the Hub UI, you can broadly do through the APIs.

There is no separate thing called "the Vantor API". When people say that, they mean the Hub APIs.

## The ten Hub APIs

| API | What it does | Path |
|---|---|---|
| **Authentication** | OAuth2 bearer tokens and API keys | `/authentication/...` |
| **Account Services** (Admin) | Users, roles, entitlements, credit balances, usage | `/admin/...` |
| **Discovery** | STAC + GeoJSON search across archive imagery, Vivid basemaps and Change Monitoring | `/discovery/v1/search` |
| **Streaming – Imagery** | Stream individual online imagery strips over WFS / WMS / WMTS | `/streaming/v1/ogc/...` |
| **Streaming – Basemaps** | Stream Vivid Mosaic basemaps and seamlines over WFS / WMS / WMTS | `/basemaps/v1/ogc/gwc/service/wmts` |
| **Streaming – 3D** | Stream 3D Surface Models (Cesium-compatible) | `/streaming-3d/...` |
| **Ordering** | Order content through per-content-type "pipelines" | `/ordering/...` |
| **Monitoring** | Alerts when new data matching an AOI and criteria becomes available | `/monitoring/...` |
| **Tasking** | Request *new* collection over an AOI and date range (FastView / FlexView tiers) | `/tasking/...` |
| **Analytics** | Raster (synchronous on-the-fly image processing) and Vector (Change Monitoring grids) | `/analytics/v1/raster/...` |

The Usage API was folded into Account Services.

## Authentication: two mechanisms

1. **OAuth2 bearer token** — exchange account username/password for a time-limited token. Required
   for the administrative APIs.
2. **API key** — identifies a specific project or application. Works with all non-administrative
   APIs. **Expires 180 days after creation by default.**

⚠️ **Security note that shapes our architecture:** several endpoints accept the key as a *query
string parameter* (`?maxar_api_key=...`). Raster Analytics in particular is designed this way, since
its output is consumed by GDAL and tile clients. That means **a browser must never build these URLs
directly** — the key would end up in the page source, in browser history, and in any CDN or proxy
log. All Vantor calls in this project go through a server-side proxy. See
[`docs/adr/0002-server-side-vantor-proxy.md`](./adr/0002-server-side-vantor-proxy.md).

## The two APIs this project leans on

### Discovery — reducing the haystack

`POST /discovery/v1/search` is STAC-aligned: filter by `collections`, `bbox`, `intersects`,
`datetime`, and CQL-style predicates such as `where=eo:cloud_cover < 10`. It returns STAC Items with
metadata and links to order or stream the content.

This is the *discover* link in the talk's narrative chain. With a 125+ PB archive, discovery is not
"searching for photos" — it is collapsing an intractable search space into a small, cheap candidate
set that a human or an agent can actually act on.

Relevant collections:
- `cloud-optimized-archive` — required for Raster Analytics eligibility.

### Raster Analytics — processing on demand

`GET /analytics/v1/raster/{script_id}/geotiff?function={fn}&p={name}={value}&...`

Backed by the **Image Processing Engine (IPE)**. Returns a **virtual GeoTIFF**: it behaves like a
GeoTIFF on disk but is materialised just-in-time, per request, according to a processing graph. It is
consumed via HTTP range reads by GDAL, OpenLayers or geotiff.js.

The point: **no ordering, no downloading, no file management.** Discover an image, then read exactly
the pixels you want, processed exactly how you want them.

Publicly documented IPEScripts:

| Script | Functions | Purpose |
|---|---|---|
| `browse` | `browse` | Thumbnail-style 8-bit RGB, atmospheric correction applied. Params: `collect_identifier`, `crs`. Cheap — ideal for previews. |
| `ortho` | `ortho`, `pansharp_ortho` | Orthorectified panchromatic/multispectral, or pansharpened |
| `ortho-with-overviews` | as above | Same, **with overview pyramids** — this is the one to use for web rendering, because a client can read a low-resolution level cheaply |
| `rpc-ideal` | — | RPC-based ideal geometry |

Key parameters for `ortho` / `pansharp_ortho`:

| Param | Effect |
|---|---|
| `collect_identifier` | Which image (from Discovery) |
| `crs` | Output CRS, e.g. `"UTM"` or `"EPSG:4326"` |
| `bands` | Channel assignment, e.g. `"red,green,blue"` or `"nir1,red,green"` for false-colour infrared |
| `dra` | Dynamic Range Adjustment. On by default |
| `acomp` | **AComp** — atmospheric compensation. Estimates ground-level surface reflectance by compensating for haze and water vapour |
| `hd` | **HD** — Vantor's proprietary sharpening. Noticeably crisper; available at zoom 19+ |

⚠️ **NDVI and NDWI are mentioned in the Analytics overview as "analysis graphs", but are not
documented as public IPEScripts.** Do not promise them. False-colour infrared composites *are* real
and achievable through `bands`, because catalogue records expose `eo:bands` including `nir1`, `nir2`,
`red_edge`, `yellow` and `coastal`.

Eligibility: the image must exist in the `cloud-optimized-archive` collection. Imagery collected
from 2024 onward is generally "exploitable"; some earlier imagery is too, and the rest can be
requested into the Raster Analytics repository.

### Streaming – Basemaps — Vivid Mosaic

WMTS at `/basemaps/v1/ogc/gwc/service/wmts`, plus WMS and WFS.

| Basemap | GSD | Accuracy |
|---|---|---|
| Vivid Mosaic 15 cm | 15 cm HD product | 5 m CE90 |
| Vivid Mosaic 30 cm | 30 cm HD product, global | 5 m CE90 |

Because these are pre-generated tiles, they drop into MapLibre or Leaflet almost for free. Seamlines
(the boundaries of each mosaic segment) are available as separate WFS/WMS/WMTS layers.

## Sources

- https://developers.maxar.com/docs/
- https://developers.maxar.com/docs/analytics/raster/guides/raster-analytics-overview
- https://developers.maxar.com/docs/analytics/raster/guides/url-formation
- https://developers.maxar.com/docs/analytics/raster/guides/ipe-scripts/browse
- https://developers.maxar.com/docs/streaming-basemap/guides/basemap-api-guide
- https://pro-docs.maxar.com/en-us/Imagery/Imagery_exploiting.htm
