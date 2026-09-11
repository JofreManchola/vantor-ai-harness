# The harness

The harness is the agentic engineering system that built Mirador. It is plain
markdown and JSON — no framework, no runtime dependency. It lives in `.devin/`
and `scripts/`; the portable substrate is `AGENTS.md`.

```
harness  →  builds  →  Mirador  →  calls  →  Vantor, Groq
```

The dependency runs one way only. The harness never calls Vantor or Groq and
Mirador never invokes the harness — otherwise "the harness built this app" is
circular and meaningless.

## Agents — `.devin/agents/*.md`

Each role is a custom subagent profile with a **pinned model**. Cost is
allocated deliberately: strong models where reasoning pays, cheap models for
routine work, and — critically — the verifier runs on a *different provider*
than the implementer.

| Agent | Model | Provider | Role |
|---|---|---|---|
| `spec-writer` | `opus` | Anthropic | Specs with binary acceptance criteria + validation commands |
| `gis-architect` | `opus` | Anthropic | Geospatial correctness: CRS, raster pipeline, ports & adapters |
| `vantor-expert` | `sonnet` | Anthropic | Live-API facts; cannot contradict `docs/vantor-endpoints.md` |
| `ux-ui` | `sonnet` | Anthropic | Demo legibility, states, Spanish user-facing strings |
| `implementer` | `sonnet` | Anthropic | Write-capable; works only against spec criteria |
| `verifier` | `gpt` | **OpenAI** | Reviews diffs against specs; PASS/FAIL verdicts to `verification.md` |

The model field is in the agent file's frontmatter — pinning it there is the
only way to run a write-capable subagent on a different provider than the
parent session.

## Skills — `.devin/skills/<name>/SKILL.md`

Packaged procedures, invocable as `/spec`, `/implement`, `/verify`,
`/document`, `/ship`. A skill is "how we do X here", written once and reused.
`/verify` is the load-bearing one: it runs deterministic checks and then hands
the diff to the cross-provider `verifier`.

## Tools — `scripts/`

Callable validation, not vibes:

- `validate-vantor.mjs` — smoke-tests the four live capabilities Mirador needs
  and the fixture files; non-zero exit gates commits and deploys.

## Hooks — `.devin/hooks.v1.json` → `scripts/*.sh`

Guardrails that fire on lifecycle events without being asked:

| Hook | Event | What it does |
|---|---|---|
| `git-guard.sh` | `PreToolUse` on `exec` | Blocks `gh` (wrong account), `git config`, force-push, worktree wipes, `rm -rf` on root/home |
| `secret-guard.sh` | `PreToolUse` on `write`/`edit` | Blocks agent writes to `.env*` and file content containing real `.env` values or key-shaped strings |
| `telemetry.sh` | `PostToolUse` on everything | Appends `{ts, tool, session, prompt, ok}` to `.devin/telemetry/tool-calls.jsonl` |
| `stop-gate.sh` | `Stop` | Blocks ending a turn with uncommitted work and no fresh `verification.md` — once per session |

Hooks receive the event payload as JSON on stdin and control the outcome with
a JSON object on stdout (`decision: "block"`). They fail open so a broken hook
can never wedge a session.

## Verification model

1. Deterministic: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.
2. Contract: adapters tested against recorded fixtures — the same files that
   power Mirador's offline demo mode.
3. Cross-provider: `verifier` (OpenAI) reviews each diff produced by
   `implementer` (Anthropic) and appends a dated verdict to
   `specs/*/verification.md`. The verdicts are committed — they are the
   evidence trail for the talk.

## What is deliberately not here

- **Raw token counting** — the CLI does not expose per-call token usage to
  hooks. Telemetry (tool-call counts, success rates, verification outcomes)
  is the honest substitute; raw tokens are on the [roadmap](roadmap.md).
- **A second agent runtime** — OpenCode would add failure surface days before
  the talk. Portability is documented instead: [harness-on-opencode.md](harness-on-opencode.md).
