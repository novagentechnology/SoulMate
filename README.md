# SoulMate

**SoulMate** is a privacy-first, real-time communication platform developed by **NovaGen Technology**.

## Overview

SoulMate is engineered for secure, reliable messaging and audio/video communication across mobile (Android-first, iOS-ready) and backend services.

- **Organization:** NovaGen Technology
- **Official Repository:** `https://github.com/novagentechnology/SoulMate.git`
- **Status:** Active early-stage engineering (repository governance & architecture phase)

## Planned Monorepo Structure

```text
SoulMate/
  apps/mobile/          # Mobile client (Sathurjan — Mobile Lead)
  services/backend/     # Backend services (Janu — Backend Lead)
  infrastructure/       # Local & deployment infrastructure (Janu — Backend Lead)
  contracts/            # Shared REST & WebSocket contracts (Jointly coordinated)
  docs/                 # Architecture, security & engineering docs (Jointly coordinated)
  .github/              # PR templates & CI workflows (Jointly coordinated)
```

*Note: Application scaffolding is not yet initialized; feature work begins after repository governance and joint architecture sign-off.*

## Branching & Collaboration

- **`main`**: Stable release branch (updated via validated `dev` -> `main` release PRs only).
- **`dev`**: Active integration branch (all routine feature PRs target `dev`).
- **Workflow & Ownership:** See [CONTRIBUTING.md](CONTRIBUTING.md) for the two-founder reciprocal review, cross-merge, branch naming, and Conventional Commit policy.
- **Security:** See [SECURITY.md](SECURITY.md) for vulnerability reporting and secret-hygiene rules.

## Proprietary Notice

All rights reserved by **NovaGen Technology**. Public repository visibility during this development stage does **not** grant any open-source license, usage right, or redistribution right unless an explicit software license is formally adopted and added by NovaGen Technology.
