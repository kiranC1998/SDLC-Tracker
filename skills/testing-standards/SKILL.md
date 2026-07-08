---
name: testing-standards
description: Use whenever writing tests, reviewing test coverage, or deciding whether a change is "done" in this repository. Also use when building or extending the automated test suite (Playwright/unit tests).
---

# Testing Standards

## What "done" means for any change
A change is not complete until:
1. It has an automated test covering the happy path.
2. It has an automated test covering the failure/rejection path if the change touches gating logic, auth, or validation.
3. `npm test` (backend) and the Playwright suite (if UI changed) both pass locally.
4. CI is green on the PR.

## Backend testing
- Unit test services/gating logic in isolation where possible (mock Prisma calls) — fast feedback on business rules like the Epic gate or Deployment gate.
- Integration test the full HTTP flow for anything security-sensitive (auth, RBAC guard behavior) — spin up against a test database, not mocks, so RBAC and Prisma constraints are actually exercised.
- Never test against the same database used for manual dev testing — use a separate `sprint_tracker_test` database, reset between runs.

## Frontend / E2E testing
- Playwright for anything involving a full user flow (login → create task → start timer → status transition).
- Given your background building the ConvertRite Playwright framework: reuse the same locator-strategy discipline here — stable `data-testid` attributes on interactive elements rather than relying on CSS classes or DOM position, since those will change as the UI evolves.
- Every gating rule from the PRD should have one E2E test proving the UI correctly surfaces the blocking reason (e.g. "attempting to move an undeployed task to Ready for Test shows the deployment-gate message").

## What the Tester/Test-Automation-Builder agent role owns
See `/agents/tester-and-automation-builder.md`. That role is responsible for:
- Writing new automated tests for each merged feature
- Flagging untested code paths in review
- Maintaining the Playwright suite as UI changes
- Never approving a PR that reduces test coverage without an explicit, justified exception noted in the PR description

## Test data
- Use a seed script (`prisma/seed.ts` — not yet built, see README roadmap) rather than hand-crafting data through the UI for every test run.
- Never use real user data, real emails, or anything resembling production data in test fixtures.
