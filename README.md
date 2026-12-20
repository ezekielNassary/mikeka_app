# Mikeka

Free, ad-supported football betting/odds site. No logins.

```
mikeka_app/
├── frontend/   # React + Vite + Tailwind (betting homepage, stats, matches)
├── backend/    # Express (ESM) + MySQL, SportyBet + FotMob services
└── scripts/    # build/deploy helpers
```

## Production (single port)

The backend hosts the built SPA **and** the API on one port (4000).

```
pnpm install:all          # install backend + frontend deps
pnpm build                # build the SPA -> frontend/dist -> backend/public
pnpm start                # serve app + /api on http://localhost:4000
```

- `pnpm build` runs the Vite build and copies `frontend/dist` into `backend/public`.
- `backend/public` and `frontend/dist` are **not tracked in git** — they are
  generated locally (and on the server) by `pnpm build`.
- `backend/src/app.js` serves `backend/public` and falls back to `index.html` for
  non-`/api` routes (SPA routing). Unknown `/api/*` routes still return JSON 404s.

## Deploy

Rebuild, commit, and push to `origin` in one command:

```
pnpm deploy -- "your commit message"
```

### On the server (one pm2 process only)

Only the backend runs under pm2 — it serves both the API and the built
frontend from the same port. Never start the frontend (Vite) in production.

```
pnpm install:all
pnpm build                     # writes frontend/dist -> backend/public
pm2 delete frontend 2>/dev/null || true   # remove any old frontend process
pm2 start ecosystem.config.js  # starts ONLY the backend
pm2 save
```

After each update (`git pull`), run `pnpm build` so `backend/public` matches the
latest frontend, then `pm2 restart mikeka`. Since `backend/public` is untracked,
`git pull` will never overwrite the files on the server.

## Development

Backend (port 4000) — needs MySQL running:

```
cd backend && pnpm install && cp .env.example .env   # set DB creds
pnpm dev
```

Frontend dev server (port 5173, proxies `/api` to 4000):

```
cd frontend && pnpm install && pnpm dev
```

## API

- `GET /api/health` — status
- `GET /api/odds` — all SportyBet prematch odds
- `GET /api/odds/page/:pageNum` — one page of odds (progressive loading)
- `GET /api/odds/event/:eventId` — all ~205 markets (corners, cards, goalscorers…) for one match
- `GET /api/odds/booking/:code` — matches inside a SportyBet booking code
- `GET /api/odds/team-stats?home=&away=` — FotMob last-5 + corners/cards
- `GET /api/odds/match-insight?home=&away=` — form/H2H prediction boost
- `GET /api/stats/leagues` — all FotMob competitions
- `GET /api/stats/league/:id` — standings + fixtures
- `GET /api/stats/team/:id` — team form + fixtures
- `GET /api/stats/team-search?q=` — team search
- `GET /api/stats/matches?date=YYYY-MM-DD` — all matches for a date
- `GET /api/stats/match/:id` — match detail (both teams' form + H2H)

New endpoints go in `backend/src/routes/`, register them in
`backend/src/routes/index.js`.
# mikeka_app
