---
name: frontend-standards
description: Use whenever writing, editing, or reviewing React/TypeScript frontend code in this repository — pages, components, API client usage, or state management.
---

# Frontend Coding Standards (React + TypeScript + Vite)

## Structure
- `pages/` = route-level components. `components/` = reusable pieces used by 2+ pages.
- All API calls go through `src/api/client.ts` (the shared axios instance) — never a raw `fetch` scattered in a component, so auth headers and base URL stay centralized.
- Keep components under ~150 lines; extract sub-components once they grow past that or start mixing more than one concern (e.g. "the timer control" should become its own component, not stay inline in Dashboard forever).

## Types
- No `any` on data coming from the API — define a `type`/`interface` matching the Prisma model shape (kept in sync manually for now; consider generating these from the Prisma schema once the API stabilizes).
- Enum values from the backend (status, priority, role) should be typed as string literal unions, not bare `string`.

## State
- Local component state (`useState`) is fine for page-level data fetched on mount.
- If the same data (e.g. current user, notification count) is needed in 3+ places, promote it to context rather than prop-drilling or re-fetching.
- Never use `localStorage`/`sessionStorage` inside components you intend to reuse as embeddable widgets/artifacts — fine here since this is a full standalone app, not an embedded widget.

## UI/UX rules specific to this app
- Status-gating rejections from the API (Epic gate, Deployment gate, Bug AND-gate) must be shown to the user with the actual blocking reason from the API response — never a generic "action failed."
- Color coding (red/yellow/green/blue) must always be computed from the same rule as the backend's `sprints/:id/health` classification — don't let frontend and backend color logic drift apart. If you change one, change the other and note it in the PR.
- Priority/blocking notifications (bug ack requests) must not be dismissible without a required comment, per the PRD's mutual-consent rule.

## Testing requirement
Any new page or non-trivial component gets at least a render test and, if it has interactive gating logic (like the timer conflict prompt), a test covering the conflict path. See `/skills/testing-standards/SKILL.md`.

## Accessibility & config
- No hardcoded API URLs — use `VITE_API_URL` from env.
- Buttons/inputs need visible labels or `aria-label`s — this is a tool people use daily under deadline pressure; don't make it fight them.
