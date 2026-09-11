---
name: implement
description: Implement one spec task via the implementer subagent, then verify it
argument-hint: "<spec dir> [task id]"
allowed-tools:
  - read
  - grep
  - glob
  - edit
  - exec
---

Implement work for: $ARGUMENTS

1. Read the spec and `tasks.md`; take the next unchecked task (or the one
   named by the user).
2. Delegate implementation to the `implementer` subagent with the task
   text and the spec path.
3. When it reports back, run the task's validation commands yourself —
   never trust a report without output.
4. Mark the task done in `tasks.md` only if validation output is real.
5. Then invoke `/verify` on the task before committing.
6. Commit with a conventional message (`feat:`/`fix:`/`test:` + body ≥ 20
   chars explaining why).
