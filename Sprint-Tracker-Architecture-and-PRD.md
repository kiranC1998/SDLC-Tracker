# Sprint Tracker — Architecture & PRD

This document is the source of truth for domain rules referenced by `CLAUDE.md`
and every file in `/agents` and `/skills`. It was reconstructed on 2026-07-08
directly from the working backend/frontend implementation (the original design
doc this repo's process docs reference had gone missing) — every rule below is
verified against actual code, not aspirational. Where the code's behavior falls
short of what the surrounding comments/naming imply, that gap is called out
explicitly in **§10 Known Gaps** rather than glossed over. Treat this file as
authoritative: any future change to a rule listed here must update this file in
the same PR (per `CLAUDE.md` rule 4).

## 1. Purpose & roles

A Sprint/Task/Bug/Epic tracker for a small dev team, with role-based dashboards,
approval workflows, time tracking, and Excel export (SharePoint sync deferred).

**Roles** (`Role` enum): `DEVELOPER`, `TESTER`, `TEST_LEAD`, `DEV_LEAD`, `MANAGER`, `ADMIN`.

**RBAC model**: endpoints declare `@Roles(...)` for the roles that should pass.
`RolesGuard` enforces this with one blanket override:
```
if (user.role === 'ADMIN' || user.role === 'MANAGER') return true;
return requiredRoles.includes(user.role);
```
Admin and Manager bypass **every** `@Roles(...)` check in the app, unconditionally
— this is intentional per current product decision, not scoped per-endpoint.
Endpoints with no `@Roles(...)` metadata are open to any authenticated user.

Current role gates in the app:
| Action | Allowed roles (+ Admin/Manager override) |
|---|---|
| Create Sprint / Epic / Task | `DEV_LEAD`, `TEST_LEAD` |
| Log a Deployment | `DEV_LEAD` |
| Approve/reject a pending registration | `ADMIN` |
| Create a Bug | any authenticated user (no Lead bottleneck, by design) |
| Everything else (list/read, status changes, timer, notifications, approvals decide) | any authenticated user — see §10 for where this is too permissive |

## 2. Auth & account lifecycle

1. **Register** (`POST /auth/register`, open): creates a `User` with
   `status: PENDING_APPROVAL`. Password hashed with `bcrypt`, 10 salt rounds.
2. **Approve/reject** (`POST /auth/approve/:userId`, `ADMIN` only): sets
   `status` to `ACTIVE` or `REJECTED`.
3. **Login** (`POST /auth/login`, open): rejects with a specific message for
   each non-active state (`PENDING_APPROVAL` → "awaiting admin approval",
   anything else non-`ACTIVE` → "Account is not active"), then verifies the
   password. On success returns a JWT signed with `{ sub: userId, role }` —
   the payload is intentionally minimal.
4. **Every request** re-fetches the user by `sub` and requires
   `status === 'ACTIVE'` — an account disabled after token issuance is locked
   out immediately, not just at next login.

Seeded accounts (`prisma/seed.ts`, all pre-`ACTIVE`, bypassing approval):
`admin@local.test` (ADMIN), `devlead@local.test` (DEV_LEAD),
`dev@local.test` (DEVELOPER), `tester@local.test` (TESTER).

## 3. Data model

Every entity uses a UUID `id`. No soft-delete (`deletedAt`) exists anywhere, and
no delete endpoints exist for any entity — Prisma's default relation behavior
(`RESTRICT`) applies everywhere, so referenced rows (e.g. a User with tasks)
cannot currently be removed without app-level handling that doesn't exist yet.

**Enums**: `UserStatus`, `SprintStatus`, `Priority` (LOW/MEDIUM/HIGH/CRITICAL),
`TaskType` (TASK/SUBTASK), `TimerStatus`, `TaskStatus` (OPEN → IN_PROGRESS →
BLOCKED/DEV_COMPLETE → READY_FOR_TEST → IN_TESTING → PASSED/FAILED → REOPENED
→ CLOSED), `BugAckStatus`, `BugAssigneeStatus`, `BugStatus`, `ApprovalType`
(5 values, see §7), `ApprovalStatus`, `EpicStatus`.

**Core models**: `User`, `Sprint`, `Epic`, `Task`, `Bug`, `BugAssignee`,
`Deployment`, `ApprovalRequest`, `TaggedUser`, `Notification`, `Comment`,
`Attachment`, `AuditLog`, `TimeLog`, `ChangeRequest` (see §10 — unused).

**Optimistic locking**: `Task.version` and `Bug.version` (Int, default 1).
Any mutable entity added later that a Lead and a Dev/Tester might edit
concurrently must get the same `version` field + check, per
`skills/backend-standards`.

## 4. Task status transitions

`PATCH /tasks/:id/status`, body `{status, expectedVersion, environment?}`,
open to any authenticated user (see §10 — no role scoping today).

1. **Optimistic lock**: if `task.version !== expectedVersion`, reject with
   *"Task was modified by someone else — please refresh and retry."* — no
   update is applied.
2. **Deployment gate**: only checked when the target status is
   `READY_FOR_TEST` or `IN_TESTING`. Requires a `Deployment` row whose
   `includedTaskIds` array contains this task's id (and matching
   `environment`, if one was passed). If none exists:
   *"This task has not been recorded as deployed yet — it cannot move to a
   testable state until a Dev Lead logs the deployment."*
