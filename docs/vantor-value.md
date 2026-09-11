# What makes Vantor different

Requirement from `notes.md`: *"¿Qué hace diferente a Vantor del resto del mercado? ¿Cuál es su valor
agregado o su oferta de valor?"*

All figures below come from Vantor's own public product and developer documentation. They are
marketing-sourced numbers, so they are stated as claims, not as independently measured results.

## The one-line version

Most Earth observation providers sell you **pixels**. Vantor's pitch is that it sells you
**pixels you can trust, at a resolution nobody else reaches, already processed, without you managing
a single file** — plus the ability to ask for a *new* image when the archive does not have what you
need.

## The five things that actually differentiate

### 1. Resolution class

30 cm native GSD, and **HD** processing that yields roughly 15 cm effective detail. This is the top
of the commercial market. For context, the freely available alternatives most students will reach for
are Sentinel-2 at 10 m and Landsat at 30 m — **two to three orders of magnitude coarser**. At 30 cm
you resolve individual vehicles; at 10 m you resolve city blocks.

### 2. Geolocation accuracy

**4–5 m CE90.** This is the differentiator people forget, and it matters more than resolution for
many missions. A sharp image in the wrong place is worse than a coarse image in the right place. If
you intend to measure, target, or fuse with other geospatial layers, accuracy is the constraint that
decides whether the product is usable at all.

### 3. Archive depth

A **20+ year archive**, 125+ PB, with **6 billion km² captured at 30 cm**. Depth is what makes
change analysis possible: you cannot detect change without a credible "before". Vantor explicitly
positions this as the deepest reference set for global change, and therefore as training data for
AI/ML models.

### 4. Processing as a service, not as a download

This is the part most relevant to a software architecture talk.

- **Raster Analytics / IPE** — synchronous, on-the-fly processing. Orthorectification,
  pansharpening, band recombination, dynamic range adjustment, atmospheric compensation (**AComp**)
  and **HD** sharpening, applied at request time and delivered as a virtual GeoTIFF.
- **Vivid Mosaic basemaps** — global, visually consistent, cloud-minimised 30 cm and 15 cm mosaics
  served as OGC tiles.
- **3D Surface Models** streamed to Cesium-compatible clients.

The consequence: **no ordering queue, no downloads, no file management, no preprocessing pipeline of
your own.** For a team with 24 hours on the clock — or 24 hours in a hackathon — this collapses what
is normally days of geospatial plumbing into an HTTP request. That is the "undifferentiated
geospatial heavy lifting" the docs refer to, and giving it away is a genuine competitive moat.

### 5. Tasking

**FastView** (prioritises speed of collection) and **FlexView** (more collection options) let you
request imagery that **does not exist yet** over a specific AOI and date range. Combined with
**Monitoring** (alerts when matching new data lands) and **WorldView Legion** (higher revisit), the
offering moves from "search the past" to "observe the present".

Very few commercial providers offer this at this resolution class.

## Also in the portfolio

- **Change Monitoring** — electro-optical and SAR change products, exposed as vector grids through
  the Vector Analytics API.
- **Tensorglobe** — the platform announced at the 2025 rebrand: `Cortex` for automated constellation
  orchestration, `Forge` for real-time sensor fusion, `Nexus` for secure hosting and analytics.
  Positioned as a continuously updated 3D digital twin of Earth with 1 m coordinate extraction.

## Honest limitations, and why they belong in the talk

Credibility with a technical audience comes from naming the constraints, not hiding them:

- **It is commercial.** Access needs an account and entitlements. Free open data (Sentinel, Landsat,
  Maxar Open Data) has no such gate, and for many problems it is genuinely sufficient. Resolution is
  not free, and it is not always necessary.
- **API keys expire in 180 days by default.** That is an operational cost.
- **Optical sensors do not see through clouds.** AComp compensates for haze and water vapour, not for
  cloud cover. This is why cloud-cover filtering is a first-class parameter in Discovery, and why SAR
  exists in the Change Monitoring line.
- **Not everything is exploitable.** Raster Analytics requires the image to be in the
  `cloud-optimized-archive` collection; imagery from 2024 onward generally qualifies, older imagery
  may need to be requested online first.
- **Brand and URL migration is incomplete**, which costs developer time. See
  [`vantor-vs-maxar.md`](./vantor-vs-maxar.md).

## Framing for a Codefest audience

The teams are building **multi-agent AI for aerospace analysis** and have hours, not weeks. The value
proposition that lands is not "we have the sharpest pixels" — it is:

> Every capability here is one HTTP call. Discovery collapses 125 PB into a handful of candidates.
> Raster Analytics turns a candidate into the exact processed product you need. Neither requires you
> to build a geospatial pipeline. That means an **agent** can use them as tools.

An API that is simple enough to be called by an agent is a different kind of product than an API
that requires a GIS specialist. That is the bridge to the rest of the talk.

## Sources

- https://vantor.com/product/platform/hub/
- https://developers.maxar.com/docs/
- https://developers.maxar.com/docs/analytics/raster/guides/raster-analytics-overview
- https://developers.maxar.com/docs/streaming-basemap/guides/basemap-api-guide
- https://vantor.com/blog/vantor-rebrands-from-maxar-intelligence-unveils-ai-powered-platform/
