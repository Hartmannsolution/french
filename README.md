# French SRS App Specification

For day-to-day usage instructions (start, stop, import/export, deploy), see [README.MANUAL.md](README.MANUAL.md).

This README is the source-of-truth specification for rebuilding this project as a React application backed by an Express server with MongoDB persistence.

The target system is a French spaced repetition trainer with:

- a React single-page app for study workflows
- an Express API that follows REST principles
- MongoDB as the system of record
- seeded French study content imported from repository files
- deck management, card editing, review scheduling, stats, and backup/export flows

Another agent should be able to implement the application from this document without inferring missing behavior.

## 1. Product Goal

Build a personal French study application that behaves like a lightweight Anki-style trainer for:

- vocabulary
- expressions
- conversations
- sentences
- conjugation patterns

The user must be able to:

- browse and study cards
- review due cards with spaced repetition grading
- edit existing cards during study
- create new cards and decks
- inspect queue and performance metrics
- persist all meaningful state in MongoDB through a REST API

## 2. Architecture Decision

The system must be implemented as a client-server application.

### 2.1 Frontend

- React 19
- Vite
- React Router
- fetch-based API client

### 2.2 Backend

- Node.js
- Express
- MongoDB
- Mongoose is allowed and recommended for schema enforcement

### 2.3 Persistence

MongoDB is the canonical persistence layer.

The frontend may use local component state and optional short-lived UI cache, but the source of truth for cards, decks, review progress, settings, and review history must be the Express API backed by MongoDB.

### 2.4 API style

The API must follow REST principles:

- resource-oriented URLs
- correct use of HTTP verbs
- stateless requests
- JSON request and response bodies
- meaningful status codes
- clear separation between collections and individual resources

## 3. Product Principles

1. Server is the source of truth.
The client must not own authoritative business data.

2. Resource-oriented API.
The backend must expose stable REST resources rather than RPC-style endpoints.

3. Deterministic scheduling.
Given the same card state and grade, the next review state must always be the same.

4. Recoverable data.
The user must be able to export and restore learning data.

5. Seeded but editable.
The repository seed content initializes the dataset, but user edits must persist independently.

6. Minimal complexity.
Avoid introducing queues, websockets, SSR, or background workers in v1.

## 4. In Scope

- React SPA with routes for dashboard, study, decks, add card, review queue, stats, settings
- Express REST API under `/api`
- MongoDB persistence
- Seed import from `french_spaced_repetition_clean_stable.json`
- CRUD for decks and cards
- Review grading and scheduling
- Aggregated dashboard and stats views
- Backup export/import
- Health endpoint for operations

## 5. Out of Scope

- multi-user collaboration
- social features
- media attachments
- advanced Anki parity like tags, buried siblings, custom templates, or note types
- background job infrastructure
- offline-first sync conflict resolution

## 6. Primary User Stories

1. As a learner, I want to review due cards so I can improve my French every day.
2. As a learner, I want to add and edit cards so the study set evolves with my needs.
3. As a learner, I want to organize cards into decks and selectively practice those decks.
4. As a learner, I want to inspect queue size and study statistics.
5. As an operator, I want a backend with explicit REST resources so the app is maintainable and debuggable.
6. As an operator, I want MongoDB persistence so app data survives browser refreshes, devices, and deployments.

## 7. Target Tech Stack

- Frontend: React 19, Vite, React Router
- Backend: Express 5 or stable Express 4-compatible patterns
- Database: MongoDB
- ODM: Mongoose recommended
- Validation: schema validation at API boundary, either Mongoose validation alone or Mongoose + Zod/Yup/custom validators
- Deployment: Caddy or Nginx reverse proxy in front of Express and static assets

## 8. Repository Inputs

The repository contains French learning content and generated seed card data.

### 8.1 Source content files

Examples:

- `conversations.md`
- `verbs.md`
- `mots.md`
- `lexpressions.md`
- `conjugaison.md`
- `sentences.md`
- `udtryk.md`
- `y_en_les.md`
- `journal/*.md`

### 8.2 Seed card file

- `french_spaced_repetition_clean_stable.json`

This file is the canonical seed import input for v1.

The application should ship with a seed import mechanism that reads this file and inserts or upserts initial cards into MongoDB.

## 9. Domain Model

The domain is centered on decks, cards, progress, review events, and user settings.