3. Moving to `REOPENED` increments `reopenCount`.
4. Moving to `CLOSED` stamps `actualCloseDate`.
5. Every successful transition increments `version` by 1.

## 5. Epic "Ready for Test" gate

`POST /tasks/epics/:epicId/ready-for-test-check` (advisory, read-only —
does not itself change `Epic.status`; see §10, no endpoint changes Epic status
at all today):
```
blocking = childTasks.filter(t => !['DEV_COMPLETE', 'CLOSED'].includes(t.status))
canPromote = blocking.length === 0
```
An epic with zero child tasks trivially passes. The same "done" set
(`DEV_COMPLETE`/`CLOSED`) is used independently by `GET /epics/:id/progress`
for its percent-complete calculation — the two are not shared code today.

## 6. Bug workflow

1. **Create** (`POST /bugs`, any user — deliberately no Lead bottleneck):
   `severity`/`priority` default `MEDIUM`. If `assigneeUserIds` is non-empty,
   status starts at `ASSIGNED` (else `NEW`); a `BugAssignee` row is created
   per assignee (default `ASSIGNED`), and each assignee gets a
   `BUG_ACK_REQUEST` notification whose `priority` inherits the bug's priority.
2. **Acknowledge** (`PATCH /bugs/:id/acknowledge`, requires `comment`):
   → `ackStatus: ACKNOWLEDGED`, `status: IN_PROGRESS`.
3. **Reject** (`PATCH /bugs/:id/reject`, requires `comment`):
   → `ackStatus: REJECTED`, `rootCauseComment` set; `status` unchanged.
4. **Escalate** (`PATCH /bugs/:id/escalate`): → `status: ESCALATED`. No
   notification fan-out or mutual-consent logic is wired in yet despite the
   code comment describing that intent (see §10).
5. **Multi-assignee AND-gate closure**
   (`PATCH /bugs/:id/assignees/:userId/status`, body `{status: FIXED|REJECTED, comment?}`):
   updates that assignee's row, then re-checks **every** `BugAssignee` row for
   the bug — only when all are `FIXED` (and there is at least one assignee)
   does `Bug.status` advance to `BUG_CLOSURE_REQUESTED`. The API itself does
   not require `comment` here (only the frontend enforces it via a prompt —
   see §10).
6. **Reopen** (`PATCH /bugs/:id/reopen`): → `status: REOPENED`,
   `reopenCount += 1`, **and `priority` is force-escalated to `CRITICAL`**.
   Every current assignee gets a `BUG_REOPENED` / `CRITICAL` notification.

## 7. Deployment gate

`Deployment` records a manual deployment: `{environment, deployedById,
includedTaskIds[], includedBugIds[], notes?}`. "Unlocking" is computed at
read/transition time via Prisma's array-containment (`{ has: id }`) against
`includedTaskIds` — there is no boolean flag stored on `Task`/`Bug` itself.

`GET /deployments/is-deployed?taskId=&bugId=&environment=` exposes this as a
pre-check, but only the Task status-transition endpoint actually enforces it
server-side today (see §4). **Bugs have no equivalent server-side deployment
gate**, even though `includedBugIds` and this check both support bugs — see §10.

## 8. Approval Request engine

One model, `ApprovalType` covers 5 request kinds: `PUSH_REQUEST`,
`CLOSURE_REQUEST`, `CHANGE_REQUEST`, `BUG_CLOSURE_REQUEST`, `BUG_ACK_REQUEST`.

