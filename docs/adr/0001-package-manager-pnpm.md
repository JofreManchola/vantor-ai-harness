# ADR 0001 — Use pnpm instead of npm

- **Status:** accepted
- **Date:** 2026-09-10

## Context

The project owner asked directly: *"¿Es seguro usar npm? ¿debería usar otro?"*

The JavaScript supply chain has been the target of repeated short-burst compromise campaigns
(the Shai-Hulud waves and their derivatives, the Qix maintainer compromise, the Nx breach). The
common shape of these attacks:

1. A maintainer account or CI token is compromised.
2. A malicious version of a legitimate, widely-used package is published.
3. Install-time hooks (`preinstall` / `postinstall`) execute a credential stealer targeting
   developer machines and CI secrets.
4. Security scanners and the registry detect and remove it — **usually within hours**.

The critical property is step 4: the exposure window is short. Anyone who installed during that
window is compromised; anyone who waited is not.

This repository is intended to be a public reference for university students. Shipping it with the
default-insecure package manager configuration would be irresponsible.

## Decision

Use **pnpm** as the package manager, pinned to **12.2.0** via the `packageManager` field so Corepack
provisions it deterministically.

pnpm ships the relevant mitigations **on by default** since v11:

| Setting | pnpm default | This project | Effect |
|---|---|---|---|
| `minimumReleaseAge` | `1440` (24 h) | **`10080` (7 days)** | Refuses to resolve any version published more recently, including transitive dependencies |
| `blockExoticSubdeps` | `true` | `true` | Transitive dependencies cannot resolve from git URLs or arbitrary tarballs |
| dependency build scripts | disabled | `onlyBuiltDependencies` allowlist | Lifecycle scripts in dependencies do not run unless the package is explicitly listed |

Two deliberate deviations from the defaults:

- **The release-age window is raised from 1 to 7 days**, matching this project's stated dependency
  policy. One day catches the short-burst campaigns; seven days also catches the slower detections.
- **All values are written explicitly into `pnpm-workspace.yaml`** rather than inherited, so the
  security posture is visible in the repository, reviewable in a diff, and survives a pnpm downgrade.

### Version choice

`12.2.0` rather than the newest release. At the time of writing the latest was `12.4.1`, published
that same day, and `12.3.4` was six days old. `12.2.0` was ten days old, which satisfies the same
7-day rule the project applies to its dependencies. Applying the rule to the package manager itself
is the point: it is the single most privileged dependency in the tree.

## Alternatives considered

**npm.** As of v11.10 npm supports `min-release-age`, but it **ships disabled**. It would need to be
configured manually in `.npmrc` alongside `ignore-scripts=true`, and `ignore-scripts` applied bluntly
breaks common packages (`esbuild`, `sharp`, `node-gyp` consumers, Playwright). Achievable, but it is
opt-in security, and the failure mode of forgetting is silent.

**Yarn Berry 4.10+.** Ships `npmMinimalAgeGate` on by default and is a defensible choice. Rejected
only because pnpm has broader familiarity and simpler workspace ergonomics for this repo's shape.

## Consequences

**Positive**

- Newly published malicious versions are not installable during the window when they are most
  dangerous.
- Install-time code execution is off by default.
- Fast, disk-efficient installs and first-class workspace support for the `apps/web` + `apps/slides`
  layout.

**Negative**

- A dependency published within the last 7 days cannot be installed. If that is ever needed, the
  correct response is to wait, not to lower the gate.
- Contributors need Corepack (bundled with Node 22+) and must run `corepack enable pnpm` once.
  `packageManager` in `package.json` pins the exact version from there.

## Non-negotiable

**These settings must not be weakened to make a build or CI job pass.** `minimumReleaseAge: 0`,
blanket `allowBuilds`, or disabling `blockExoticSubdeps` are not acceptable fixes for a failing
install. If an install fails because of the release-age gate, the correct actions are: wait for the
window to pass, or pin to an older version that satisfies it.
