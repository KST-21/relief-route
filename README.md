# ReliefRoute — Emergency Supply Allocation Simulator

An academic **Data Structures & Algorithms** project. ReliefRoute simulates the allocation of limited supplies (water, food, medicine, …) from supply depots to emergency shelters, compares two allocation strategies on identical inputs, and plans delivery routes through a road network with Dijkstra's algorithm. Admins oversee every depot, depot officers run one depot each, and shelter chiefs register their shelters and request supplies.

> **Educational simulation using fictional data.** It is not a real emergency-response, medical-triage or disaster-management system.

---

## Contents

1. [Features](#features)
2. [Roles and permissions](#roles-and-permissions)
3. [Tech stack](#tech-stack)
4. [Data structures & algorithms](#data-structures--algorithms)
5. [Architecture](#architecture)
6. [Database design](#database-design)
7. [Getting started (local)](#getting-started-local)
8. [Environment variables](#environment-variables)
9. [Scripts](#scripts)
10. [Testing](#testing)
11. [Deploying to Vercel + Neon](#deploying-to-vercel--neon)
12. [Demo scenario & walkthrough](#demo-scenario--walkthrough)
13. [Design decisions & assumptions](#design-decisions--assumptions)

---

## Features

| Area | What it does |
|---|---|
| **Dashboard** | Totals for available, requested and allocated supplies; shelter count; pending requests; completed runs; charts for inventory, urgency distribution and resource utilization; recent runs. Every figure comes from the database. |
| **Shelters** | Full CRUD. Unique shelter ID, population, urgency, auto-created graph node, per-resource requests, previous allocations, latest unmet demand and current route. |
| **Inventory** | Add, edit and delete resources; add, remove or set stock with an audit log; insufficient-stock warnings; per-resource allocation history. Each resource's stock is independent, and stock can never go negative. |
| **Allocation Simulator** | Runs *Registration Order* (FIFO queue), *Urgency First* (merge sort), or **Compare Strategies**, which runs both on independent copies of the same snapshot. Previews both processing orders before running. |
| **Route Planner** | Interactive React Flow graph: add, remove, edit, block and unblock roads; drag nodes; select a shelter to highlight its shortest path; route table with reachability. Routes recalculate after every change. |
| **Reports** | Per-run report: snapshot, allocation results per shelter and per resource, remaining stock, unmet demand, satisfaction status, routes, measured operation counts, charts and data-driven trade-off analysis. JSON export. |
| **Simulation History** | Paginated list of all runs, plus a run-vs-run comparison. Results are immutable after later scenario edits. |
| **Settings** | Scenario name and description, depot, theme (light, dark or system), and a demo reset that keeps history unless you explicitly ask to delete it. |
| **Accounts** | Email and password sign-in for every role. Admins create depot accounts; shelter chiefs register themselves with 5–10 photos of their shelter. |
| **Registrations** | Depot officers review each shelter registration's photos, then verify it (creating the shelter and its road-network node) or reject it with a note the chief can act on. |
| **My Shelter** | A verified shelter chief edits their shelter's supply requests and sees the supplies it has received. |

## Roles and permissions

Each depot owns its own scenario: inventory, shelters, road network, simulation runs and allocations. Codes such as `WATER` or `A-01` are unique within a depot, not across depots.

| Role | Can |
|---|---|
| **Admin** (depot manager) | View every depot, one at a time, using the depot menu in the sidebar or **Depots → View**. Open that depot's Dashboard, Inventory and Reports (allocation history), read-only. Create depot accounts (a depot plus its officer login). |
| **Depot Officer** | Run one depot: everything listed under Features, limited to that depot. Register shelters directly (for shelters without an internet connection; these are verified immediately). Review shelter registrations and verify or reject them after checking their photos. |
| **Shelter Chief** | Register an account and a shelter with 5–10 photos. Once verified, request supplies for that shelter only (resource names and units are shown, never depot stock) and see that shelter's allocation history only. |

Access is enforced on the server, in [`src/lib/auth/access.ts`](src/lib/auth/access.ts): every page, server action and route handler resolves the signed-in user and the depot it may act on, and every service query is scoped by that depot's id. The sidebar only hides links. Requests for another depot's records return *not found*.

**Sessions:** passwords are hashed with scrypt (Node's `crypto`, no native dependency). Signing in stores a random token in an `httpOnly`, `SameSite=Lax` cookie; the database keeps only its SHA-256 hash. Sessions last 30 days. [`src/proxy.ts`](src/proxy.ts) sends visitors without a session cookie to `/login` early; pages still check the session themselves.

**Registration photos** are stored in PostgreSQL (`ShelterImage.data`), so no extra storage service is needed. The browser downscales each photo to a JPEG of at most about 400 KB before upload; the server accepts only real JPEG, PNG or WebP files (checked from their bytes) of at most 1 MB each, and serves them only to admins, the reviewing depot's officer and the chief who uploaded them.

## Tech stack

- **Next.js 16** (App Router, Cache Components, Server Actions and Route Handlers), **TypeScript strict**
- **Tailwind CSS 4**, **shadcn/ui** (style `radix-nova`), **Lucide**, **Recharts 3**, **React Flow** (`@xyflow/react` 13)
- **PostgreSQL** (Neon in production) with **Prisma 7** (`prisma-client` generator + `@prisma/adapter-pg`)
- **React Hook Form** + **Zod 4**, **TanStack Table 9**
- **Vitest 5** + **React Testing Library**

> Prisma's npm `latest` tag pointed to an 8.0 release candidate during development, so the project pins the latest **stable** Prisma, 7.10.1.

## Data structures & algorithms

All algorithms live in [`src/algorithms`](src/algorithms). They are framework-independent and unit-tested, and the UI uses them directly. None of them are labels on static data.

| File | Structure / algorithm | Used for | Complexity |
|---|---|---|---|
| [`hashing.ts`](src/algorithms/hashing.ts) | Hash table (wrapper over `Map`) with insert / get / update / delete / has and duplicate-key protection | Shelter lookup by ID during allocation; resource lookup by ID while building snapshots and validating requests | O(1) average per operation |
| [`queue.ts`](src/algorithms/queue.ts) | FIFO queue: array + moving head index, with amortised compaction (no `shift()`) | Registration Order strategy | enqueue/dequeue O(1) amortised |
| [`sorting.ts`](src/algorithms/sorting.ts) | Stable top-down **merge sort** with comparison counter; comparator `Critical > High > Medium > Low`, ties by registration order | Urgency First strategy | O(n log n) time, O(n) space |
| [`allocation.ts`](src/algorithms/allocation.ts) | Greedy per-resource allocation: `allocated = min(requested, remaining)` | Both strategies and comparison | O(S·R) after ordering (S shelters, R resources) |
| [`graph.ts`](src/algorithms/graph.ts) | Undirected **adjacency list** `Map<nodeId, Edge[]>`; blocked edges kept but flagged | Road network | O(V + E) build and space |
| [`min-heap.ts`](src/algorithms/min-heap.ts) | Binary **min-heap** priority queue with deterministic tie-breaking | Dijkstra frontier | push/pop O(log n) |
| [`dijkstra.ts`](src/algorithms/dijkstra.ts) | **Dijkstra** (lazy deletion), path reconstruction, unreachable detection; skips blocked edges | Shortest depot → shelter routes | O((V + E) log V) |

**Guarantees enforced in code (and asserted at runtime):** no negative allocation, allocation ≤ demand, allocation ≤ stock, stock never negative, and every resource's stock balances. Each strategy deep-clones and freezes its input, so it can never affect the caller's data or the other strategy.

**Metrics are measured, not estimated:** the reports show queue operations, sort comparisons, hash lookups, allocation steps, Dijkstra nodes settled, edges relaxed, heap operations and `performance.now()` timings recorded during the run.

## Architecture

```
src/
├── algorithms/        Pure DSA implementations (no framework imports)
├── services/          Business logic + Prisma access (server-only)
├── actions/           Server Actions: validate → call service → revalidate
├── app/
│   ├── (auth)/        Sign-in and shelter registration (public)
│   ├── (dashboard)/   Pages (Server Components) + loading / error boundaries
│   └── api/           Route Handlers (REST) reusing the same services
├── components/        UI: layout, shared, shelters, inventory, simulation, routes, reports, …
├── lib/
│   ├── auth/          Password hashing, sessions, access checks (who may act on which depot)
│   ├── db/            Prisma client, demo-data loader
│   ├── simulation/    Route analysis + stored-result types
│   ├── validations/   Zod schemas shared by forms and server
│   └── constants/     Demo scenario, navigation
├── types/             Domain types shared by all layers
├── proxy.ts           Early redirect to /login when there is no session cookie
└── generated/prisma/  Generated Prisma client (git-ignored)
prisma/                schema.prisma, migrations/, seed.ts
tests/                 algorithms/, services/ (DB), components/ (RTL)
```

- **Business logic lives only in `services/`.** Server Actions (`src/actions`) and Route Handlers (`src/app/api`) are thin wrappers around the same functions.
- **Errors:** services throw `AppError` with user-safe messages. Every other error (Prisma, unexpected) is logged on the server and shown to the user as a generic message, with no stack traces or DB details.
- **Rendering:** Cache Components is enabled. Pages call `connection()` and stream inside the `loading.tsx` Suspense boundary, so data is always live.

### REST endpoints

All endpoints use the session cookie and act on the caller's depot (an admin's selected depot). They answer `401` without a session and `403` for a role that may not use them.

| Method | Path | Who | Description |
|---|---|---|---|
| GET | `/api/shelters` | Officer | Shelters with requests |
| POST | `/api/shelters` | Officer | Register a shelter `{ code, name, population, urgency }` |
| GET | `/api/resources` | Officer, admin | Inventory with demand / shortfall |
| GET | `/api/resources/export` | Officer, admin | Inventory as CSV |
| GET | `/api/routes` | Officer | Road network + current Dijkstra routes |
| GET | `/api/simulations?page=&pageSize=` | Officer | Run history |
| POST | `/api/simulations` | Officer | Run a simulation `{ mode: "REGISTRATION_ORDER" \| "URGENCY_FIRST" \| "COMPARISON" }` |
| GET | `/api/simulations/:id` | Officer | Full stored report (used by "Export JSON") |
| GET | `/api/registration-images/:id` | See [Roles](#roles-and-permissions) | One shelter registration photo |

## Database design

See [`prisma/schema.prisma`](prisma/schema.prisma).

```
Depot 1──1 Scenario 1──* SimulationRun 1──* AllocationResult
      1──* Resource                   1──* RouteResult
      1──* Shelter, GraphNode, SimulationRun, Allocation, ShelterRegistration
      1──1 User (its officer)
Resource 1──* ShelterRequest *──1 Shelter 1──1 GraphNode
Resource 1──* InventoryAdjustment          GraphNode 1──* Road (from / to)
User 1──* Session    User 1──1 ShelterRegistration 1──* ShelterImage    User *──1 Shelter (its chief)
```

- **Accounts:** `User` (role `ADMIN`, `DEPOT_OFFICER` with a unique `depotId`, or `SHELTER_CHIEF` with a unique `shelterId` once verified), `Session`, `ShelterRegistration` (`PENDING` → `APPROVED` or `REJECTED`; a rejected one can be resubmitted) and `ShelterImage`.
- **Depot ownership:** `Scenario`, `Resource`, `GraphNode`, `Shelter`, `SimulationRun` and `Allocation` carry `depotId`. A depot and its own graph node reference each other, so the node's foreign key to the depot is `DEFERRABLE INITIALLY DEFERRED` (checked at commit). Depots are created in a transaction for this reason.

- **Live data:** `Resource`, `InventoryAdjustment`, `Shelter`, `ShelterRequest` (unique per shelter × resource), `GraphNode` (DEPOT | SHELTER), `Depot`, `Road` (stored with a canonical node order, and unique per pair so duplicates in either direction are rejected).
- **History:** `SimulationRun` stores an immutable JSON `scenarioSnapshot` (inputs), `strategyResults` (summaries, processing order, metrics) and `routeMetrics`. `AllocationResult` and `RouteResult` rows hold denormalized codes and names, and **deliberately have no foreign keys to live shelters or resources**, so editing or deleting scenario data never changes history.
- **Deletion behaviour:** deleting a shelter deletes its node (cascading to roads and requests). Deleting a resource cascades to its requests and adjustments. Deleting a run cascades to its result rows. The depot node is `Restrict`.
- **Integers** for quantities and travel times (minutes). Related writes use transactions. Stock adjustments use an optimistic check, so concurrent changes can't push stock negative.

## Getting started (local)

Requirements: **Node.js ≥ 20.9** (developed on Node 24), **npm**, and a **PostgreSQL** database (a local server or a free Neon project).

```bash
npm install                      # also runs `prisma generate`
cp .env.example .env             # then edit DATABASE_URL (and TEST_DATABASE_URL)
npm run db:migrate               # apply migrations (prisma migrate dev)
npm run db:seed                  # demo accounts + the fictional demo scenario
npm run dev                      # http://localhost:3000
```

The seed creates these accounts if they do not exist yet (existing accounts and their passwords are never changed):

| Email | Role | Password |
|---|---|---|
| `admin@reliefroute.local` | Admin | `SEED_ADMIN_PASSWORD`, default `admin-demo-123` |
| `central@reliefroute.local` | Officer, Central Supply Depot | `SEED_DEMO_PASSWORD`, default `demo-password-123` |
| `north@reliefroute.local` | Officer, Northern Supply Depot | same as above |
| `chief@reliefroute.local` | Shelter chief, A-01 at Central (verified) | same as above |

Both depots get the demo scenario. **Set `SEED_ADMIN_PASSWORD` and `SEED_DEMO_PASSWORD` before seeding any shared database.**

**Upgrading an existing database:** the `auth_roles_multi_depot` migration assigns all existing data (inventory, shelters, roads, runs, allocations) to the existing depot, creating one if needed. Then run `npm run db:seed` to create the accounts; the first demo officer takes over that depot.

Local Postgres example: `DATABASE_URL="postgresql://postgres@localhost:5432/reliefroute"`.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Runtime connection used by the app. On Neon use the **pooled** string (`…-pooler…`, `sslmode=require`). |
| `DIRECT_DATABASE_URL` | recommended on Neon | Direct (non-pooled) connection used by Prisma Migrate. Falls back to `DATABASE_URL`. |
| `TEST_DATABASE_URL` | for DB tests | Separate database for service tests. **The tests delete its data.** DB tests are skipped if this is unset. |
| `SEED_ADMIN_EMAIL` | no | Admin account created by `db:seed` (default `admin@reliefroute.local`). |
| `SEED_ADMIN_PASSWORD` | on shared databases | Its password (default `admin-demo-123`, for local demos only). |
| `SEED_DEMO_PASSWORD` | on shared databases | Password for the seeded officers and shelter chief (default `demo-password-123`). |

No secrets are committed. `.env*` is git-ignored except `.env.example`.

## Scripts

| Script | Description |
|---|---|
| `npm run dev` / `build` / `start` | Develop / production build (`prisma generate && next build`) / serve |
| `npm run lint` · `npm run typecheck` | ESLint · `tsc --noEmit` |
| `npm test` · `npm run test:algorithms` · `npm run test:watch` | All tests · algorithm tests only · watch mode |
| `npm run db:migrate` | `prisma migrate dev` (development) |
| `npm run db:deploy` | `prisma migrate deploy` (production) |
| `npm run db:seed` | Create missing demo accounts and load the demo scenario into both demo depots, keeping history (`npm run db:seed -- --clear-history` to also delete runs) |
| `npm run db:studio` | Prisma Studio |

## Testing

```bash
npm run test:algorithms   # no database needed
npm test                  # everything; DB tests need TEST_DATABASE_URL
```

Before the first run, apply migrations to the test database:
`DATABASE_URL="$TEST_DATABASE_URL" npx prisma migrate deploy`.

- **`tests/algorithms`:** queue (FIFO, peek, empty, compaction), hash table (CRUD, duplicates), sorting (each urgency pair, stability, tie-breaks), allocation (full, partial, zero stock, insufficient, multi-resource, priority, invariants, independence, reproducibility, exact demo results), graph and Dijkstra (direct, alternative and multiple paths, blocked, unreachable, zero weights, invalid references).
- **`tests/services`:** shelter CRUD, inventory adjustments and constraints, road management and recalculation, simulation persistence, **historical snapshot integrity after edits**, reset behaviour, pagination, invalid input, **depot isolation** (no reads or writes across depots), shelter registration (photo rules, approval, rejection and resubmission, photo access) and sign-in.
- **`tests/lib`:** CSV parsing and password hashing.
- **`tests/components`:** RTL tests for badges, the comparison table (driven by real algorithm output), trade-off text and processing order.

## Deploying to Vercel + Neon

1. **Create a Neon project** and copy two connection strings: the *pooled* one (`DATABASE_URL`) and the *direct* one (`DIRECT_DATABASE_URL`).
2. **Apply migrations and seed** (from your machine, once):
   ```bash
   DATABASE_URL="<pooled>" DIRECT_DATABASE_URL="<direct>" npm run db:deploy
   DATABASE_URL="<pooled>" npm run db:seed
   ```
3. **Import the repository in Vercel.** Framework preset: Next.js. The default build command `npm run build` already runs `prisma generate`.
4. **Set environment variables** in Vercel (Production and Preview): `DATABASE_URL`, `DIRECT_DATABASE_URL`. Seed with `SEED_ADMIN_PASSWORD` and `SEED_DEMO_PASSWORD` set (step 2) so the deployed accounts do not use the default passwords.
5. Deploy. For future schema changes, create migrations locally (`npm run db:migrate`) and apply them with `npm run db:deploy`. You can also set Vercel's build command to `npm run db:deploy && npm run build` to migrate on every deploy.

## Demo scenario & walkthrough

Seeded data ([`src/lib/constants/demo-scenario.ts`](src/lib/constants/demo-scenario.ts)):

| Resource | Stock | | Shelter (registration order) | Urgency | Water | Food | Medicine |
|---|---:|---|---|---|---:|---:|---:|
| Drinking water | 100 | | 1. C-03 | Medium | 50 | 40 | 15 |
| Food | 150 | | 2. A-01 | Critical | 100 | 50 | 20 |
| Medicine | 50 | | 3. D-04 | Low | 30 | 20 | 10 |
| | | | 4. B-02 | High | 70 | 80 | 10 |

Registration order is intentionally different from urgency order, so the strategies differ. Expected comparison results (also asserted in tests):

| | Registration Order | Urgency First |
|---|---:|---:|
| Processing order | C-03, A-01, D-04, B-02 | A-01, B-02, C-03, D-04 |
| Total allocated / requested | 300 / 495 | 300 / 495 |
| Critical demand covered | 70.6% | 100% |
| Medium demand covered | 100% | 33.3% |

Road network: Depot–A-01 12, Depot–B-02 7, B-02–A-01 3, Depot–C-03 20, B-02–C-03 9, C-03–D-04 6, A-01–D-04 15, Depot–D-04 18 (**blocked**). Shortest routes: B-02 7 min, A-01 10 min (via B-02, beating the direct 12), C-03 16 min (via B-02), D-04 22 min (via B-02 → C-03). Unblocking Depot–D-04 changes D-04 to 18 min.

**Suggested demo:** sign in as `central@reliefroute.local` → Dashboard → Allocation Simulator → *Compare strategies* → read the report → Route Planner: block Depot–B-02 and watch A-01 switch to the direct road → History: run again and compare the two runs → Settings: reset demo data. Then register a new shelter at `/register` with 5 photos, verify it under **Registrations**, and sign in as the admin to switch between the two depots.

## Design decisions & assumptions

- **Simulations are what-if experiments.** They never change live stock or requests, so strategies can be compared fairly on the same scenario. "Total allocated" on the dashboard refers to the latest run.
- **One working scenario per depot.** The depot's `Scenario` record names it, and every run stores a full snapshot plus the scenario name at run time.
- **Admins view, officers change.** Admins see a depot's Dashboard, Inventory and Reports read-only; links into officer-only pages are shown as plain text for them.
- **A verified shelter is an ordinary shelter.** Approval creates it exactly as an officer would; until then it is not part of simulations, allocation or routing. Deleting a shelter keeps the chief's account but unlinks it.
- **Photo uploads and hosting limits:** server actions accept up to 11 MB (`next.config.ts`), but Vercel functions cap request bodies at 4.5 MB. Browser-side compression keeps 10 photos well under that.
- **Roads are two-way** with integer, non-negative travel times in minutes.
- **Satisfaction:** *Fully* = every requested line fully met; *Unserved* = nothing allocated; *Partial* = anything in between; shelters without requests are *No request* and are excluded from the counts.
- **Utilization** = allocated ÷ initial stock; **demand coverage** = allocated ÷ requested.
- **Pending requests** = shelter × resource request lines with quantity > 0.
- **Shelter and resource IDs are immutable** once created (they're referenced by historical snapshots) and are stored uppercase.
- Dates are displayed in UTC so server and client render identically.
