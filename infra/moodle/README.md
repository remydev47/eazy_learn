# Moodle Backend — Docker Setup

Runs Moodle (`bitnamilegacy/moodle:latest`, a frozen 5.0 build that no longer gets security patches; the move to Moodle 5.3 LTS is in Phase 1 of [PROJECT_STATUS.md](../../PROJECT_STATUS.md); 5.3 needs PostgreSQL 17 or later, so the database moves too) and PostgreSQL 16 as the headless backend for the Next.js frontend.

| File | Use |
|---|---|
| `docker-compose.yml` + `.env.example` | Local development (Moodle on <http://localhost:8080>) |
| `docker-compose.prod.yml` + `.env.prod.example` + `Caddyfile` | Production: Moodle behind Caddy with automatic Let's Encrypt HTTPS |
| `setup-webservices.sh` | One-shot, idempotent web-service setup; prints the token |
| `rotate-token.sh` | Issue a new token / revoke old ones |
| `create-test-users.sh`, `seed-full-catalog.sh`, `seed-demo-data.sh` | Local test users and demo courses (don't run in production) |
| `lib.sh` | Shared by the scripts above (not run on its own): runs PHP inside the Moodle container; see [Another container or Moodle image](#another-container-or-moodle-image) |

---

## Local development (laptop)

### 1. Start Docker Desktop
The Docker daemon must be running (open the Docker Desktop app on macOS or Windows). On Windows, run the `.sh` scripts from Git Bash or WSL.

### 2. Bring the stack up
```bash
cd infra/moodle
cp .env.example .env    # set the passwords (never commit .env)
docker compose up -d
```

First boot takes **2–4 minutes** while Bitnami installs Moodle, runs migrations, and creates the admin user. Watch progress with:
```bash
docker compose logs -f moodle
```
Wait until you see `** Starting cron **` or similar — that means it's ready.

### 3. Configure web services (one-shot, idempotent)
```bash
./setup-webservices.sh
```
This enables web services, creates the "Dashboard API" external service, attaches all required functions, and generates an API token. The token is printed and saved to `.token` (gitignored).

### 4. Wire the token into the frontend
Copy the values printed by the setup script into `frontend/.env.local`:
```
MOODLE_URL=http://localhost:8080
NEXT_PUBLIC_MOODLE_URL=http://localhost:8080
MOODLE_TOKEN=<the long hex string the script printed>
MOODLE_AUTH_SERVICE=moodle_mobile_app
```

`MOODLE_AUTH_SERVICE` must stay `moodle_mobile_app`: it's the only service ordinary
users may request a token for at login. `dashboard_api` is admin-only, so using it
there would block every student and instructor from signing in.

### 5. Verify
Check the token against Moodle directly (from `infra/moodle/`):
```bash
curl "http://localhost:8080/webservice/rest/server.php?wstoken=$(cat .token)&wsfunction=core_webservice_get_site_info&moodlewsrestformat=json"
```
You should get JSON with `"sitename"`. Optionally add test data:
```bash
./create-test-users.sh     # admin, teacher and student test accounts (see the script header)
./seed-full-catalog.sh     # demo courses in Beginner / Intermediate / Advanced categories
```
Then start the frontend (`cd ../../frontend && npm run dev`)
and open <http://localhost:3000/courses> — the catalog should list the seeded courses.

If you get `invalidtoken` or an `exception`, check `docker compose logs moodle`.

### 6. Log in to the Moodle admin UI
- URL: <http://localhost:8080/login/>
- User: `admin` (or whatever you set in `.env`)
- Password: from `infra/moodle/.env`

---

## Common commands

| Task | Command |
|---|---|
| Stop the stack | `docker compose down` |
| Stop + delete all data | `docker compose down -v` |
| Tail logs | `docker compose logs -f moodle` |
| Restart Moodle only | `docker compose restart moodle` |
| Shell into the container | `docker exec -it ezay-moodle-app bash` |
| Run Moodle CLI | `docker exec -u daemon ezay-moodle-app php /opt/bitnami/moodle/admin/cli/<script>.php` |
| Re-run web service setup | `./setup-webservices.sh` (safe, idempotent) |

### Another container or Moodle image

The scripts reach Moodle through `lib.sh`, which defaults to the Bitnami stack above. To point them elsewhere, for example at a Moodle 5.3 image that keeps its code in another folder, set these when running a script:

| Variable | Default | What it is |
|---|---|---|
| `MOODLE_CONTAINER` | `ezay-moodle-app` | Name of the running Moodle container |
| `MOODLE_ROOT` | `/opt/bitnami/moodle` | Moodle's code folder inside it (the one with `config.php` and `admin/cli/`) |
| `MOODLE_USER` | `daemon` | User that owns those files (`www-data` on the official PHP images) |

```bash
MOODLE_CONTAINER=kc-moodle MOODLE_ROOT=/var/www/moodle MOODLE_USER=www-data ./setup-webservices.sh
```

---

## Production deployment

Follow **[DEPLOYMENT.md](../../DEPLOYMENT.md), Part 1**: the full step-by-step runbook. In short:

1. Copy this directory to the server (`/opt/moodle`), then `cp .env.prod.example .env` and fill in every `<...>` with strong values.
2. Point an A record for `MOODLE_HOST` (e.g. `lms.kodeclass.com`) at the server and wait until it resolves.
3. `docker compose -f docker-compose.prod.yml up -d`. Caddy gets the certificate automatically once DNS resolves and ports 80/443 are open.
4. `./setup-webservices.sh`, then put the printed token in Vercel as `MOODLE_TOKEN`.

Caddy must send the *internal* host upstream (`header_up Host {upstream_hostport}` in `Caddyfile`). Otherwise Moodle in reverse-proxy mode fails with `reverseproxyabused`.

---

## What the setup script does

`setup-webservices.sh` does the Moodle admin-UI setup automatically (the function list is also in [client-requirements.md §2](../../client-requirements.md)):

1. Enables web services (`enablewebservices=1`)
2. Enables the REST protocol (`webserviceprotocols=rest`)
3. Creates an external service named "Dashboard API" with shortname `dashboard_api`
4. Attaches the 17 functions `frontend/lib/moodle/client.ts` calls
5. Turns on `extendedusernamechars` (signup uses the email address as the username)
6. Creates the hidden custom profile fields the frontend depends on: `emailverified`
   (signup sets it to `0` and login is refused until the emailed link sets it to `1`; users without
   a value can log in) and `pricing_config` (Admin → Pricing is stored here)
7. Generates a permanent token for the admin user against that service
8. Writes the token to `.token` and prints it

It's safe to re-run — existing records are skipped, only missing ones are added.

---

## Rotating the web-service token

Do this if the token may have leaked, and on a regular schedule. It's a two-step
rotation so the site never goes down: the old token keeps working until you revoke it.

```bash
cd infra/moodle               # /opt/moodle on the production server
bash ./rotate-token.sh        # 1. issues a NEW token, prints it, saves it to .token
# 2. put the new token in MOODLE_TOKEN (frontend/.env.local locally, or Vercel in
#    production), restart/redeploy, and confirm the catalog and a login work
bash ./rotate-token.sh --revoke-old   # 3. deletes every other Dashboard API token
```

---

## Troubleshooting

### Moodle calls fail with `invalidtoken`
- Check `MOODLE_TOKEN` in `frontend/.env.local` matches the contents of `infra/moodle/.token`
- Restart the Next.js dev server after changing env vars

### `ok: false` with `accessexception` or `nopermissions`
- The admin user might not have the required capability. Re-run `./setup-webservices.sh`.

### Container won't start, logs show DB connection errors
- Postgres takes a moment to be ready on first boot. `docker compose down && docker compose up -d` and wait.

### "Web service is not available" in Moodle UI
- Run `./setup-webservices.sh` — it sets `enablewebservices=1` which the Bitnami image leaves off by default.

### Want to wipe and start over
```bash
docker compose down -v   # -v deletes volumes (all Moodle data!)
docker compose up -d
./setup-webservices.sh
```
