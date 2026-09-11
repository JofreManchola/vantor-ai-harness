---
name: ship
description: Pre-deploy checklist — clean build, green tests, no secrets, fixtures fresh
triggers:
  - user
allowed-tools:
  - read
  - grep
  - glob
  - exec
---

Run the ship checklist. Stop at the first failure and report it.

1. `pnpm install --frozen-lockfile` — lockfile is honest.
2. `pnpm -r build` and `pnpm -r test` — clean and green.
3. `node scripts/validate-vantor.mjs --fixtures` — endpoints + fixtures.
4. Secret sweep: `git grep -n -E '(sk-|api[_-]?key|secret|token)' -- ':!.env.example' ':!docs/'` — review every hit; none may be a real value.
5. `git status` — nothing unintended uncommitted; `.env` never staged.
6. Confirm Vercel env vars are set (VANTOR_API_KEY, LLM_*) — ask the user;
   never print them.
7. Report a checklist verdict: SHIP or NO-SHIP with the blocking reason.
