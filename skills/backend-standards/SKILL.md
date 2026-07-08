---
name: backend-standards
description: Use whenever writing, editing, or reviewing NestJS/Prisma backend code in this repository — controllers, services, modules, schema changes, or API endpoints.
---

# Backend Coding Standards (NestJS + Prisma + PostgreSQL)

## Structure
- One module per domain concept (tasks, bugs, sprints, etc.) — already established, follow the existing pattern.
- Controllers stay thin: validate input shape, call a service method, return the result. Business logic (gating rules, calculations) belongs in a service, not inline in the controller, once a module grows past ~2 endpoints with shared logic. (Current scaffold has logic inline for simplicity at Phase 1 size — refactor to services as modules grow past ~150 lines.)
- Never bypass Prisma with raw SQL unless there's a documented, commented reason (e.g. a query Prisma genuinely can't express).

## Naming
- Files: `kebab-case.module.ts`, `kebab-case.service.ts`, `kebab-case.controller.ts`.
- DB fields: `camelCase` in Prisma schema (maps automatically); enums `SCREAMING_SNAKE_CASE`.
- No abbreviations that aren't obvious (`sprintId` not `sId`).

## Error handling
- Use Nest's built-in HTTP exceptions (`BadRequestException`, `UnauthorizedException`, `NotFoundException`) — never return raw error objects or swallow errors silently.
- Every thrown error must have a message a non-technical user could act on ("Task was modified by someone else — please refresh and retry," not "version mismatch").
- Gating-rule rejections (Epic gate, Deployment gate, Bug AND-gate) must say *what's blocking it*, not just that it's blocked.

## Data integrity
- Any multi-step write that must succeed or fail together uses a Prisma `$transaction`.
- Status transitions that have gating logic (see PRD) must re-check the gate condition server-side even if the frontend already checked — the frontend check is a UX convenience, not the source of truth.
- Optimistic locking (`version` field) is mandatory on any entity a Lead and a Dev/Tester might edit concurrently — currently Task and Bug. Extend this pattern to any new mutable entity added later.

## Testing requirement
Every new endpoint needs at least: one happy-path test, one test proving the gating/permission rule rejects when it should. See `/skills/testing-standards/SKILL.md`.

## Configuration
No hardcoded URLs, ports, secrets, or environment-specific values. Everything comes from `process.env`, documented in `.env.example`.

## Commenting
Comment *why*, not *what* — e.g. "// only one active timer per user, enforced here rather than in the DB because Prisma can't express this constraint declaratively" is useful; "// create a timelog" is not.
