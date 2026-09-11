# Vantor vs. Maxar

Requirement from `notes.md`: *"Necesito entender la diferencia entre Vantor y Maxar."*

## Short answer

**Vantor is Maxar Intelligence, renamed.** On **1 October 2025**, Maxar Technologies retired the
Maxar brand and split its identity across two successor companies:

| Before | After | Business |
|---|---|---|
| Maxar Intelligence | **Vantor** | Earth imagery, spatial intelligence, software and data |
| Maxar Space Systems | **Lanteris Space Systems** | Satellite manufacturing |

Both remain portfolio companies of Advent International, which acquired the publicly traded Maxar
Technologies for $6.4B in 2023 and immediately split it in two. The rebrand fixed a real problem:
two separate companies both called "Maxar" led people to assume they were divisions of one entity.

So **Maxar and Vantor are not competitors, alternatives, or different products.** For anything
imagery-related, "Maxar" is simply the old name.

## Why the name changed

The rename signals a strategic pivot: from *satellite imagery provider* to *end-to-end spatial
intelligence company*. Owning and operating satellites remains foundational, but the growth is in
applying AI/ML to the resulting Earth observation data. Per Vantor's chief product officer, the
Maxar name "carried a lot of connotation and held a lot of baggage" tied to being an imagery vendor.

## Product name mapping

This matters in practice, because the docs and URLs are mid-migration:

| Old name | New name | Notes |
|---|---|---|
| Maxar Geospatial Platform (MGP) | **Vantor Hub** | `pro.maxar.com` → `hub.vantor.com` |
| MGP APIs | **Vantor Hub APIs** | Still served from `api.maxar.com` |
| — | **Tensorglobe** | New platform announced at the rebrand: `Cortex` (constellation orchestration), `Forge` (real-time sensor fusion), `Nexus` (secure hosting and analytics) |

Also distinct, and easy to confuse: **Vantor Discover** (`discover.vantor.com`) is a separate
application, not the Hub.

## Gotchas you will actually hit

1. **`developers.vantor.com` redirects to `developers.maxar.com`.** The developer portal has Vantor
   branding but the canonical URL is still the Maxar one.
2. **The API host is still `api.maxar.com`.** There is no `api.vantor.com`.
3. **The API key parameter is still `maxar_api_key`.** Not `vantor_api_key`.
4. **Layer names in OGC services still use the `Maxar:` prefix** (e.g. `Maxar:seamline`).
5. **The free open dataset is still called Maxar Open Data**, hosted on AWS Open Data at
   `maxar-opendata.s3.amazonaws.com`.
6. Partner sites are lagging: some Vantor partners still display Maxar logos.

Expect a mix of both brands in docs, URLs and payloads for a while. Treat them as the same thing.

## What this means for the talk

The audience will mostly know the name "Maxar", not "Vantor". The mapping needs to be stated
explicitly and early — one slide, then move on. Getting it wrong in front of a Vantor-sponsored
session would be an unforced error.

## Sources

- https://vantor.com/blog/vantor-rebrands-from-maxar-intelligence-unveils-ai-powered-platform/
- https://spacenews.com/maxar-retires-its-name-rebrands-as-vantor-and-lanteris/
- https://breakingdefense.com/2025/10/whats-in-a-name-goodbye-maxar-hello-vantor-and-lanteris/
- https://developers.maxar.com/docs/
