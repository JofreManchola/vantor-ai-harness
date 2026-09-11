# Decision log

A running record of decisions taken while building this project, especially those taken
autonomously without waiting for the project owner.

Policy in force: **proceed with the lowest-risk fallback and log it; stop and wait only for
credentials, accounts, or anything that spends money.**

Architectural decisions with lasting consequences get their own file in [`adr/`](./adr/).

---

## 2026-09-10

### Scope: talk first, repository second

The talk is on 2026-09-11 at 18:00. `notes.md` described several weeks of work against an empty
repository. Confirmed with the owner: the deliverable that cannot fail is the talk. Full harness
capabilities beyond what the talk demonstrates move to the roadmap.

Declared sacrifice order, agreed in advance so that no cut has to be decided under pressure at 3am:
GitHub Pages mirror → Maxar Open Data adapter (port documented, adapter not implemented) → Vercel
deployment (demo from `localhost`) → **never the slides or the rehearsal**.

### Talk duration: 50 minutes

The scheduled block is one hour. `event-info.md` records that there is no Q&A slot. Budgeting 50
minutes of content leaves headroom rather than assuming the block will be used to the second.

### The "no external services" requirement was reinterpreted, not met

Taken literally it conflicts with three other requirements in the same file (cross-provider
verification, token measurement, OpenCode models). Reinterpreted with the owner as "no proprietary
SaaS backend of our own, no circular dependencies, every external service declared". See
[`external-services.md`](./external-services.md).

### Token measurement is not possible — substituted, not faked

The requirement asked for *"medición de consumo de tokens"*. The CLI does not expose token counts to
the agent, so this cannot be implemented honestly.

Substituted with real telemetry via a `PostToolUse` hook: tool call counts, durations, verification
PASS/FAIL rates, written to JSONL. Raw token accounting moves to [`roadmap.md`](./roadmap.md).

This is stated plainly on stage. Inventing a metric in front of a technical audience costs more
credibility than acknowledging a limitation.

### Cross-provider verification is real, not aspirational

Devin CLI allows pinning `model:` per custom subagent definition, with providers spanning Anthropic,
OpenAI, Google and Cognition. The implementing subagent and the verifying subagent therefore run on
**different providers**, with no separate API keys needed.

This turned the vaguest requirement in `notes.md` (CPVD / CPD / multi-model cross-checking, which the
owner had only heard as terminology) into the technical centre of the talk.

### OpenCode: not a verification runtime, but a portability target

Considered as a second verification provider. Rejected: adding a second agent runtime 24 hours before
the talk doubles the failure surface without adding capability the CLI does not already provide.

Adopted instead as a **portability target**. The harness substrate is `AGENTS.md` plus plain-markdown
skills, which OpenCode also reads. This makes the "free alternative" segment of the talk concrete —
the same harness running on free tooling — rather than a slide of logos.

### Package manager: pnpm 11

See [ADR 0001](./adr/0001-package-manager-pnpm.md).

### App name: Mirador

Working name was "AstraScope". Rejected — *Ad Astra* is the event organiser's brand, and
appropriating it for a personal demo reads badly. "Mirador" is Spanish, unpretentious, and describes
exactly what the thing is, for an audience that speaks Spanish.

### IPE composition promoted to mandatory scope

Owner decision, against the initial recommendation to keep it optional. Agent-directed IPE
composition is the payoff of the talk's title, so it ships.

Paid for by dropping the Maxar Open Data adapter implementation (the port stays, documented) and
demoting the GitHub Pages mirror to optional. Recorded fixtures are the offline safety net and are
strictly better than the public catalogue for this talk, because the public catalogue **has no
Colombia coverage** while fixtures captured from the real API do.

De-risked by decoding GeoTIFF server-side rather than in the browser. See
[ADR 0002](./adr/0002-server-side-vantor-proxy.md).

### Runtime LLM: Groq

The owner asked whether a free model — possibly OpenCode or a Chinese model — could be used.

Measured comparison: OpenRouter free variants are capped at **50 requests/day** without purchased
credits, which does not survive a day of development plus rehearsal plus a live demo. Groq's free tier
needs no credit card, is OpenAI-compatible, supports structured outputs and tool calling, allows
1,000 requests/day on `openai/gpt-oss-20b` and 14,400 on `llama-3.1-8b-instant`, and runs on LPUs so
responses are sub-second — which is a real advantage on stage. It serves open-weight models
including `qwen/qwen3-32b`.

OpenCode was ruled out for this purpose: it is a coding-agent CLI, not a general inference endpoint
for an application runtime.

Because the interface is OpenAI-compatible, the provider is a `LLM_BASE_URL` change. A deterministic
parser is the final fallback so the demo cannot be killed by a rate limit.

### Git: SSH only, never `gh`

The `gh` CLI on this machine is authenticated as `Jofre-Manchola_WPIS`, which is **not** the account
that owns this repository. Local git config correctly uses the personal identity and the
`personal-github` SSH alias.

`gh` is not used for this repository. A `PreToolUse` hook blocks it rather than relying on discipline.

### Repository sharing is not promised

The owner has not decided whether to publish the repository after the talk. The slides therefore
contain no repository URL or QR code.

---

## 2026-09-11

### Talk script approved; single repo link allowed in slides

The owner approved `talk/guion-50min.md`. The "no repository URL" decision above is narrowed to one
exception: the verification slide links to the committed `specs/001-mirador/verification.md` on
GitHub, because that file is the evidence the talk claims exists.

### Telemetry JSONL stays out of the repo

`.devin/telemetry/tool-calls.jsonl` records the `prompt` field of each tool call, so it is
deliberately git-ignored rather than committed. The script's claim that "the JSONL is committed" was
corrected: verification verdicts are the committed evidence; telemetry is shown live, locally.
