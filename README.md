# CloudLedger

[![CI](https://github.com/sajwansarthak/cloudledger/actions/workflows/ci.yml/badge.svg)](https://github.com/sajwansarthak/cloudledger/actions/workflows/ci.yml)

**Track cloud spend across providers, projects and budgets.** A MERN-stack app (MongoDB, Express, React, Node.js) built for the Frigga Cloud Labs software developer internship assessment.

![CloudLedger dashboard](docs/screenshots/dashboard.png)

---

## Contents

- [The problem](#the-problem)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [Known limitations](#known-limitations)
- [Code0 usage](#code0-usage)

---

## The problem

Small teams often run workloads on more than one cloud: an API on AWS, a data warehouse on Google Cloud, a few droplets on DigitalOcean. Each provider has its own billing console, so nobody sees the whole picture. Typical results:

- a project quietly overruns its budget and nobody notices until the invoice arrives;
- a VM is "stopped" but its disks, IPs or snapshots keep billing every month;
- one service suddenly doubles in cost and the spike gets lost in the total.

**CloudLedger** gives a team one place to record what each cloud resource costs each month, grouped by project and checked against a budget. It then points out what needs attention.

## Features

| Area              | What it does                                                                                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Accounts**      | Register, log in and log out. Sessions use an httpOnly cookie, and every user sees only their own data.                                                                                                                                           |
| **Projects**      | Create, edit and delete projects. Each has a monthly budget and an alert threshold (for example, warn at 80%).                                                                                                                                    |
| **Resources**     | Track the resources a project pays for: provider (AWS, Google Cloud, Azure, DigitalOcean, other), category, service, region, environment and status (active, stopped, terminated).                                                                |
| **Monthly costs** | Enter a whole month of costs for every resource on one screen, the way you would copy figures from an invoice. Includes "copy last month", a live total and per-row validation. Saving the same month again updates it instead of duplicating it. |
| **Cost history**  | Month-by-month history for each resource, with delete and a CSV download of every recorded month.                                                                                                                                                 |
| **Dashboard**     | Spend this month compared with last month, combined budget use, a 6-month trend against the budget, a budget status for each project, and spend split by provider and by category.                                                                |
| **Insights**      | Computed by the API: **over budget**, **near budget** (threshold reached), **idle spend** (a stopped or terminated resource still billing) and **cost spikes** (at least 1.5x last month and at least $10 more).                                  |
| **Month picker**  | Every view can step back through earlier months. Future months are blocked because they have no actual spend yet.                                                                                                                                 |
| **Demo data**     | `npm run seed` creates a demo account with 4 projects and 6 months of realistic history.                                                                                                                                                          |

## Tech stack

| Layer              | Technology                                                                      | Why                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Database           | **MongoDB 8** with **Mongoose 9**                                               | Schemas, validation and indexes; the aggregation pipeline produces the dashboard figures                   |
| API                | **Node.js 22**, **Express 5**                                                   | Express 5 forwards errors from async handlers to the error middleware, so no try/catch wrappers are needed |
| Validation         | **Zod 4**                                                                       | One schema per request shape gives parsing, typing and field-level error messages                          |
| Auth               | **JWT** in an **httpOnly cookie**, **bcrypt**                                   | JavaScript on the page cannot read the token                                                               |
| Security           | **helmet**, **express-rate-limit**, CORS allow-list                             | Security headers, and rate limits on login and registration to slow brute-force attempts                   |
| Frontend           | **React 19**, **React Router 8**, **Vite 8**                                    |                                                                                                            |
| Server state       | **TanStack Query 5**                                                            | Caching, refetching after changes, and keeping the previous month on screen while the next one loads       |
| Styling and charts | **Tailwind CSS 4**, **Recharts 3**                                              |                                                                                                            |
| Tests              | **Vitest**, **Supertest**, **mongodb-memory-server**, **React Testing Library** |                                                                                                            |
| Delivery           | **Docker Compose** (MongoDB + API + nginx), **GitHub Actions** CI               |                                                                                                            |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React app<br/>TanStack Query cache]
  end
  subgraph "client container (nginx)"
    STATIC[Static files]
    PROXY["/api proxy"]
  end
  subgraph "server container (Express)"
    R[Routes] --> V[Zod validation] --> C[Controllers] --> S[Services] --> M[Mongoose models]
    E[Central error handler]
  end
  DB[(MongoDB)]

  UI -- "GET /, /projects/..." --> STATIC
  UI -- "fetch /api/* + session cookie" --> PROXY --> R
  M --> DB
```

In development, Vite's dev server takes nginx's place and proxies `/api` to Express. Either way the browser sees a **single origin**, so the session cookie works without cross-site cookie settings.

### Project structure

```
cloudledger/
├── server/                      Express API
│   ├── src/
│   │   ├── app.js               builds the Express app (no listen, so tests can import it)
│   │   ├── server.js            connects to MongoDB, starts HTTP, shuts down gracefully
│   │   ├── config/              environment validation (fails fast), DB connection
│   │   ├── routes/              URL to middleware chain to controller
│   │   ├── middleware/          requireAuth, validate(zod), errorHandler, notFound
│   │   ├── validators/          Zod schemas for every request body, params and query
│   │   ├── controllers/         HTTP only: read req.valid, call a service, send JSON
│   │   ├── services/            business logic and database access
│   │   ├── models/              Mongoose schemas and indexes
│   │   └── utils/               money (cents), months, budget status, AppError
│   ├── scripts/seed.js          demo account with six months of data
│   └── tests/                   unit and API integration tests
├── client/                      React app
│   └── src/
│       ├── api/                 fetch wrapper (ApiError) and endpoint functions
│       ├── context/             auth, selected month, toasts
│       ├── components/          layout, modal, meters, stat tiles, charts
│       ├── features/            forms and tables for projects, resources, dashboard
│       ├── pages/               route-level screens
│       └── lib/                 formatting, validation, constants, chart ticks
├── docker-compose.yml           mongo + server + client (nginx)
└── .github/workflows/ci.yml     lint, test, build and docker build on every push
```

### Request lifecycle (example: `PUT /api/projects/:id/costs`)

1. **Route** `project.routes.js` runs `requireAuth`, which verifies the JWT cookie and loads the user.
2. **`validate({ params, body })`** parses the request with Zod. A bad month, a negative amount, more than 2 decimals or a repeated resource causes a `ZodError`.
3. **Controller** `cost.controller.js` passes `req.user.id` and the validated body to the service.
4. **Service** `cost.service.js` checks that the project belongs to the user. It then checks **every** resource id before writing anything, and runs one `bulkWrite` of upserts keyed on `(resource, month)`.
5. Any error thrown along the way reaches **`errorHandler`**, which always responds in the same shape:

```json
{
  "error": {
    "message": "Validation failed",
    "details": [{ "field": "entries.0.amount", "message": "Cannot be negative" }]
  }
}
```

### Data model

| Collection    | Key fields                                                                                       | Indexes                                                          |
| ------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `users`       | `name`, `email`, `passwordHash` (hidden from queries by default)                                 | `email` unique                                                   |
| `projects`    | `owner`, `name`, `description`, `monthlyBudgetCents`, `alertThreshold`                           | `(owner, name)` unique, case-insensitive                         |
| `resources`   | `owner`, `project`, `name`, `provider`, `category`, `service`, `region`, `environment`, `status` | `(project, name)` unique, case-insensitive                       |
| `costentries` | `owner`, `project`, `resource`, `month` ("YYYY-MM"), `amountCents`                               | `(resource, month)` unique; `(owner, month)`; `(project, month)` |

### API

All endpoints are under `/api`. Everything except register, login, logout and health requires the session cookie.

| Method                     | Path                                              | Purpose                                                                           |
| -------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------- |
| `GET`                      | `/health`                                         | Liveness and database status (503 if MongoDB is down)                             |
| `POST`                     | `/auth/register` · `/auth/login` · `/auth/logout` | Sessions (register and login are rate-limited)                                    |
| `GET`                      | `/auth/me`                                        | Current user                                                                      |
| `GET`                      | `/dashboard?month=YYYY-MM`                        | Totals, 6-month trend, provider and category breakdown, project budgets, insights |
| `GET` / `POST`             | `/projects?month=`                                | List with spend and budget status / create                                        |
| `GET` / `PATCH` / `DELETE` | `/projects/:id`                                   | Summary with trend / update / delete (removes its resources and costs too)        |
| `GET` / `POST`             | `/projects/:id/resources?month=`                  | Resources with this month's cost, last month's cost and % change / create         |
| `PUT`                      | `/projects/:id/costs`                             | Record a month of costs in bulk (`amount: null` clears an entry)                  |
| `PATCH` / `DELETE`         | `/resources/:id`                                  | Update / delete (removes its cost history too)                                    |
| `GET`                      | `/resources/:id/costs`                            | Cost history (latest 24 months)                                                   |
| `GET`                      | `/resources/:id/costs/export`                     | Full cost history as a CSV download                                               |
| `DELETE`                   | `/costs/:id`                                      | Delete a single cost entry                                                        |

### Design decisions

- **Money is stored as integer cents.** Floating point cannot represent most decimals exactly (`0.1 + 0.2 !== 0.3`), so summing dollars in an aggregation would slowly drift. Values are converted to cents at the API boundary and summed as integers, which is exact. The validators also reject amounts with more than 2 decimal places.
- **Months are `"YYYY-MM"` strings.** They sort correctly as text, so range queries (`$gte`/`$lte`) and grouping need no date maths and have no timezone bugs. Both client and server work out "the current month" in UTC.
- **Every query is scoped to the owner.** A service loads a record with `{ _id, owner }`. Someone else's record returns **404, not 403**, so the API never confirms that an id exists in another account. Tests check this for every resource type.
- **Recording costs is all-or-nothing and safe to repeat.** All ids are validated before anything is written, and each entry is an upsert on a unique `(resource, month)` index. Saving the same month twice therefore updates it and never creates a duplicate.
- **Dashboard queries run in parallel.** Four aggregations run together. `$facet` computes the provider, category and project groupings in a single pass over the month's entries, and the `(owner, month)` index supports every `$match`.
- **Session token in an httpOnly cookie, not localStorage.** An XSS bug therefore cannot read the token. `SameSite=Lax` blocks the cookie on cross-site POSTs, and `Secure` is on in production. Login runs bcrypt even when the email doesn't exist, so response time doesn't reveal which emails are registered.
- **Validation on both sides.** The client checks the same rules for instant feedback, and the server is the authority. Server field errors (`details[].field`) are mapped back onto the matching inputs, and a duplicate name (409) appears under the name field.
- **Deletes remove child records first.** Costs are deleted, then resources, then the project. If the process stops halfway, the project still exists and the delete can be retried, with no orphaned records left behind.
- **Accessible data display.** Budget status is never shown by colour alone: each status has an icon and a label, and meters have readable names. Every chart has a **Table** view with the same numbers. The chart colours were checked with a colour-vision-deficiency validator.
- **Code splitting.** Signed-in pages are lazy-loaded, so the login page doesn't download the charting library (initial JS is about 95 KB gzipped).

## Getting started

### Prerequisites

- **Docker** (for the one-command setup, or just for MongoDB), or a local MongoDB 7+
- **Node.js 22+** and npm, for local development

### Option A: everything in Docker (quickest)

```bash
git clone https://github.com/sajwansarthak/cloudledger.git
cd cloudledger
docker compose up --build -d
docker compose exec server node scripts/seed.js   # optional demo data
```

Open **http://localhost:8080** and log in with **`demo@cloudledger.dev` / `demo1234`**, or create your own account.

### Option B: local development (hot reload)

```bash
git clone https://github.com/sajwansarthak/cloudledger.git
cd cloudledger
npm run install:all          # installs root, server and client dependencies
docker compose up -d mongo   # MongoDB on localhost:27017 (or use your own instance)
cp server/.env.example server/.env   # optional: every value has a dev default
npm run seed                 # optional demo data
npm run dev                  # API on :4000 and React on :5173 (proxying /api)
```

Open **http://localhost:5173**.

### Configuration (`server/.env`)

| Variable        | Default                                 | Notes                                                                          |
| --------------- | --------------------------------------- | ------------------------------------------------------------------------------ |
| `MONGODB_URI`   | `mongodb://127.0.0.1:27017/cloudledger` |                                                                                |
| `JWT_SECRET`    | dev-only fallback                       | **Required in production**, at least 32 characters (`openssl rand -hex 32`)    |
| `PORT`          | `4000`                                  |                                                                                |
| `SESSION_DAYS`  | `7`                                     | Session cookie and JWT lifetime                                                |
| `CLIENT_ORIGIN` | `http://localhost:5173`                 | CORS allow-list, only needed if the frontend runs on another origin            |
| `COOKIE_SECURE` | `true` in production                    | Set `false` only when serving over plain HTTP (as the local Docker stack does) |
| `TRUST_PROXY`   | `0`                                     | Number of proxies in front of the API (`1` behind nginx)                       |

### Useful scripts (from the repository root)

| Command         | What it does                    |
| --------------- | ------------------------------- |
| `npm run dev`   | API and web app with hot reload |
| `npm test`      | All server and client tests     |
| `npm run lint`  | ESLint for both packages        |
| `npm run build` | Production build of the client  |
| `npm run seed`  | Reset the demo account's data   |

## Testing

```bash
npm test     # 83 tests: 54 server + 29 client
```

**Server (Vitest + Supertest + in-memory MongoDB, 54 tests).** These tests send real HTTP requests to the real Express app, backed by a throwaway MongoDB, so routing, validation, auth, database indexes and aggregations are all exercised together.

- Auth: registration validation; duplicate email in any letter case (409); the password hash is never returned; the cookie is `HttpOnly` and `SameSite=Lax`; a wrong password and an unknown email get the same error; tampered tokens and logout; the login rate limiter returns 429 on the 21st attempt.
- Projects: CRUD, validation, case-insensitive unique names, 6-month trend, cascade delete.
- Resources and costs: enum validation, duplicate names, bulk upsert and its idempotency, `null` clears an entry, future months, negative amounts and too many decimals rejected, a batch containing a resource from another project rejected **with nothing written**; CSV export contents and owner-only access.
- Dashboard: totals, trend, breakdowns and each insight rule, computed from a known scenario.
- **Isolation:** another user cannot read, edit or delete projects, resources or cost entries, and never sees them in lists or totals.
- Errors: malformed JSON (400), unknown routes (404), the health check.
- Unit: budget status thresholds, cents conversion (`0.29 * 100`), month arithmetic across years.

**Client (Vitest + React Testing Library, 29 tests).** Form validation and submitted payloads, server error mapping (field errors and 409), login redirecting back to the page the user wanted, the record-costs form sending only changed rows, the CSV download, budget meter accessibility, formatting and chart tick helpers.

**End-to-end walkthrough.** The main workflows were scripted and run in headless Chrome against the running app:

> sign-up validation → register → empty dashboard → create project (decimal validation, duplicate name from the server) → add resource → record costs (negative amount rejected) → table, budget status, dashboard totals and insight update → cost history → delete project (cascade) → unknown project id shows "not found" → log out → protected pages redirect to login.

**Bugs found and fixed during testing**

| Bug                                                                                  | Fix                                                                       |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Compact axis labels printed `$20.0K` (the currency format forces 2 minimum decimals) | Set `minimumFractionDigits: 0` (caught by a unit test)                    |
| After deleting a project, its page refetched the deleted project and logged 404s     | Remove that project's cached queries instead of invalidating them         |
| Chart y-axis ended on uneven values like `$4,485`                                    | `niceTicks()` picks round steps (1, 2, 2.5 or 5 × 10ⁿ)                    |
| The selected bar's value label was unreadable where the budget line crossed it       | White outline behind the label text                                       |
| Sidebar background stopped partway down long pages                                   | The sidebar now stretches to the page height and its content stays pinned |

CI (GitHub Actions) runs lint, tests and the client build for both packages, plus `docker compose build`, on every push and pull request.

## Screenshots

|                                                                                                                   |                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Dashboard:** totals, trend against budget, insights, budgets and breakdowns ![](docs/screenshots/dashboard.png) | **Project:** budget, 6-month trend and resources with month-over-month change ![](docs/screenshots/project-detail.png) |
| **Recording costs** with per-row validation and a live total ![](docs/screenshots/record-costs-validation.png)    | **Projects** with budget status ![](docs/screenshots/projects.png)                                                     |

## Known limitations

- **Costs are entered by hand.** There is no import from AWS Cost Explorer, GCP Billing or Azure Cost Management, and no CSV upload yet. That would be the natural next feature.
- **Single currency (USD).** There is no currency conversion.
- **Budgets have no history.** The budget line on the trend chart uses the current budget for every month.
- **The current month is treated as complete.** There is no forecast of month-end spend.
- **Cascading deletes are not wrapped in a MongoDB transaction** (that needs a replica set). The delete order keeps a partial failure retryable, but it is not atomic.
- **Sessions are stateless JWTs.** Logging out clears the cookie, but a stolen token stays valid until it expires (7 days by default). A per-user token version would allow revoking sessions on the server.
- **The Docker Compose defaults are for local use only.** The stack falls back to a placeholder `JWT_SECRET` and sends the session cookie over plain HTTP so that it runs with no setup. A real deployment must set its own `JWT_SECRET`, serve over HTTPS and set `COOKIE_SECURE=true`.
- **The password length limit counts characters, not bytes.** bcrypt ignores everything after the first 72 bytes, so the end of a password made of many multi-byte characters (such as emoji) is ignored.
- **CSV download follow-ups.** The API does not expose `Content-Disposition` through CORS, so a client on a different origin falls back to the filename `cost-history.csv`. The download's object URL is revoked straight after the click, and the client test covers only a successful download.
- **One user per workspace:** no teams, sharing or roles. No email verification or password reset.
- **The rate limiter is in-memory,** so it counts per API instance. Several instances would need a shared store such as Redis.
- On the login page the browser console shows one expected `401` from `GET /api/auth/me`, which is how the app finds out that nobody is signed in.

## Code0 usage

The first version of CloudLedger was built with help from Claude Code; those commits carry a `Co-Authored-By: Claude` line. After that I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) to extend and test the project. These are the activities I did with Code0.

### 1. Testing the login rate limiter

**Task.** Login and registration allow 20 attempts per IP every 15 minutes. The limiter is switched off in test mode so the other tests can sign in freely, which meant nothing tested the limiter itself.

**How Code0 helped.** Code0 wrote [`server/tests/auth-rate-limit.test.js`](server/tests/auth-rate-limit.test.js). The test mocks the config into a non-test environment so the limiter is active, sends 20 failed logins that each get `401`, and checks that the 21st gets `429` with the limiter's error message.

**What I verified.** I checked the limit of 20 and the error message in the test against the limiter in [`server/src/routes/auth.routes.js`](server/src/routes/auth.routes.js), and ran the full test suite to confirm the new test passes alongside the existing ones.

**Outcome.** The rate limiter is covered by the test suite and runs in CI.

### 2. CSV export of a resource's cost history

**Task.** The cost history dialog shows a resource's latest 24 months, but there was no way to take the data out of the app.

**How Code0 helped.** I used Code0's planning step first. It read the existing route, controller and service layers and wrote a plan covering the new endpoint, reuse of the existing ownership check, the download button, tests, risks and how to undo the change. The plan was approved before any code changed; its task list is in [`.code0/tasks/`](.code0/tasks/). Code0 then added `GET /api/resources/:id/costs/export`, a **Download CSV** button in the cost history dialog, two server tests (CSV contents and owner-only access) and a client test for the download.

**What I verified.**

- In the service, the export uses the same `findOwnedResource` check as the other resource endpoints, so another user's resource returns `404`.
- In the controller, the resource name is cleaned before it goes into the download filename, so quotes or slashes in a name cannot break the `Content-Disposition` header.
- I rebuilt the Docker stack, downloaded a CSV from the cost history dialog and compared it with the table.
- I ran the test suite. Two of the changed files did not match the project's Prettier style, and `npm run format` fixed them.

**Outcome.** Users can download a resource's full cost history as `<resource-name>-cost-history.csv` with `month,cost_usd` columns. The existing JSON history endpoint is unchanged.

### 3. Reviewing the dashboard calculations

**Task.** The dashboard's totals, budget percentages and insights come from MongoDB aggregations in [`server/src/services/dashboard.service.js`](server/src/services/dashboard.service.js), the hardest part of the code to read. I wanted an explanation of each calculation, checked against what the tests assert.

**How Code0 helped.** Code0's PR Reviewer explained the calculations and compared them with [`server/tests/dashboard.test.js`](server/tests/dashboard.test.js). Totals and trends are summed in integer cents and converted to dollars only in the response, budget percentages are rounded to one decimal place, and insights are sorted by severity. Every figure the tests assert ($725.50, $200.00, 262.8% and 55.8%) matched the code. It flagged one possible documentation mismatch, in the comment on `SPIKE_MIN_CENTS` in [`server/src/constants.js`](server/src/constants.js).

**What I verified.** I asked Code0 to check its explanation against the dashboard tests rather than take it on trust.

**Outcome.** No code change was needed. The flagged comment is correct: its $0.10 → $0.30 example triples but grows by only $0.20, which is exactly the kind of change the $10 floor is there to ignore. The reviewer's one flag was a false positive.

### 4. Security review of login and sessions

**Task.** Check the login and session code for security problems before submitting.

**How Code0 helped.** Code0 handed the review to its Security Reviewer agent, which reported four findings, each pointing at the files involved:

- **High:** [`docker-compose.yml`](docker-compose.yml) runs the API in production mode with a committed fallback `JWT_SECRET`, and the server accepts it. A deployment that kept the default would let anyone who has read the repository forge sessions.
- **Medium:** Compose sets `COOKIE_SECURE: 'false'`, so the session cookie is also sent over plain HTTP.
- **Medium:** logout only clears the cookie. Sessions are stateless JWTs, so a copied token stays valid until it expires (7 days by default, up to 30 with `SESSION_DAYS`).
- **Low:** the 72-character password limit counts characters, not bytes, but bcrypt only uses the first 72 bytes, so a password with multi-byte characters can go past it.

**What I verified.** I asked Code0 to check each finding against the source itself instead of accepting the reviewer's report. It confirmed all four from the cited files.

**Outcome.** No code was changed. The Compose defaults exist so the local Docker stack runs over plain HTTP with no setup, and the environment table already said `JWT_SECRET` is required in production. The logout finding was already under [Known limitations](#known-limitations); the Compose defaults and the password byte limit are now listed there too.

### 5. Reviewing the CSV change before committing it

**Task.** Review the uncommitted CSV export from activity 2 before committing it.

**How Code0 helped.** Code0's PR Reviewer found no blockers, two minor download issues and a test gap:

- The API's CORS settings do not expose the `Content-Disposition` header. If the client and API were on different origins, the browser could not read the server's filename and the download would fall back to `cost-history.csv`.
- [`CostHistory.jsx`](client/src/features/resources/CostHistory.jsx) revokes the download's object URL straight after clicking the link; revoking it a moment later is more reliable.
- The client test covers a successful download only, not a failed download or an empty history.

**What I verified.** I asked for the review before committing, and Code0 checked each point against the current files before reporting.

**Outcome.** No blockers. The two download issues and the missing tests are listed under [Known limitations](#known-limitations) as follow-up work.

**Overall experience.** The planning step worked well: for the CSV export, Code0 read the existing routes, services and components before proposing anything, and its plan listed the files it would change, the risks and how to undo it, so the approach could be checked before any code was written. Its output still needed review. Two of the files it changed did not match the project's formatting, and its rate-limiter test also turns on request logging, so every test run prints 21 extra log lines. I treated its reviews as leads to check against the code, not as conclusions, and that mattered: the one issue the dashboard review flagged turned out to be a false positive.
