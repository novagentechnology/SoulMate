# Contributing to SoulMate (NovaGen Technology)

SoulMate is developed collaboratively by the two co-founders of **NovaGen Technology** using a strict feature-branch, reciprocal-review, and cross-merge workflow designed for parallel engineering velocity without compromising quality or security.

---

## 1. Two-Founder Ownership & Reciprocal Review Policy

| Founder | Primary Engineering Ownership | Peer Review & Merge Ownership |
| :--- | :--- | :--- |
| **Sathurjan** (`Sathurjanv23`, `sathurjanv.23@uom.lk`) | `apps/mobile/`, mobile-specific config, mobile tests, mobile architecture implementation | Reviews **Janu's** PRs and merges Janu's approved PRs |
| **Janu** (`januka-karunakaran`, `karunakaranj.23@uom.lk`) | `services/backend/`, `infrastructure/`, backend tests, backend architecture implementation | Reviews **Sathurjan's** PRs and merges Sathurjan's approved PRs |
| **Jointly Coordinated** | `contracts/`, shared CI workflows (`.github/`), shared root configuration, E2EE architecture, security standards, release documentation | Mutual coordination & explicit peer approval required |

### Non-Negotiable Governance Rules
1. **No Self-Merges:** Neither founder may approve or merge their own pull request.
2. **No Direct Pushes to `main` or `dev`:** All changes after the initial authorized repository bootstrap must arrive via pull request.
3. **No Force-Pushes or History Rewrites:** Never force-push or delete shared remote branches (`main`, `dev`).
4. **Parallel Independent PRs:** Independent mobile and backend PRs may proceed concurrently without blocking on unrelated PRs. Coordinate before editing shared root files or `contracts/`.
5. **No Artificial Splitting:** Do not create empty folders, placeholder features, or trivial commits solely to inflate commit or PR counts.

---

## 2. Branch Model & Naming Conventions

- **`main`**: Stable, release-ready branch. Updated only via `dev` -> `main` release PRs after integration and acceptance verification.
- **`dev`**: Primary integration branch. All routine feature, fix, docs, chore, and test PRs target `dev`.

### Feature Branch Prefixes
- `feat/mobile-<scope>` / `feat/backend-<scope>`
- `fix/mobile-<scope>` / `fix/backend-<scope>`
- `test/mobile-<scope>` / `test/backend-<scope>`
- `chore/<scope>`
- `docs/<scope>`
- `refactor/<scope>`

---

## 3. Standard Feature Development Workflow

For every meaningful change:
1. Fetch the latest remote `dev` (`git fetch origin && git checkout -b <branch> origin/dev`).
2. Implement the scoped change without overlapping unrelated workstreams.
3. Execute all applicable tests and validations (secret scan, lint, typecheck, unit/integration tests).
4. Perform an independent Antigravity review and resolve findings.
5. Stage files by explicit path (avoid blind `git add .` / `git add -A`) and author meaningful **Conventional Commits**.
6. Push the feature branch and open a Pull Request targeting **`dev`**.
7. Assign the other co-founder as Reviewer.
8. Wait for applicable CI checks and actual peer approval.
9. The **reviewing co-founder merges** the PR (recommended: **merge commit** to preserve meaningful feature commit history, subject to founder agreement).
10. Verify integration on `dev` after merge.

---

## 4. Commit Attribution & Conventional Commits

All commits must follow [Conventional Commits](https://www.conventionalcommits.org/):
- `feat(mobile): implement accessible design tokens`
- `feat(backend): add phone otp verification endpoint`
- `chore(repo): configure repository ignore rules`
- `docs(contributing): document reciprocal review workflow`
- `chore(github): add pull request template`

### Co-Authorship Policy
- Add a `Co-authored-by:` trailer **only** when the named co-founder genuinely contributed to authoring the commit (e.g., paired contract or E2EE interop work).
- **Peer review alone is NOT co-authorship.** Never impersonate or use the other founder's credentials.
- When Sathurjan commits genuinely jointly authored work:
  `Co-authored-by: Janu <karunakaranj.23@uom.lk>`
- When Janu commits genuinely jointly authored work:
  `Co-authored-by: Sathurjan <sathurjanv.23@uom.lk>`

### Repository-Local Git Identity
Configure identity per-repository without overwriting global settings:
```bash
git config --local user.name "<Your Name>"
git config --local user.email "<your-email@uom.lk>"
```

---

## 5. Required Organization Admin Settings (`novagentechnology`)

Repository administrators (`novagentechnology`) should configure GitHub branch protection / rulesets on **`main`** and **`dev`**:
- Require pull requests before merging (minimum **1** peer approval; dismiss stale approvals on new pushes).
- Disallow force pushes and branch deletion.
- Require applicable status checks to pass once CI workflows are added.
- Enable GitHub Secret Scanning and Push Protection.
