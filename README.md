# Portal

Portal has been migrated from Next.js to a Vite + React + TanStack Router frontend, with an Express + MongoDB API server.

Disclaimer: Portal is developed and maintained by BSO.

This version adds production-focused performance improvements:

- Redis response caching on read-heavy API routes
- Automatic cache invalidation on portal/link mutations
- Compression and optimized static file delivery in production
- Docker multi-stage build and Docker Compose deployment stack
- Google OAuth sign-up/login with secure session cookies

## Stack

- Frontend: Vite, React 19, TanStack Router, Tailwind CSS, shadcn/ui components
- Backend: Express, Mongoose
- Database: MongoDB

## Environment Variables

Copy `.env.example` to `.env` and adjust values as needed:

```bash
NODE_ENV=production
PORT=3000
MONGODB_URI=mongodb://localhost:27017/portal
REDIS_URL=redis://localhost:6379
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:3000/api/auth/google/callback
SESSION_SECRET=change-this-to-a-long-random-secret
BASE_URL=http://localhost:3000
APP_URL=http://localhost:3000
```

### Google OAuth Setup

1. Create OAuth credentials in Google Cloud Console.
2. Add `http://localhost:3000/api/auth/google/callback` to authorized redirect URIs.
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and a strong `SESSION_SECRET` in `.env`.
4. In production, use `https://` URLs for `BASE_URL` and `APP_URL`.

## Scripts

- `pnpm dev`: run Express API server and Vite dev server together
- `pnpm build`: build frontend and server for production
- `pnpm start`: run production server (serves API + built frontend)
- `pnpm preview`: preview production frontend build
- `pnpm server`: run Express API server only

## Development

```bash
pnpm install
pnpm dev
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`

Vite proxies `/api/*` requests to the Express API in development.

## Docker Compose Deployment

Run full production stack (app + MongoDB + Redis):

```bash
docker compose up -d --build
```

Services:

- App: `http://localhost:3000`
- Health: `http://localhost:3000/api/health`
- MongoDB: internal `mongo:27017`
- Redis: internal `redis:6379`

Stop stack:

```bash
docker compose down
```

Stop and remove volumes:

```bash
docker compose down -v
```