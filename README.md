# Portfolio V2

- `portfoliov2/`: the website (React Router with server rendering, TypeScript, React Compiler). Goals and style are in its README.
- `backend/`: the API (Express, PostgreSQL). The original plan is in `BACKEND.md`.
- `nginx/`: sends `/api/` to the backend and everything else to the website. One domain, so no CORS. It also limits how fast each visitor can make requests, telling visitors apart by the `CF-Connecting-IP` header. Only the Cloudflare tunnel may reach this port: anyone connecting directly could fake that header.

## Run it

```bash
cp .env.example .env          # set POSTGRES_PASSWORD and SESSION_SECRET
docker compose up -d --build
docker compose exec api node scripts/create-admin.ts
```

The site is on `http://localhost:8080`; point the Cloudflare tunnel there. Sign in at `/admin/login`. Signing in needs https, which the tunnel provides. To sign in over plain `http://localhost:8080`, set `COOKIE_SECURE=false`. Running `create-admin` again replaces the login.

A brand-new database starts with the projects and journals from the old site, kept in `backend/seed/old-site.json`. Set `SEED_CONTENT=false` to start empty.

`docker compose down` keeps your data. Adding `-v` deletes the database and every uploaded picture.

## Work on it

```bash
docker run -d --name portfolio-dev-db -e POSTGRES_PASSWORD=test -p 127.0.0.1:55432:5432 postgres:18-alpine
cd backend && npm ci && SESSION_SECRET=dev DATABASE_URL=postgres://postgres:test@localhost:55432/postgres npm run dev
cd portfoliov2 && npm ci && npm run dev
```

Your bio, skills and contact details are in `portfoliov2/src/lib/profile.ts`.

The shadcn/ui components are in `portfoliov2/src/components/ui/` and are yours to edit. Colors and theme are at the top of `portfoliov2/src/index.css`. Add more with `npx shadcn add <name>`.

## Test it

```bash
cd backend && npm run typecheck && npm test      # needs the database above
cd portfoliov2 && npm run typecheck && npm run lint
./tests/stack.sh && npx playwright test          # throwaway copy of the full site on port 8090
./tests/stack.sh down
```

`backend/test/injection.test.ts` attacks every input with SQL injection and fails if a query is ever built from user input. `backend/test/rules.test.ts` skips the forms and checks that the API enforces the same rules. `portfoliov2/tests/offline.spec.ts` stops the backend and the database to check that the site still loads.

If WebKit is missing system libraries, run it from Playwright's container (match the installed Playwright version) and set `WEBKIT_SERVER=ws://127.0.0.1:3111/`:

```bash
docker run -d --rm --init --network host mcr.microsoft.com/playwright:v1.66.1-noble npx -y playwright@1.66.1 run-server --port 3111 --host 127.0.0.1
```
