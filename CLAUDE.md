# CLAUDE.md — Sprint Tracker Project Instructions

This file is the entry point for any AI coding agent working in this repository.
Read this in full before making any change. It links to detailed standards in `/skills`
and role definitions in `/agents`.

## What this project is
A Sprint/Task/Bug/Epic tracker for a software team, with role-based dashboards,
approval workflows, time tracking, and a SharePoint Excel backup sync. Full
design context lives in `Sprint-Tracker-Architecture-and-PRD.md` at the repo root —
read that before touching domain logic (status gating, approval flows, RBAC).

## Non-negotiable rules
1. **Never commit secrets.** No API keys, connection strings, or passwords in code,
   commits, or commit messages. Use `.env` (gitignored) and reference `.env.example`
   for the shape.
2. **Never push directly to `main`.** All work happens on a feature branch, opened as
   a PR, with CI passing before merge.
3. **No schema change without a migration file.** `prisma migrate dev --name <description>`
   — never hand-edit the database directly, even in development.
4. **No status-transition or gating logic is "just a quick fix."** Task/Bug/Epic
   status rules (Epic gate, Bug AND-gate, Deployment gate, optimistic locking) are
   the core value of this app — changes to them require re-reading the PRD section
   they implement and updating tests in the same PR.
5. **Every new endpoint needs a test.** No exceptions — see `/skills/testing-standards`.
6. **Every PR must be reviewed** — either by the Reviewer agent role (see `/agents/reviewer.md`)
   or a human — before merge, regardless of who or what wrote the code.

## Before writing any code, read the relevant skill file(s)
- Backend (NestJS/Prisma) work → `/skills/backend-standards/SKILL.md`
- Frontend (React) work → `/skills/frontend-standards/SKILL.md`
- Any new feature or bugfix → `/skills/testing-standards/SKILL.md`
- Any git/PR action → `/skills/git-workflow-standards/SKILL.md`
- Anything touching auth, config, secrets, or deployment → `/skills/security-config-standards/SKILL.md`

## Agent roles available in this project
See `/agents/` for detailed prompts. Use these as separate sessions/subagents rather
than asking one session to do everything at once — role separation is what makes the
review/approval gates meaningful instead of theater.
- `requirements-validator.md` — turns a feature request into acceptance criteria before code is written
- `coder.md` — implements against acceptance criteria + skill files
- `reviewer.md` — reviews a PR for correctness, standards adherence, and gaps
- `tester-and-automation-builder.md` — writes/runs automated tests, reports coverage gaps
- `approver.md` — final gate before merge/deploy; can reject and send back

## How to run things locally
See `README.md` at repo root.

## When in doubt
Stop and ask a clarifying question rather than guessing on anything that affects
data integrity, security, or the status-gating business rules. Guessing wrong here
is expensive to unwind later.