### 9.1 Deck

```json
{
	"id": "6651f7d1f0f8b7c1c3a80001",
	"name": "conjugaison",
	"slug": "conjugaison",
	"description": "Seeded deck from conjugaison.md",
	"sourceType": "seed",
	"archived": false,
	"createdAt": "2026-05-28T10:00:00.000Z",
	"updatedAt": "2026-05-28T10:00:00.000Z"
}
```

### 9.2 Card

```json
{
	"id": "6651f8a6f0f8b7c1c3a80077",
	"seedId": "item_00004",
	"deckId": "6651f7d1f0f8b7c1c3a80001",
	"front": "être",
	"back": "je: sois | tu: sois | il/elle/on: soit | nous: soyons | vous: soyez | ils/elles: soient",
	"examples": "Utilisé pour exprimer une nécessité...",
	"section": "root",
	"sourceName": "conjugaison.md",
	"sourceLine": 6,
	"type": "table_row",
	"createdAt": "2026-05-28T10:00:00.000Z",
	"updatedAt": "2026-05-28T10:00:00.000Z",
	"deletedAt": null
}
```

### 9.3 Review Progress

There must be one progress record per card.

```json
{
	"id": "6651f9cef0f8b7c1c3a80111",
	"cardId": "6651f8a6f0f8b7c1c3a80077",
	"ease": 2.5,
	"intervalDays": 4,
	"reps": 2,
	"lapses": 0,
	"dueAt": "2026-05-31T10:00:00.000Z",
	"lastGrade": "good",
	"lastReviewedAt": "2026-05-28T10:00:00.000Z",
	"createdAt": "2026-05-28T10:00:00.000Z",
	"updatedAt": "2026-05-28T10:00:00.000Z"
}
```

### 9.4 Review Event

Each review action must be recorded as an immutable event.

```json
{
	"id": "6651fa60f0f8b7c1c3a801ab",
	"cardId": "6651f8a6f0f8b7c1c3a80077",
	"grade": "good",
	"reviewedAt": "2026-05-28T10:00:00.000Z",
	"day": "2026-05-28",
	"intervalBefore": 2,
	"intervalAfter": 4,
	"easeBefore": 2.5,
	"easeAfter": 2.5
}
```

### 9.5 App Settings

App settings are persisted server-side.

```json
{
	"id": "6651faa8f0f8b7c1c3a80200",
	"practiceDeckIds": ["6651f7d1f0f8b7c1c3a80001"],
	"dailyNewLimit": 20,
	"dailyReviewLimit": 200,
	"createdAt": "2026-05-28T10:00:00.000Z",
	"updatedAt": "2026-05-28T10:00:00.000Z"
}
```

## 10. MongoDB Collections

Use separate collections for clarity and maintainability.

- `decks`
- `cards`
- `review_progress`
- `review_events`
- `app_settings`

Optional collection:

- `imports` for seed/import bookkeeping

## 11. MongoDB Index Requirements

These indexes are required.

### 11.1 `decks`

- unique index on `slug`
- index on `archived`

### 11.2 `cards`

- index on `deckId`
- unique sparse index on `seedId` for seeded cards
- text index or searchable fields on `front`, `back`, `examples`
- index on `deletedAt`

### 11.3 `review_progress`

- unique index on `cardId`
- index on `dueAt`

### 11.4 `review_events`

- index on `cardId`
- index on `reviewedAt`
- index on `day`

## 12. Seed Import Rules

The seed import process must normalize source data deterministically.

### 12.1 Text cleanup

- trim whitespace
- collapse repeated spaces
- remove surrounding quotes when safe
- remove simple markdown emphasis markers like `**bold**` and `__bold__`
- strip leading bullet markers

### 12.2 Deck normalization

- lowercase
- remove `.md` suffix
- replace non-alphanumeric runs with `_`
- trim leading and trailing `_`
- fallback to `custom` if empty

### 12.3 Card extraction behavior

The importer must support:

1. explicit card objects from `french_spaced_repetition_clean_stable.json`
2. prompt/answer pairs
3. bilingual lines in `front - back` form
4. examples embedded in answer text
5. table rows representing structured conjugation data

### 12.4 Special deck rule

If the resolved source deck is `lexpressions` and the front side is a single word, assign the card to `mots` instead.

### 12.5 Idempotency requirement

Seed import must be safe to run multiple times.

