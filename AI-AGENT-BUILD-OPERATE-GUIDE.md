# Building, Hosting, Testing & Operating This App With AI Agents — What You Need

This complements `Sprint-Tracker-Architecture-and-PRD.md`. That doc is *what* to
build. This one is *how an agent should build it, and what you need to provide*
for that to be safe and sustainable rather than a one-off demo.

## 1. What's already in this repo for the agent to use
- `CLAUDE.md` — master instructions any coding agent reads first
- `/skills/*/SKILL.md` — coding standards for backend, frontend, testing, git
  workflow, and security/config — the agent must consult these before writing code
- `/agents/*.md` — role definitions for Requirements Validator, Coder, Reviewer,
  Tester/Automation-Builder, and Approver
- `.github/workflows/ci.yml` — a real CI pipeline that mechanically enforces
  build correctness on every PR (extend it with lint/test scripts as those get built)

These are a starting point, not final — treat them the way you'd treat a first
draft of a test plan: refine as gaps show up in practice.

## 2. What you actually need (local-only, single-user setup)

Much shorter list now that this isn't going to the cloud yet:

| Item | Purpose |
|---|---|
| Your GitHub repo | Real git history, PRs, and a place for CI to run against |
| Docker Desktop (or a local PostgreSQL install) | The app needs a real Postgres instance — `docker-compose.yml` at the repo root gives you one with `docker compose up -d`, no manual Postgres install needed |
| Node.js 20+ | Runs both the backend (NestJS) and frontend (Vite/React) |
| GitHub Actions (free tier) | Still worth keeping — it validates every PR (build + eventually tests) even though you're not deploying anywhere yet. Catching a broken build before it hits your machine is the whole point of CI, cloud or not |

**Explicitly deferred, not needed yet:** Azure subscription, Azure AD app registration, Key Vault, domain name, staging/prod environments. All of that only becomes relevant once you're ready for the SharePoint integration and/or hosting beyond your own machine — revisit the earlier version of this guide at that point.

### Running it entirely on your machine
```bash
# one-time / whenever you need the DB
docker compose up -d

# backend
cd backend
cp .env.example .env
npm install
npx prisma migrate dev --name init
npm run start:dev          # http://localhost:4000/api

# frontend (separate terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```
That's the whole "production" for now — your machine, running two `npm` processes and a Docker container. No deploy step, no hosting account, nothing else required.

## 3. How the agent roles actually run in practice
Claude Code is the right tool for this — it's built for exactly this kind of
delegated, repo-aware coding work, and can be pointed at this repo with
`CLAUDE.md` picked up automatically. For the exact mechanics of configuring
multiple agent sessions/subagents in your installed version, check
https://docs.claude.com/en/docs/claude-code/overview — that surface has moved
fast and I'd rather point you at the current docs than guess at a syntax that
may have changed since my training data.

The important part isn't the exact tool syntax — it's the **separation**:
run Requirements Validator, Coder, Reviewer, Tester, and Approver as genuinely
separate sessions/contexts, each pointed at the relevant file(s) in `/agents/`.
A single session reviewing its own code is not a review — it's confirmation bias
with extra steps.

## 4. The loop, end to end (local-hosting version)
```
Feature request
   → Requirements Validator produces acceptance criteria (flags ambiguity)
   → Coder implements + writes tests, opens PR on GitHub
   → Tester/Automation-Builder runs the suite, reports gaps
   → Reviewer checks the diff against criteria + standards (separate session)
   → Approver confirms the gate sequence, merges to main
   → GitHub Actions CI validates the build (no deploy step — nowhere to deploy to yet)
   → You: `git pull`, restart your local `npm run start:dev` / `npm run dev` processes
```
The last step is manual and that's fine — it's your machine, you're the only
user, there's no meaningful "staging vs prod" distinction until this leaves
your laptop. Keep the review/test gates anyway: they're what stops an agent
from quietly introducing a data-integrity bug in the gating logic, which
matters just as much locally as it would in production.

Still turn on branch protection on GitHub (require CI to pass + at least one
approving review before merging to `main`) — a five-minute setting that keeps
the gates real instead of optional under time pressure.

## 5. Testing "in use" — dogfooding before it matters
Since it's just you for now: run your actual current sprint's tasks through the
app in parallel with whatever you use today for at least a week before trusting
it as your real record. You'll catch workflow friction (a gating rule that's
technically correct but annoying in practice) faster than any agent will.

## 6. When you're ready for SharePoint / broader access
Nothing in this phase is wasted work — the Azure AD app registration, Key
Vault, hosting, and SharePoint Graph sync all bolt on later without needing to
rearchitect anything already built. Come back to the earlier (fuller) version
of this guide's account/access table when that time comes.

## 6. What I genuinely can't do from here
I don't hold persistent infrastructure credentials, can't maintain a long-running
deployed service, and can't act as your CI runner. What I've given you is the
scaffold, the standards, and the role structure — an agent (Claude Code, running
against your repo and your infrastructure, with your accounts) does the ongoing
building/testing/deploying. I'm glad to keep building out the actual application
code with you here, and to help you debug or extend the CI/agent setup as you
wire it up.

## Suggested next step
Pick one: (a) I keep building app features here (Excel export, forms, etc.), or
(b) we spend a turn making the CI pipeline and skill files more complete — real
lint configs, a seed script, first Playwright tests — so the agent has a fully
enforced baseline before it starts making independent changes.
