---
name: document
description: Record a decision, update docs/, and keep the decision log current
argument-hint: "<what changed or was decided>"
allowed-tools:
  - read
  - grep
  - glob
  - edit
---

Document: $ARGUMENTS

1. If a decision was made, append it to `docs/decision-log.md` with date,
   context, options considered, and rationale.
2. If it is architectural, add or update an ADR under `docs/adr/`
   (`NNNN-<slug>.md`, status: proposed/accepted/superseded).
3. If external services or endpoints changed, update
   `docs/external-services.md` / `docs/vantor-endpoints.md`.
4. Keep docs in English, terse, factual. No aspirational claims — document
   what IS, and put what WILL BE in `docs/roadmap.md`.
5. Commit as `docs: ...`.