Behavior:

- seeded cards are matched by `seedId`
- new seed cards are inserted
- existing seeded cards are updated when source-derived fields changed
- user-created cards without `seedId` are never overwritten by seed import

## 13. SRS Scheduling Rules

The scheduling algorithm must be deterministic and server-owned.

### 13.1 Grades

Supported grades:

- `again`
- `hard`
- `good`
- `easy`

### 13.2 Initial defaults

If a card has no progress yet:

- `ease = 2.5`
- `intervalDays = 0`
- `reps = 0`
- `lapses = 0`

### 13.3 State transitions

For review at timestamp `now`:

- `again`
	- `ease = max(1.3, ease - 0.2)`
	- `intervalDays = 1`
	- `lapses += 1`

- `hard`
	- `ease = max(1.3, ease - 0.15)`
	- `intervalDays = 1` if `reps === 0`, otherwise `max(1, round(intervalDays * 1.2))`

- `good`
	- `intervalDays = 2` if `reps === 0`, otherwise `max(1, round(intervalDays * ease))`

- `easy`
	- `ease = ease + 0.05`
	- `intervalDays = 4` if `reps === 0`, otherwise `max(2, round(intervalDays * (ease + 0.25)))`

After grading:

- `reps += 1`
- `dueAt = now + intervalDays * 24 hours`
- set `lastGrade`
- set `lastReviewedAt`

### 13.4 Due rule

A card is due if:

- it has no progress document, or
- its `dueAt` is less than or equal to current time

### 13.5 Mastered rule

A card is mastered when:

- `reps >= 3`
- `intervalDays >= 21`

## 14. REST API Principles

The Express server must follow these REST rules.

### 14.1 URL design

- collection resources use plural nouns
- item resources are nested by id
- query parameters are used for filtering, paging, sorting, and projection
- URLs represent resources, not actions

Correct examples:

- `GET /api/decks`
- `POST /api/cards`
- `PATCH /api/cards/:cardId`
- `GET /api/review-queue?deckId=...`

Avoid RPC-style routes such as:

- `/api/getDueCards`
- `/api/createDeckNow`
- `/api/runReview`

### 14.2 HTTP verbs

- `GET` read resources
- `POST` create resources or append to event streams
- `PATCH` partially update resources
- `PUT` replace a full resource only if needed
- `DELETE` remove or soft-delete resources

### 14.3 Status codes

- `200 OK` successful read or update
- `201 Created` successful create
- `204 No Content` successful delete with no body
- `400 Bad Request` malformed input
- `404 Not Found` missing resource
- `409 Conflict` duplicate or state conflict
- `422 Unprocessable Entity` semantic validation failure
- `500 Internal Server Error` unexpected server fault

### 14.4 Response envelope

Use plain JSON resource documents or lists. Avoid wrapping everything in `{ success: true }` unless there is a concrete reason.

Accepted patterns:

- single resource object for item reads
- array or paginated object for collections
- structured error body for failures

### 14.5 Error body contract

Errors must be JSON with this minimum shape:

```json
{
	"error": {
		"code": "VALIDATION_ERROR",
		"message": "deckId is required"
	}
}
```

## 15. Required REST Resources

All API routes must live under `/api`.

### 15.1 Health

- `GET /api/health`

Response:

```json
{
	"ok": true,
	"service": "french-srs-api"
}
```

### 15.2 Decks

- `GET /api/decks`
- `POST /api/decks`
- `GET /api/decks/:deckId`
- `PATCH /api/decks/:deckId`
- `DELETE /api/decks/:deckId`

#### `GET /api/decks`

Query params:

- `includeStats=true|false`
- `archived=true|false`

If `includeStats=true`, each deck item must include:

- `total`
- `due`
- `newCards`
- `mastered`

#### `POST /api/decks`

Request body:

```json
{
	"name": "travel_phrases",
	"description": "My travel deck"
}
```

Rules:

- `name` required
- `slug` derived server-side
- duplicate slugs rejected with `409`

#### `PATCH /api/decks/:deckId`

Allowed fields:

- `name`
- `description`
- `archived`

When `name` changes:

- recompute `slug`
- reject if new slug conflicts with another deck

#### `DELETE /api/decks/:deckId`

Recommended behavior:

- soft-delete or archive empty decks
- reject deletion of non-empty decks unless `force=true` is explicitly supported

