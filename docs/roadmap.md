# Roadmap

Everything deliberately left out of the 24-hour build, with the reason. Nothing here is vapourware
framing — each item was considered, scoped, and cut for a stated cause.

## Harness

### Real token accounting
**Why not now:** the CLI does not expose token counts to the agent, so it cannot be measured
honestly. Current substitute is tool-call telemetry via a `PostToolUse` hook.

**What it would take:** either a CLI capability that surfaces per-turn usage to hooks, or running the
harness against provider APIs directly (which would mean giving up the CLI's model routing and
managing keys for every provider). The second path is a genuine architectural fork, not an
increment — worth evaluating, not worth guessing at.

### Cost/quality experiments
The model-per-subagent assignment (expensive for architecture and verification, cheap for exploration
and routine implementation) is currently a reasoned default, not a measured optimum. With telemetry
accumulating across runs it becomes testable: hold the task fixed, vary the assignment, compare
verification PASS rate against wall-clock cost.

### Cross-provider debate
Today verification is single-pass: one verifier on a different provider issues PASS/FAIL against the
spec. A debate protocol — two verifiers on different providers, disagreement escalated to a third or
back to the implementer — is the natural next step. Cut because a live demo needs a deterministic,
explainable gate, not an unbounded argument.

### Harness as a distributable template
The harness is currently coupled to this repository's layout. Extracting it into something a team can
drop into their own project (and run under either Devin CLI or OpenCode) is the change that would make
it useful to Codefest teams rather than just demonstrable to them.

## Mirador

### Temporal comparison
Swipe or split-screen comparison of the same AOI at two dates. Cut for time. The archive depth that
makes it valuable is one of Vantor's strongest differentiators, so this is the highest-value app
feature left on the table.

### NDVI / NDWI and spectral indices
The Analytics overview mentions analysis graphs such as NDVI and NDWI, but **no public IPEScript
documents them**, so nothing was promised or built. False-colour infrared composites *are* implemented,
via `bands=nir1,red,green`, because catalogue records expose the `nir1`, `nir2`, `red_edge`, `yellow`
and `coastal` bands.

**Blocked on:** confirmation of whether band-math graphs are reachable through a public IPEScript.

### Tasking
Requesting *new* collection over an AOI (FastView / FlexView) is arguably the most compelling
capability Vantor offers, because it changes the product from "search the past" to "observe the
present". Cut because tasking spends money and consumes entitlement — not something to wire into a
live demo.

### Monitoring
AOI-based alerts when matching new imagery lands. A natural companion to tasking and a clean fit for
an agent that should act on events rather than only answer questions. Cut for time.

### 3D Surface Models
Streaming 3DSM to a Cesium-compatible client. Cut because it means a second map engine alongside
MapLibre, which is not a 24-hour change.

### Change Monitoring (EO and SAR)
Vector change products through the Vector Analytics API. The SAR line matters specifically because it
sees through cloud, which optical imagery and AComp cannot. Cut for time; documented because for
Colombian AOIs cloud cover is a real operational constraint, not a footnote.

### Maxar Open Data adapter
`CatalogPort` is designed for a second adapter and the public catalogue is fully characterised
(static STAC on S3, 55+ event collections, `CC-BY-NC-4.0`). Not implemented because **it has no
Colombia coverage**, which makes it worse than recorded fixtures for this talk's purpose.

Still worth building later: it is the only path to a version of Mirador that anyone can run with no
credentials at all.

### Real geospatial UX
Current UI is deliberately minimal. Missing: AOI drawing, measurement, layer opacity and ordering,
metadata export, permalinks to a map state, keyboard navigation, and an accessibility pass.

## Infrastructure

### GitHub Pages mirror of the slides
Demoted to optional during the build. Worth completing so the slides outlive any Vercel project.

### CI
No continuous integration is configured. The verification gates run locally through `/verify`. Moving
them into GitHub Actions is the obvious next step, and would also let the cross-provider verification
record accumulate publicly per pull request.

### Fixture refresh
Fixtures are captured by hand. They will drift as the Vantor catalogue changes. A scripted refresh
with a documented capture procedure should exist before anyone relies on them.
