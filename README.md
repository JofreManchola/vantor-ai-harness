# vantor-ai-harness

An AI harness — agents, skills, tools and hooks — and **Mirador**, a GIS viewer over
[Vantor Hub](https://hub.vantor.com) built using it.

Talk material for **Codefest Ad Astra 2026** (Universidad de los Andes + Fuerza Aeroespacial
Colombiana): *"¿Y si la IA pudiera ver la tierra, más allá del Prompt? Arquitectura de un AI Harness
Robusto usando Vantor Hub"*.

[Watch the talk from the start of this presentation](https://www.youtube.com/live/XicYEgF417o?si=OBgOjnT7oSwCm0Mv&t=3117).

## The idea

A prompt does not see anything. Seeing the Earth requires a chain:

```
discover  →  select  →  process  →  interpret
```

Each link is a tool. **The harness is what lets an agent chain them reliably and verifiably.**

Discovery is not "searching for photos" — with a 125+ PB archive it is the step that collapses an
intractable search space into a small, cheap candidate set. Processing is not a preprocessing pipeline
you build — Vantor's Raster Analytics applies orthorectification, band recombination, atmospheric
compensation and HD sharpening on demand, per request. Both are single HTTP calls, which is precisely
what makes them usable *as agent tools*.

## Two artefacts

| | Where | What it is |
|---|---|---|
| **The harness** | `.devin/`, `scripts/` | Agents with pinned models, skills, and lifecycle hooks. Configuration as code, not a framework. The *subject* of the talk. |
| **Mirador** | `apps/web`, `api/` | A GIS viewer: Vivid Mosaic 30 cm over Colombia, natural-language catalogue search, and agent-composed image processing. The *evidence*. |

Dependency direction is strictly one-way:

```
harness  →  builds  →  Mirador  →  calls  →  Vantor, Groq
```

The harness never calls Vantor. Mirador never invokes the harness. That is what keeps "the harness
built this app" a verifiable claim rather than a circular one — the evidence lives in
`specs/001-mirador/verification.md`, where a verifier running on a *different model provider* recorded
PASS/FAIL against the spec for each change.

## Cross-provider verification

A model should not be its own judge.

Devin CLI allows pinning a `model:` per custom subagent, across Anthropic, OpenAI, Google and
Cognition. So the subagent that implements and the subagent that verifies run on **different
providers**, with no extra API keys required. Verdicts are committed alongside the spec.

Deterministic gates run first — lint, typecheck, tests against recorded fixtures, build — and a `Stop`
hook prevents a turn from ending without verification having run.

## Getting started

Requires Node 22+.

```bash
corepack enable pnpm     # once; provisions the pinned pnpm version
pnpm install
cp .env.example .env     # then fill in the values
pnpm dev                 # api dev server :8787 + vite :5173 → open /app/
```

`pnpm verify` runs the full deterministic gate chain. `pnpm validate:vantor`
smoke-tests the live Vantor endpoints and the recorded fixtures. Set
`MIRADOR_FORCE_FIXTURES=1` to demo the offline fallback deliberately.

Mirador degrades deliberately: with no `VANTOR_API_KEY` the basemap falls back to OpenStreetMap and
the catalogue is served from recorded fixtures; with no `LLM_API_KEY` a deterministic parser handles
queries. **The app runs, and the demo works, with no credentials and no network.**

## Documentation

| Document | Answers |
|---|---|
| [`docs/vantor-vs-maxar.md`](docs/vantor-vs-maxar.md) | Vantor *is* Maxar Intelligence, renamed. Plus the URL and payload gotchas the migration left behind |
| [`docs/vantor-hub-vs-api.md`](docs/vantor-hub-vs-api.md) | Vantor Hub and "the Vantor API" are one product, two doors. The ten APIs, and the two this project leans on |
| [`docs/vantor-value.md`](docs/vantor-value.md) | What actually differentiates Vantor — including the honest limitations |
| [`docs/vantor-endpoints.md`](docs/vantor-endpoints.md) | Endpoint behaviour verified against the live API, with the gotchas that matter |
| [`docs/harness.md`](docs/harness.md) | How the harness is built, and how it compares to CPVD / cross-provider debate |
| [`docs/harness-on-opencode.md`](docs/harness-on-opencode.md) | Running the same harness on free tooling: OpenCode + OpenChamber |
| [`docs/external-services.md`](docs/external-services.md) | Every external dependency, its cost, its secret, and its failure mode |
| [`docs/adr/`](docs/adr/) | Architecture decisions and their trade-offs |
| [`docs/decision-log.md`](docs/decision-log.md) | Decisions taken during the build, including those taken autonomously |
| [`docs/roadmap.md`](docs/roadmap.md) | What was deliberately left out, and why |
| [`AGENTS.md`](AGENTS.md) | Project rules. The portable substrate of the harness |

Talk context: [`notes.md`](notes.md) and [`event-info.md`](event-info.md).

## Security posture

- **No secret reaches the browser.** Raster Analytics accepts the API key as a query string
  parameter, so every Vantor call is proxied server-side. See
  [ADR 0002](docs/adr/0002-server-side-vantor-proxy.md).
- **Supply chain**: pnpm with a 7-day `minimumReleaseAge`, exotic subdependencies blocked, and
  dependency lifecycle scripts disabled by allowlist. See
  [ADR 0001](docs/adr/0001-package-manager-pnpm.md). These settings are not weakened to fix builds.
- **Hooks enforce rather than remind**: a `PreToolUse` hook blocks writing credential-shaped strings
  into tracked files, and another blocks the `gh` CLI, which is authenticated here as an account that
  does not own this repository.
- Only public Vantor documentation is used. Nothing internal or sensitive.

## Licence

MIT. Vantor imagery and basemaps remain subject to the licence of the account used to access them.