`ApprovalStatus`: `DRAFT, SUBMITTED, PENDING, NEEDS_INFO, APPROVED, REJECTED`
— in practice every request is created directly into `PENDING` (the create
endpoint overrides the schema's `SUBMITTED` default), so `DRAFT`/`SUBMITTED`
are unused states today.

`POST /approvals` (any user): `{type, requesterId, requestedTo[], taskId?, bugId?}`.
`PATCH /approvals/:id/decide`: `{status: APPROVED|REJECTED|NEEDS_INFO, decidedById}`
— **see §10: the backend does not verify the caller is actually one of
`requestedTo`**, this needs fixing before the approval engine can be trusted.

## 9. Sprint health / color coding

`GET /sprints/:id/health` classifies each **task** (bugs are counted but not
color-classified) in precedence order:
1. `status` in `{CLOSED, PASSED, VERIFIED}` → **GREEN**
2. `status === REOPENED` → **RED** (wins regardless of due date)
3. no `dueDate` → **BLUE**
4. overdue (`hoursLeft < 0`) → **RED**
5. due within 48h (`hoursLeft <= 48`) → **YELLOW**
6. otherwise → **GREEN**

Per `skills/frontend-standards`, the frontend must compute colors from this
same rule. Today it does not — `Dashboard.tsx` has its own `colorFor(task)`
that treats `PASSED`/`CLOSED` (not `VERIFIED`) as green and never calls this
endpoint. **This is a live standards violation — see §10.**

## 10. Known gaps (found 2026-07-08, not yet fixed)

These are real discrepancies between implied intent (comments, naming,
project docs) and actual enforced behavior. Listed by rough severity —
flag before building further on top of any of these:

1. **Approval decisions have no authorization check.** Any authenticated user
   can `PATCH /approvals/:id/decide` any request, whether or not they're in
   `requestedTo`. Functionally lets anyone approve/reject anything.
2. **Bug status transitions have no server-side deployment gate.** Only Task
   transitions check `Deployment.includedTaskIds`; `includedBugIds` exists on
   the model and the `is-deployed` check supports it, but nothing calls it for
   bugs.
3. **Notification "priority" dismissal doesn't require a comment**, contrary
   to the mutual-consent rule implied in `skills/frontend-standards` and the
   bug ack/reject pattern. `PATCH /notifications/:id/read` unconditionally
   marks read with no validation.
4. **Frontend/backend sprint-health color logic has drifted** (§9) — a direct
   violation of `skills/frontend-standards`' explicit rule that they must stay
   in sync.
5. **No endpoint ever changes `Epic.status`.** The Epic gate check exists
   (§5) but is purely advisory — nothing promotes an Epic through its own
   status lifecycle, and the frontend never calls the check endpoint at all.
6. **`ChangeRequest` model is fully unused** — no controller, no route, not
   part of the Approval engine despite `ApprovalType.CHANGE_REQUEST` existing
   as a distinct concept. Dead schema today.
7. **Bug escalate is a status flip only** — the code comment describes a
   "notify both leads, mutual-consent path" that isn't implemented.
8. **New-registration doesn't notify Admins** — explicit `// TODO` in
   `auth.service.ts`; an Admin has to think to check pending registrations.
9. **Test coverage is narrow.** Only two rules have unit tests: the Epic
   ready-for-test gate and the Bug multi-assignee AND-gate. Auth, deployments,
   epics progress, approvals, notifications, export, sprints, the task
   status-transition endpoint (optimistic lock + deployment gate together),
   and the timer/time-tracking logic have zero automated coverage.
10. **No delete endpoints / soft-delete anywhere**, and no `onDelete` behavior
    declared on any relation — not a bug today (nothing calls delete), but a
    landmine for whoever adds the first delete feature.

None of these are fixed by this document — this is intentionally a documentation
pass first, so the Requirements Validator → Coder → Reviewer → Approver loop in
`CLAUDE.md` has an accurate baseline to work from for closing each one.

## 11. Time tracking (task timer)

- `POST /tasks/:id/timer/start` `{userId, isAdhocInterrupted?, interruptionReason?}`:
  enforces a single open `TimeLog` (`endedAt: null`) per user **system-wide**
  (not per-task). Starting a new timer force-closes any other open one for
  that user, computing its `durationSeconds`, tagging it with
  `isAdhocInterrupted`/`interruptedByTaskId` (points at the *new* task) if
  flagged, and pausing the old task. Then opens a new `TimeLog` on the target
  task and sets its `timerStatus: RUNNING`.
- `POST /tasks/:id/timer/pause` `{userId}`: closes that task's open `TimeLog`
  for that user, sets `timerStatus: PAUSED`.
- `Task.loggedHours` is **fully derived**, never set directly: recomputed from
  the sum of all `TimeLog.durationSeconds` for the task, in hours, rounded to
  2 decimals, on every start/pause.
- Auto-pause-on-conflict is lazy, not proactive — it only resolves the next
  time the user starts a *different* task's timer.

## 12. Excel export

`GET /export/sprint?sprintId=` → two-sheet workbook (`<sheetName>-Tasks`,
`<sheetName>-Bugs`). The Bugs sheet uses the legacy single `Bug.assignedToId`
field, not the `BugAssignee` join table — multi-assignee bugs will show
"Unassigned" here even when tagged assignees exist (a known cosmetic gap, not
listed in §10 as high severity but worth fixing alongside #2).

`GET /export/my-tasks?userId=&from=&to=` → single-sheet per-user task export,
optional `updatedAt` date-range filter.

## 13. What's explicitly deferred

Per `README.md` / `AI-AGENT-BUILD-OPERATE-GUIDE.md`: real-time collaborative
document editing (Yjs/Tiptap), SharePoint/Graph API sync, Change Request UI,
Manager cross-sprint dashboard, email/Teams notification delivery, and
audit-log write-through on every mutation (the `AuditLog` table exists but
nothing writes to it yet).
