# French SRS User Manual

This manual is for humans operating the app day-to-day.

For architecture and implementation specs, see [README.md](README.md).

## 1. What This App Is

French SRS is a spaced-repetition study app with:

- React frontend (Vite)
- Express API backend
- MongoDB persistence

You can:

- study cards
- edit/add decks and cards
- export current state
- import state (restore or merge)

## 2. Prerequisites

Install before running:

- Node.js 20+
- npm
- Docker (for local Mongo)

## 3. First-Time Local Setup

From project root:

```bash
npm install
cp server/.env.example server/.env
```

Start local MongoDB:

```bash
npm run mongo:local:start
```

Seed Mongo from repository seed JSON:

```bash
npm run seed
```

Start frontend + backend together:

```bash
npm run dev:full
```

App URLs:

- Frontend: http://localhost:5173
- API health: http://localhost:3001/api/health

## 4. Daily Start/Stop

### Start everything

```bash
npm run mongo:local:start
npm run dev:full
```

### Stop frontend/backend

Press `Ctrl+C` in the terminal running `npm run dev:full`.

### Stop local Mongo container

```bash
docker stop french-srs-mongo
```

Optional cleanup (remove stopped container only):

```bash
docker rm french-srs-mongo
```

Note: Mongo data is stored in Docker volume `french-srs-mongo-data` and persists across restarts.

## 5. Common npm Commands

- Frontend only: `npm run dev`
- Backend only (watch): `npm run server:dev`
- Backend only (prod mode command): `npm run server:start`
- Build frontend: `npm run build`
- Seed database: `npm run seed`
- Backend tests: `npm run test:server`

## 6. Environment Variables

Main server variables live in `server/.env`:

- `PORT` (API port)
- `MONGODB_URI` (database connection)
- `NODE_ENV` (`development` or `production`)
- `CLIENT_ORIGIN` (frontend origin for CORS)

### Remote Mongo example

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-host>/<db-name>?retryWrites=true&w=majority
```

Tip: URL-encode special characters in passwords.

## 7. Export and Import App State

### Export current state

```bash
npm run state:export
```

This creates a snapshot file in `backups/`.

### Import state (restore mode)

Restore replaces target state first.

```bash
npm run state:import -- backups/app-state-YYYYMMDD-HHMMSS.json
```

### Import state (merge mode)

Merge upserts snapshot documents by `_id` and keeps existing records.

```bash
npm run state:import:merge -- backups/app-state-YYYYMMDD-HHMMSS.json
```

### Import/export against deployed API

Set `API_BASE` to your deployed API URL:

```bash
API_BASE=https://your-domain.com/api npm run state:export
API_BASE=https://your-domain.com/api npm run state:import -- backups/app-state-YYYYMMDD-HHMMSS.json
API_BASE=https://your-domain.com/api npm run state:import:merge -- backups/app-state-YYYYMMDD-HHMMSS.json
```

## 8. Deployment Runbook (Basic)

This repo does not currently include a single one-click deploy script. Use this sequence:

1. Build frontend:

```bash
npm run build
```

2. Provision MongoDB (managed remote Mongo or self-hosted Mongo).

3. Configure server environment on deployment host (`server/.env`):

- `MONGODB_URI` for production database
- `NODE_ENV=production`
- `CLIENT_ORIGIN` for your production frontend origin
- `PORT` for API

4. Start API process on server:

```bash
npm run server:start
```

5. Serve `dist/` frontend (for example through Caddy/Nginx) and route `/api/*` to the Express API.

6. Verify health endpoint:

```bash
curl -i https://your-domain.com/api/health
```

7. Optional state migration after deployment:

- Export from local
- Import to deployed API (restore or merge)

## 9. Troubleshooting

### API fails on startup: Missing MONGODB_URI

Set `MONGODB_URI` in `server/.env`.

### Frontend works but API calls fail in local dev

Check backend is running on port 3001 and Vite proxy is active.

### Mongo container already running

This is safe. The start script exits without resetting data.

### Need to start fresh local DB

Warning: destructive.

```bash
docker stop french-srs-mongo || true
docker rm french-srs-mongo || true
docker volume rm french-srs-mongo-data
npm run mongo:local:start
npm run seed
```

## 10. Reference

- Human manual: [README.MANUAL.md](README.MANUAL.md)
- Technical spec: [README.md](README.md)
- Server env template: [server/.env.example](server/.env.example)
