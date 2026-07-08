---
name: security-config-standards
description: Use whenever touching authentication, authorization, secrets, environment configuration, or anything related to deployment/hosting in this repository.
---

# Security & Configuration Standards

## Secrets
- Never in code, commits, logs, or chat/agent transcripts. `.env` is gitignored; `.env.example` documents required keys with placeholder values only.
- **Current phase (local-only):** a local `.env` file is the actual secrets store — that's fine for a single-machine setup, but it still must never be committed, never pasted into a PR description, and never logged.
- **Future phase (cloud/team hosting):** move to a real secrets manager (Azure Key Vault or equivalent) before anyone besides you has access to the running app — revisit this file when that happens.
- JWT secret must be a long random value. Even locally, don't leave it as the placeholder from `.env.example`.

## Hosting/deployment
- **Current phase:** single local machine, single user. No staging/prod split needed yet — see `/skills/git-workflow-standards/SKILL.md` for the current (manual, local) deploy process.
- **Future phase:** once this moves beyond your own machine — team access, then cloud hosting — staging and production must become separate databases, separate secrets, separate Azure AD app registrations if applicable. Flag this file for a revisit at that point rather than assuming these standards apply retroactively; they don't need to yet.
- The SharePoint Excel sync is explicitly deferred (per current project decision) — when it's built, it must use least-privilege Graph API scopes, requesting only the specific site/library permission needed, not tenant-wide access.

## Auth & RBAC
- Every new endpoint must explicitly declare its auth requirement — `@UseGuards(AuthGuard('jwt'))` at minimum, plus `@Roles(...)` where role-gating applies. An endpoint with no guard is a bug, not an oversight to catch later.
- Manager/Admin override behavior (see `RolesGuard`) is intentional per the PRD — don't "fix" it without re-reading PRD §2.
- Password hashing stays bcrypt (or better) with a real salt round count (10+) — never store or log plaintext passwords, even temporarily for debugging.

## Configuration
- All environment-specific values (DB URL, JWT secret, ports, external API endpoints) come from environment variables, documented in `.env.example`, never hardcoded.
- Config should be validated at startup — fail fast with a clear error if a required env var is missing, rather than failing confusingly later at first use.

## Data protection
- No PII (real names, emails) in logs beyond what's operationally necessary; no PII in error messages sent to the frontend.
- Any future proposal to add infrastructure (new resource, changed permission scope, new external integration like SharePoint Graph API) should be surfaced explicitly for human approval before applying — infra changes are not "just code," even when the current phase is a single local machine.
