# Project rules

Read this before making any change. These rules are the portable substrate of the harness: Devin CLI,
OpenCode, Cursor and Claude Code all read `AGENTS.md`, so anything essential lives here rather than in
a tool-specific config.

## What this repository is

Two artefacts and the relationship between them:

1. **The harness** — `.devin/` and `scripts/`. Agents, skills, tools and hooks that define how the
   agentic system behaves. This is the *subject* of the talk.
2. **Mirador** — `apps/` and `api/`. A GIS viewer over Vantor Hub, built *using* the harness. This is
   the *evidence*.

Dependency direction is strictly one-way and must stay that way:

```
harness  →  builds  →  Mirador  →  calls  →  Vantor, Groq
```

The harness never calls Vantor or Groq. Mirador never invokes the harness. Neither depends on a
service we operate. Breaking this makes the claim "the harness built this app" circular and therefore
worthless.

Context on the talk this serves: [`notes.md`](./notes.md), [`event-info.md`](./event-info.md).

## Non-negotiables

**Secrets**
- Never write a credential into a tracked file. Secrets live in `.env` (git-ignored) and in Vercel
  environment variables.
- Never print a secret's value — not to logs, terminal output, commit messages, or conversation.
- `.env.example` documents variable names only, never values.
- **No secret may reach the browser.** All Vantor and LLM calls go through server-side proxies in
  `api/`. See [ADR 0002](./docs/adr/0002-server-side-vantor-proxy.md).

**Git**
- Use `git` over SSH. The remote alias is `personal-github`.
- **Never use the `gh` CLI in this repository.** It is authenticated as `Jofre-Manchola_WPIS`, which
  does not own this repo. A hook blocks it.
- Never `git push --force`, rewrite history, or amend a pushed commit.
- Do not push unless asked.

**Supply chain**
- `pnpm` only. Not npm, not yarn.
- **Never weaken `minimumReleaseAge`, `blockExoticSubdeps`, or the build-script allowlist to make an
  install or CI job pass.** If the release-age gate blocks an install, wait or pin an older version.
  See [ADR 0001](./docs/adr/0001-package-manager-pnpm.md).
- Prefer versions published at least 7 days ago. No floating ranges (`latest`, `*`, unbounded `>=`).

**Confidentiality**
- Only public Vantor documentation is used. Nothing internal, proprietary, or sensitive goes into this
  repository or the slides — it is presented publicly under Vantor's name.

**Honesty**
- If a requirement cannot be met, say so in [`docs/decision-log.md`](./docs/decision-log.md) and move
  it to [`docs/roadmap.md`](./docs/roadmap.md). Do not fake a capability. Token measurement is the
  worked example: it is not possible here, so it is documented as not possible.
- Do not promise API capabilities that are not in the public documentation. NDVI via IPEScript is the
  worked example: mentioned in prose, not documented as a script, therefore not claimed.

## Language

| Artefact | Language |
|---|---|
| Code, identifiers, commit messages | English |
| Documentation in `docs/`, `README.md` | English |
| Slides (`apps/slides/`) | Spanish (Colombia), with the English technical terms that are genuinely used |
| `notes.md`, `event-info.md`, `specs/` prose | Spanish |
| User-facing strings in Mirador | Spanish |

## Workflow

Spec-Driven Development. For any non-trivial change:

1. `/spec` — write or update the spec in `specs/<id>-<name>/spec.md` before writing code.
2. `/implement` — implement against the spec.
3. `/verify` — run the gates. **A task is not done until `/verify` passes.**
4. `/document` — update `docs/` and the decision log if a decision was made.
5. `/ship` — deploy.

A `Stop` hook prevents ending a turn without having run `/verify`.

## Verification gates

Deterministic gates, in order:

```
pnpm lint          # eslint
pnpm typecheck     # tsc --noEmit
pnpm test          # vitest, against recorded fixtures
pnpm build
```

Then the **cross-provider gate**: the `verifier` subagent — pinned to a different model provider than
the implementer — reviews the diff against the spec and issues PASS or FAIL with reasons. A model does
not get to be its own judge. Verdicts are appended to `specs/<id>-<name>/verification.md` and
committed. That record is the evidence that the harness built the app.

## Testing

- Tests must not hit the network. Every external response is a recorded fixture in
  `apps/web/src/__fixtures__/` or `api/__fixtures__/`.
- Fixtures come from real API responses, captured once, with secrets stripped.
- This is not only hygiene: the fixtures are the offline fallback that lets the live demo survive a
  network failure on stage.

## Code style

- TypeScript, strict mode. No `any` without a comment explaining why.
- Ports and adapters for anything external: `CatalogPort`, `BasemapPort`, `ProcessingPort`, `LlmPort`.
  A new provider must be addable without touching call sites.
- Every external dependency needs a declared failure mode and a fallback. Nothing external is assumed
  to be available.
- Do not add or remove comments unless asked. Do not add emojis.
- Follow existing patterns in neighbouring files over personal preference.

## Commit messages

Angular convention. Body mandatory except for `docs` commits, minimum 20 characters when present.

```
<type>(<scope>): <summary in imperative present, lowercase, no trailing period>

<body: why, not what>
```

Types: `build`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `test`.
Scopes used here: `harness`, `mirador`, `api`, `slides`, `docs`, `notes`, `event-info`, `deps`.

## Cost discipline

Model choice is pinned per subagent, not chosen ad hoc:

- Expensive models (`opus`) for architecture, specification and verification.
- Cheap models (`sonnet`, `swe`) for exploration and routine implementation.
- Prefer `subagent_explore` for research; it runs on the cheap default model.

Do not spawn a general subagent for something an explore subagent can answer.

## Autonomy

Proceed with the lowest-risk fallback and record the decision in
[`docs/decision-log.md`](./docs/decision-log.md) with a commit.

**Stop and wait** for: credentials, account setup, and anything that spends money or consumes API
entitlement (notably Vantor tasking and ordering).
