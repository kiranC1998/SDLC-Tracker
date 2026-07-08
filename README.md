# Sprint Tracker — Phase 1 Scaffold

Companion code to `Sprint-Tracker-Architecture-and-PRD.md`. This is a **working skeleton**, not the finished product — it demonstrates the architecture (DB schema, RBAC, gating logic, approval engine) end-to-end so you have a real foundation to build on, not just a design doc.

## What's implemented
- Full Prisma schema for every entity in the PRD (User, Sprint, Epic, Task, Bug, ChangeRequest, ApprovalRequest, Notification, Comment, Attachment, AuditLog, TimeLog, BugAssignee, Deployment)
- Auth: register → pending admin approval → JWT login
- RBAC guard (roles decorator + guard, Manager/Admin override)
- Sprint CRUD + sprint health endpoint (color-coded task breakdown)
- Epic CRUD + progress %
- Task CRUD + status transitions with **optimistic locking**, the **Epic "Ready for Test" gate**, and the **Deployment gate** (can't go testable until a Dev Lead logs the deployment)
- **Task timer**: start/pause with single-active-timer enforcement, auto-pause-on-conflict, adhoc-interruption tagging, and derived `loggedHours`
- Bug workflow: create → assign (single or **multi-assignee with AND-gate closure**) → acknowledge/reject → escalate → reopen
- Deployments: Dev Lead logs a deployment (environment + included task/bug ids), which unlocks the testable gate
- Generic Approval Request engine (covers all 5 request types from one model)
- Notifications (incl. `priority` endpoint for the login-blocking modal)
- **Excel export**: `.xlsx` download per sprint (Tasks + Bugs sheets) and per-user "my tasks" export — no SharePoint/Graph needed for this, it's a direct download
- React frontend — now a real multi-page app: Dashboard (with priority-notification modal on login), Sprints (create + health + export button), Epics (create + progress), Tasks (create + status transitions with gate-error messages shown inline + deployment logger), Bugs (create with multi-assignee tagging + individual fix status + ack/reject/escalate/reopen), Notifications

## What's NOT yet built (see PRD roadmap for sequencing)
- **Real-time collaborative document editing (BRD/FRD/Test Cases)** — scoped as Phase 4, needs Yjs + Tiptap + a separate Hocuspocus WebSocket sync server (see PRD §12.4). Deliberately not started yet so it gets a proper build, not a rushed one.
- SharePoint/Graph API Excel sync job (deferred per current decision — direct `.xlsx` download already works without it)
- Change Request full UI (backend model exists, no frontend yet)
- Manager cross-sprint dashboard (currently every role sees the same Sprint/Epic/Task/Bug pages — a dedicated manager rollup view is next)
- Email/Teams notification delivery (in-app notifications work now; external push doesn't yet)
- Audit log write-through on every mutation (table exists, not yet wired into every endpoint)
- Seed script covers a minimal dataset — expand as needed for more realistic local testing

## Running it locally

### Database
```bash
docker compose up -d       # starts Postgres in a container, persisted in a named volume
```
(Requires Docker Desktop. No manual Postgres install needed.)

### Backend
```bash
cd backend
cp .env.example .env       # defaults already point at the docker-compose Postgres
npm install
npx prisma migrate dev --name init
npm run seed                # creates admin/dev/tester/dev-lead accounts + sample sprint data
npm run start:dev           # http://localhost:4000/api
```

Seeded accounts (see `prisma/seed.ts`):
| Role | Email | Password |
|---|---|---|
| Admin | admin@local.test | Admin@12345 |
| Dev Lead | devlead@local.test | Lead@12345 |
| Developer | dev@local.test | Dev@12345 |
| Tester | tester@local.test | Test@12345 |

### Frontend
```bash
cd frontend
npm install
npm run dev                # http://localhost:5173
```

### Running tests
```bash
# backend unit tests (Epic gate, Bug AND-gate, etc.)
cd backend && npm test

# lint (both)
cd backend && npm run lint
cd frontend && npm run lint

# E2E — backend + frontend dev servers must already be running, DB must be seeded
cd frontend && npx playwright install --with-deps   # one-time browser install
cd frontend && npm run test:e2e
```

### First-run flow
1. Run `npm run seed` (see above) — this creates a ready-to-use Admin, Dev Lead, Developer, and Tester account plus one sample sprint/epic/task/bug, so you're not starting from a completely empty app.
2. Log in as `admin@local.test` to approve any *new* registrations people submit through the UI afterward (the seeded accounts are already ACTIVE and don't need approval).
3. Log in as the Dev Lead or Developer to create more sprints/tasks, assign work, and try the timer / status-gating flows.

## Next build steps (recommended order)
1. Wire AuditLog writes into task/bug/approval mutations
2. Build the Excel export endpoint (`exceljs` npm package, no Graph API needed for local export)
3. Add the SharePoint Graph API sync job (needs your tenant's app registration + permissions — flag when ready and we'll scope that separately, it involves Azure AD app setup on your end)
4. Build out Epic/Task/Bug creation forms and the tagging UI
5. Wire real-time notification creation into every relevant mutation (assign, tag, reopen, escalate)