### 15.3 Cards

- `GET /api/cards`
- `POST /api/cards`
- `GET /api/cards/:cardId`
- `PATCH /api/cards/:cardId`
- `DELETE /api/cards/:cardId`

#### `GET /api/cards`

Query params:

- `deckId`
- `q` for search text
- `dueOnly=true|false`
- `limit`
- `offset`
- `sort=createdAt|updatedAt|front|dueAt`
- `order=asc|desc`

If `dueOnly=true`, the server must join with progress and return only due cards.

#### `POST /api/cards`

Request body:

```json
{
	"deckId": "6651f7d1f0f8b7c1c3a80001",
	"front": "prendre rendez-vous",
	"back": "to make an appointment",
	"examples": "Je dois prendre rendez-vous chez le dentiste."
}
```

Rules:

- `deckId`, `front`, and `back` required
- trim and normalize text
- respond `201 Created`

#### `PATCH /api/cards/:cardId`

Allowed fields:

- `deckId`
- `front`
- `back`
- `examples`

#### `DELETE /api/cards/:cardId`

Recommended behavior:

- soft-delete via `deletedAt`
- also remove or ignore associated progress when computing queue

### 15.4 Review Queue

- `GET /api/review-queue`

Query params:

- `deckId` repeatable
- `limit`

Response must include:

- ordered due cards
- due count by deck
- overall due count

Example response:

```json
{
	"totalDue": 42,
	"byDeck": [
		{ "deckId": "6651f7d1f0f8b7c1c3a80001", "deckName": "conjugaison", "count": 10 }
	],
	"items": []
}
```

### 15.5 Reviews

- `POST /api/reviews`

This is the one place where `POST` is appropriate because a review is an event creation operation.

Request body:

```json
{
	"cardId": "6651f8a6f0f8b7c1c3a80077",
	"grade": "good"
}
```

Behavior:

- load current progress for card
- compute next progress using scheduling rules
- upsert progress document
- create review event
- return updated progress and next queue summary

Response example:

```json
{
	"cardId": "6651f8a6f0f8b7c1c3a80077",
	"progress": {
		"ease": 2.5,
		"intervalDays": 4,
		"reps": 2,
		"lapses": 0,
		"dueAt": "2026-05-31T10:00:00.000Z",
		"lastGrade": "good",
		"lastReviewedAt": "2026-05-28T10:00:00.000Z"
	}
}
```

### 15.6 Stats

- `GET /api/stats/overview`

Response must include:

- total cards
- due now
- reviewed today
- total reviews
- retention rate
- current streak
- mastered cards

### 15.7 Settings

- `GET /api/settings`
- `PATCH /api/settings`

Supported fields:

- `practiceDeckIds`
- `dailyNewLimit`
- `dailyReviewLimit`

### 15.8 Backups and Export

- `GET /api/export`
- `POST /api/import`

#### `GET /api/export`

Return a JSON snapshot containing:

- decks
- cards
- review progress
- review events or truncated review log
- settings
- export metadata

#### `POST /api/import`

Accept a previously exported snapshot.

Rules:

- validate snapshot version
- reject malformed imports with `422`
- support replace-all import in v1

### 15.9 Seed Import Endpoint

Provide one of these approaches:

1. internal bootstrapping script only, preferred for production seeding
2. restricted API route such as `POST /api/admin/seed` for development only

If an API route is used, it must not be publicly exposed in production without protection.

## 16. Frontend Route Requirements

The SPA must provide these routes.

### `/`

Dashboard with:

- due now
- total cards
- streak
- reviewed today
- top decks
- CTA to study and review queue

### `/study`

Study screen with:

- current due card
- reveal answer interaction
- grading buttons
- front/back flip mode
- deck filter chips or selector
- inline edit for current card

The current card must be the first item in the queue returned by the backend.

### `/decks`

Deck management screen with:

- deck table and stats
- rename deck
- create deck
- select deck to inspect cards
- edit and delete cards within selected deck

### `/add-card`

Card creation form with:

- front
- back
- examples
- deck select
- optional create-new-deck path

### `/review-queue`

Queue inspection screen with:

- due now count
- due counts by deck
- current active practice filters

### `/stats`

Statistics screen with:

- retention
- reviewed today
- total reviews
- mastered cards
- due versus scheduled summary

### `/settings`

Settings and recovery screen with:

