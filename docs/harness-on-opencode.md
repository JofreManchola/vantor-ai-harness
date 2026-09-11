# Running this harness on OpenCode (and other agents)

Everything in this harness is plain text. Nothing requires Devin.

## What ports as-is

| Artefact | Where it lives | Portable because |
|---|---|---|
| Project rules | `AGENTS.md` | OpenCode, Cursor, Claude Code, and others read it natively |
| Subagent profiles | `.devin/agents/*.md` | Same frontmatter+markdown convention as Claude Code agents; OpenCode agents are also markdown-with-frontmatter (`~/.config/opencode/agent/` or project `.opencode/agent/`) |
| Skills | `.devin/skills/*/SKILL.md` | The body is a prompt; invoke manually or register as a custom command |
| Tools | `scripts/*` | Any agent that can run shell commands can run them |
| Hooks | `.devin/hooks.v1.json` | Format is tool-specific, but the *scripts* are portable — wire the same `.sh` files into OpenCode's plugin/hook mechanism or run them manually |

## What needs translation

- `hooks.v1.json` → OpenCode does not read this file. The equivalent is an
  OpenCode plugin or shell-level enforcement (e.g. a git `pre-commit` hook for
  `secret-guard`, a wrapper alias for `git-guard`). The scripts themselves
  work unchanged — they take JSON on stdin, return JSON on stdout.
- `model:` pinning → each runtime has its own model names. Keep the *policy*
  (verifier on a different provider than implementer) even if the model names
  change.

## Free stack for Codefest participants

- **OpenCode** — open-source coding agent (terminal/IDE/desktop), talks to
  dozens of providers via Models.dev, including free and local models.
- **OpenChamber** — open-source workspace/UI on top of OpenCode for
  supervising and reviewing agent runs.
- **Groq / OpenRouter free tiers** — for runtime LLM calls inside an app
  (Mirador uses an OpenAI-compatible port; the provider is an env var).

The point for the audience: the harness is an *architecture*, not a product.
`AGENTS.md` + skills + hooks + specs transfer to any agent that can read
markdown and run shell commands.
