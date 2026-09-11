---
name: spec
description: Write or refine a feature spec under specs/ with acceptance criteria and validation commands
argument-hint: "<feature description>"
allowed-tools:
  - read
  - grep
  - glob
  - edit
  - exec
---

Create a spec for: $ARGUMENTS

1. Pick the next spec number: `specs/NNN-<slug>/` (check existing specs first).
2. Delegate drafting to the `spec-writer` subagent — it knows the required
   format (problem, acceptance criteria, validation commands, out of scope,
   interfaces).
3. Before finalizing, have `vantor-expert` confirm every claimed API
   capability against `docs/vantor-endpoints.md`.
4. Add `tasks.md` (ordered task list) and an empty `verification.md`
   scaffold in the same directory.
5. Report the spec path and ask for explicit approval before implementing.