- practice deck selection
- daily limits
- export data
- import snapshot
- reset progress option if implemented

### `*`

Not found route.

## 17. Frontend State Ownership

The frontend should keep business state thin and API-backed.

Recommended contexts or hooks:

- `ApiClient` module for HTTP requests
- `StudyContext` or equivalent for current queue interaction
- optional `SettingsContext` for cached settings state

The frontend must not re-implement authoritative scheduling logic independently of the server.

Allowed frontend state:

- current form inputs
- reveal/hide flags
- selected filters before save
- optimistic UI for edits if rolled back on failure

## 18. Server Layering

Recommended backend structure:

```text
server/
	src/
		app.js
		server.js
		config/
		models/
		repositories/
		services/
		routes/
		controllers/
		middleware/
		utils/
		seed/
```

Responsibilities:

- routes: URL mapping
- controllers: HTTP request/response handling
- services: business logic
- repositories/models: persistence access
- middleware: error handling, validation, request logging

## 19. API Validation Rules

### 19.1 Deck validation

- `name` required
- trimmed length between 1 and 80
- slug generated server-side

### 19.2 Card validation

- `front` required
- `back` required
- `deckId` required
- max lengths should be reasonable and enforced

### 19.3 Review validation

- `cardId` required
- `grade` must be one of `again`, `hard`, `good`, `easy`

### 19.4 Import validation

- snapshot version required
- arrays and objects must have expected shapes
- reject malformed records instead of partially corrupting persistence

## 20. Derived Statistics Requirements

### 20.1 Retention rate

Retention rate = percentage of review events whose grade is not `again`.

### 20.2 Reviewed today

Reviewed today = count of review events whose `day` equals today.

### 20.3 Streak

Streak = number of consecutive days ending today for which at least one review event exists.

### 20.4 Deck stats

For each deck compute:

- `total`
- `due`
- `newCards`
- `mastered`

## 21. Backup and Recovery Requirements

### 21.1 Export

The user must be able to export a full JSON snapshot from the server.

### 21.2 Import

The user must be able to import a valid snapshot into the server.

### 21.2.1 State Migration Workflow (Local to Deployed)

Use these commands to move current local app state into a deployed environment.

Export local state snapshot:

```bash
npm run state:export
```

This writes a timestamped file in `backups/`.

Restore mode (replace target server state):

```bash
API_BASE=https://your-domain.com/api npm run state:import -- backups/app-state-YYYYMMDD-HHMMSS.json
```

Merge mode (upsert snapshot records into existing target state):

```bash
API_BASE=https://your-domain.com/api npm run state:import:merge -- backups/app-state-YYYYMMDD-HHMMSS.json
```

Import mode details:

- `restore` clears target decks/cards/progress/events/settings before import
- `merge` upserts snapshot documents by `_id` without clearing existing data first

### 21.3 Reset options

Optional but recommended:

- reset only review progress while keeping cards
- clear all user-created cards

### 21.4 Failure behavior

- malformed import must not partially corrupt existing data
- failed API writes must return clear JSON errors
- deleted cards must not continue appearing in queue results

## 22. Deployment Specification

### 22.1 Modes

Two acceptable deployment modes:

1. Express serves both API and built frontend
2. Caddy serves the frontend and reverse proxies `/api/*` to Express

Either is acceptable, but the API base path must remain `/api`.

### 22.2 Required environment variables

- `PORT`
- `MONGODB_URI`
- `NODE_ENV`
- `CLIENT_ORIGIN` if CORS is needed in split-origin development
- For the `mulituser` branch only: `AUTH_ENABLED`, `AUTH_USERNAME`, `AUTH_PASSWORD`, `JWT_SECRET`, `AUTH_ALLOW_REGISTRATION`

### 22.2.1 Branch Overview

The deployment process is the same for both branches, but the runtime expectations differ:

- `main`: single-user style deployment with local-state behavior.
- `mulituser`: authenticated deployment with login/register, owned decks, public decks, and per-user settings.

Use the branch-specific commands below so you deploy the correct code and configure the correct environment variables.

### 22.2.2 Deployment Flow For `main`

Use this branch when you want the simpler deployment path without multi-user login.

