---
name: verify
description: Cross-provider verification of a diff against spec criteria; appends verdict to verification.md
argument-hint: "<spec dir> [task id]"
allowed-tools:
  - read
  - grep
  - glob
  - exec
---

Verify: $ARGUMENTS

1. Identify the spec dir and the diff under review (staged changes or the
   last commit).
2. Run local deterministic checks first: `node scripts/validate-vantor.mjs`,
   and whatever validation commands the spec declares.
3. Delegate the verdict to the `verifier` subagent — it runs on a different
   provider than the implementer. Give it: the spec path, the task id, and
   the diff range.
4. The verifier appends a dated PASS/FAIL verdict with per-criterion
   evidence to `specs/<NNN>-*/verification.md`.
5. On FAIL: send the findings back to `implementer`. Do not commit a FAIL.
6. Report the verdict verbatim to the user.
