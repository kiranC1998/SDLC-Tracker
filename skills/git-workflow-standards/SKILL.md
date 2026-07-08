---
name: git-workflow-standards
description: Use whenever creating branches, commits, or pull requests, or when deciding how a change should move from development to production in this repository.
---

# Git & Review Workflow Standards

## Branching
- `main` is always deployable. Never commit directly to it.
- Feature branches: `feature/<short-description>`, bugfix: `fix/<short-description>`.
- One logical change per branch/PR — don't bundle an unrelated refactor with a feature.

## Commits
- Commit messages: imperative mood, explain *why* when it's not obvious ("Add deployment gate to task status transition — prevents testing before QA build ships").
- No commits with secrets, `.env` files, or generated `node_modules`/`dist` content.

## Pull Requests
- PR description must state: what changed, why, which PRD section it implements (if applicable), and what was tested.
- CI must pass (lint, typecheck, tests) before merge is allowed — no manual override without a human explicitly approving the exception and stating why in the PR.
- At least one review — human or the Reviewer agent role (`/agents/reviewer.md`) — required before merge. The reviewer is not the same session/agent that wrote the code.

## The build/review/approve loop for an agent-driven change
1. **Requirements Validator** turns the request into explicit acceptance criteria (`/agents/requirements-validator.md`).
2. **Coder** implements against those criteria, following the relevant skill files (`/agents/coder.md`).
3. **Tester/Automation Builder** writes/runs tests, reports gaps (`/agents/tester-and-automation-builder.md`).
4. **Reviewer** checks the diff against acceptance criteria + standards, can send it back to Coder (`/agents/reviewer.md`).
5. **Approver** is the final gate before merge to `main` and before any deploy beyond staging — can reject and require rework (`/agents/approver.md`).

Each of these should be a **separate session/context**, not the same conversation reviewing its own work — self-review from the same context that wrote the code tends to rubber-stamp its own decisions.

## Deployment (current phase: local-only, single user)
- There is no staging/prod distinction right now — the app runs on the
  developer's own machine via `docker compose up -d` (Postgres) + `npm run
  start:dev` / `npm run dev`. Merging to `main` does not auto-deploy anywhere;
  after merge, pull and restart your local processes manually.
- Keep the review/test gates anyway. They exist to catch data-integrity and
  gating-logic mistakes, which matter identically whether the app runs on a
  laptop or a cloud server.
- When this moves beyond a single local machine (team access, then eventual
  cloud hosting + SharePoint integration), revisit this file — real
  staging/prod separation and the "never auto-deploy to prod" rule become
  active requirements at that point, not before.