```bash
# Go to the repository root on your local machine.
cd /path/to/french

# Make sure your working tree is on the main branch.
git checkout main

# Pull the latest version of main before building.
git pull origin main

# Install dependencies if package.json or package-lock.json changed.
npm install

# Build the frontend bundle that will be served in production.
npm run build

# Deploy the frontend and API server to the droplet.
# Replace user@your-droplet-ip with your actual SSH target.
./deploy.sh user@your-droplet-ip

# Confirm the production API is responding.
curl https://your-domain.com/api/health
```

If you want to deploy the files manually instead of using the helper script:

```bash
# Build the frontend locally.
npm run build

# Sync the generated static site to the droplet.
rsync -az --delete dist/ user@your-droplet-ip:/var/www/french/dist/

# Sync the server source to the droplet.
rsync -az server/ user@your-droplet-ip:/var/www/french/server/

# Restart the API service using PM2.
ssh user@your-droplet-ip "cd /var/www/french && pm2 restart french-auth 2>/dev/null || pm2 start server/index.mjs --name french-auth"

# Reload Caddy so it serves the newest dist/ output.
ssh user@your-droplet-ip "sudo systemctl reload caddy"
```

### 22.2.3 Deployment Flow For `mulituser`

Use this branch when you want login/register, owned decks, public decks, and per-user settings.

```bash
# Switch to the multi-user branch locally.
git checkout mulituser

# Pull the latest multi-user changes.
git pull origin mulituser

# Install dependencies, including the JWT auth package.
npm install

# Build the frontend for production.
npm run build

# Verify the production env file contains the auth settings.
cat server/.env

# Expected values on the server:
# AUTH_ENABLED=true
# AUTH_USERNAME=admin
# AUTH_PASSWORD=your-admin-password
# JWT_SECRET=your-long-random-secret
# AUTH_ALLOW_REGISTRATION=true

# Deploy the app to the droplet.
./deploy.sh user@your-droplet-ip

# Check the health endpoint.
curl https://your-domain.com/api/health

# Check auth status so you know login/register is enabled.
curl https://your-domain.com/api/auth/status
```

If this is the first time you deploy the `mulituser` branch, create or update the server-side environment file before starting the API:

```bash
# Log into the droplet.
ssh user@your-droplet-ip

# Edit the server environment file.
cd /var/www/french/server
nano .env

# Ensure these values exist in the file:
# AUTH_ENABLED=true
# AUTH_USERNAME=admin
# AUTH_PASSWORD=your-admin-password
# JWT_SECRET=your-long-random-secret
# AUTH_ALLOW_REGISTRATION=true

# Restart the API so it picks up the environment changes.
cd /var/www/french
pm2 restart french-auth || pm2 start server/index.mjs --name french-auth
```

### 22.2.4 Production Verification Checklist

Run these checks before you consider either deployment complete:

```bash
# Validate the frontend build.
npm run build

# Validate the backend test suite.
npm run test:server

# Confirm the deployed API is healthy.
curl https://your-domain.com/api/health

# Confirm auth is enabled on the multi-user branch.
curl https://your-domain.com/api/auth/status
```

### 22.2.5 Local vs Remote Mongo Quickstart

For local development with Docker Mongo:

1. Copy [server/.env.example](server/.env.example) to `server/.env`.
2. Keep `MONGODB_URI=mongodb://127.0.0.1:27017/french_srs`.
3. Start Mongo locally:

```bash
npm run mongo:local:start
```

For remote MongoDB (for example Atlas):

1. Copy [server/.env.example](server/.env.example) to `server/.env`.
2. Replace `MONGODB_URI` with your remote URI:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-host>/<db-name>?retryWrites=true&w=majority
```

3. URL-encode special characters in passwords.
4. Keep `CLIENT_ORIGIN` set to your frontend origin.

Optional:

- `SEED_ON_START=true|false`

### 22.3 Health

`GET /api/health` must work in production.

### 22.4 Production expectations

- startup fails fast on missing `MONGODB_URI`
- MongoDB connection errors are logged clearly
- API returns JSON error responses consistently

## 23. Development Workflow Requirements

The implementing agent should produce npm scripts close to:

- `npm run dev` for frontend dev server
- `npm run build` for frontend build
- `npm run server:dev` for Express dev server
- `npm run server:start` for production server start
- `npm run seed` for importing seed data

If using a combined development workflow, also provide:

- `npm run dev:full`

## 24. Acceptance Criteria

The project is complete only when all of the following are true.

### 24.1 Backend

- Express server starts successfully with a valid MongoDB connection
- `/api/health` returns `200`
- all required REST resources exist
- API returns correct status codes and JSON errors

### 24.2 Persistence

- seeded cards can be imported into MongoDB
- user-created decks and cards persist across restarts
- review progress persists across restarts
- stats are derived from stored data, not mock values

### 24.3 Study behavior

- due queue is computed from persisted progress
- grading a card updates progress according to the spec
- edited cards are immediately reflected in future study sessions

### 24.4 Frontend

- all required routes render and interact with the API
- study flow works end-to-end against the server
- deck and card CRUD work end-to-end against the server
- export and import work from the settings UI

### 24.5 REST compliance

- resources use noun-based URLs
- collection reads use `GET`
- creation uses `POST`
- partial updates use `PATCH`
- deletions use `DELETE`
- filtering uses query parameters rather than custom action endpoints

## 25. Phased Build Plan

Implement in this order.

### Phase 1: Server foundation

- create Express app
- connect MongoDB
- implement models and validation
- implement health route

### Phase 2: Core resources

- decks resource
- cards resource
- review progress persistence
- seed import script

### Phase 3: Study engine

- review queue endpoint
- review grading endpoint
- stats aggregation endpoint

### Phase 4: Frontend integration

- replace local-only state with API-backed state
- build dashboard, study, decks, add card, queue, stats, settings routes

### Phase 5: Recovery and polish

- export/import
- validation hardening
- deployment docs
- operational health checks

## 26. Concrete Implementation Checklist

Another agent should execute the build in this order and mark each item complete only when it is working end-to-end.

### 26.1 Backend foundation

- create `server/src/app.js`
- create `server/src/server.js`
- add environment loader and Mongo connection bootstrap
- add centralized JSON error handling
- add `GET /api/health`
- fail fast when `MONGODB_URI` is missing

### 26.2 Persistence layer

- define Mongoose models for decks, cards, review progress, review events, and app settings
- add required indexes from this spec
- ensure deck slug uniqueness
- ensure one progress document per card
- support soft-deletion for cards

### 26.3 Seed import

- add a seed import script under `server/src/seed/`
- read `french_spaced_repetition_clean_stable.json`
- upsert seeded decks
- upsert seeded cards by `seedId`
- preserve user-created cards without `seedId`

### 26.4 Deck API

- implement `GET /api/decks`
- implement `POST /api/decks`
- implement `GET /api/decks/:deckId`
- implement `PATCH /api/decks/:deckId`
- implement `DELETE /api/decks/:deckId`
- support `includeStats=true`

### 26.5 Card API

- implement `GET /api/cards`
- implement `POST /api/cards`
- implement `GET /api/cards/:cardId`
- implement `PATCH /api/cards/:cardId`
- implement `DELETE /api/cards/:cardId`
- support query filters for deck, search, due-only, paging, and sorting

### 26.6 Study API

- implement `GET /api/review-queue`
- implement `POST /api/reviews`
- persist updated progress after each grade
- persist immutable review event after each grade
- return updated queue-safe response bodies

### 26.7 Stats and settings API

- implement `GET /api/stats/overview`
- implement `GET /api/settings`
- implement `PATCH /api/settings`
- derive retention, streak, due, and mastered values from persisted data

### 26.8 Backup and restore API

- implement `GET /api/export`
- implement `POST /api/import`
- validate snapshot version and shape
- ensure failed import does not corrupt existing data

### 26.9 Frontend integration

- add API client module
- replace local-only persistence with API-backed state
- wire dashboard to `/api/stats/overview` and `/api/decks?includeStats=true`
- wire study route to `/api/review-queue` and `/api/reviews`
- wire decks and add-card routes to deck/card resources
- wire settings route to export/import/settings endpoints

### 26.10 Validation

- run frontend build successfully
- run backend in development successfully
- verify `/api/health`
- verify seed import creates decks and cards in MongoDB
- verify grading a card changes due scheduling
- verify CRUD flows persist across server restarts

## 27. Definition of Done

The system is done when a new developer can:

1. install dependencies
2. start MongoDB
3. run the Express API
4. seed the dataset
5. run the React frontend
6. study cards through the UI
7. create and edit decks and cards
8. review cards and see persisted progress
9. export and import data
10. inspect a clean REST API under `/api`
