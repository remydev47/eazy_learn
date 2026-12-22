# KodeClass frontend

The Next.js 16 app: public site, catalog, checkout, course player and the student, instructor and admin dashboards. All data comes from a headless Moodle backend.

Architecture and conventions: [../CLAUDE.md](../CLAUDE.md). Current status: [../PROJECT_STATUS.md](../PROJECT_STATUS.md). Production deploy: [../DEPLOYMENT.md](../DEPLOYMENT.md).

> This Next.js version has breaking changes compared with older releases. Read the guide in `node_modules/next/dist/docs/` before changing Next code (see [AGENTS.md](AGENTS.md)).

## Prerequisites

- **Node.js 26** (pinned in `.nvmrc` and `package.json` `engines`; Vercel uses the same major), npm 11
- A Moodle backend. For local work, use the Docker stack in [../infra/moodle](../infra/moodle/README.md) (needs Docker).
- Git Bash (Windows) or any POSIX shell, used by the secret-scanning hooks

## Local setup

```bash
# 1. Start Moodle (first boot takes 3–4 minutes)
cd infra/moodle
cp .env.example .env            # set the passwords
docker compose up -d
./setup-webservices.sh          # prints MOODLE_TOKEN
./create-test-users.sh          # optional: admin, teacher, student test users
./seed-full-catalog.sh          # optional: demo courses

# 2. Configure and run the frontend
cd ../../frontend
cp .env.example .env.local      # paste MOODLE_TOKEN; set AUTH_SECRET (openssl rand -base64 32)
npm install                     # also enables the git hooks (core.hooksPath=.githooks)
npm run dev                     # http://localhost:3000
```

Every environment variable is listed with an explanation in [.env.example](.env.example). Payments need a Paystack **test** secret key. Signup, verification and contact emails need a Gmail account with an app password. Error monitoring (Sentry) stays off unless you set `NEXT_PUBLIC_SENTRY_DSN`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Typecheck |
| `npm run secret-scan` | Scan every tracked file for secrets |

CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) runs lint with `--max-warnings=0`, typecheck, build, `npm audit --omit=dev --audit-level=high` and the secret scans on every pull request and push to `main`. Run the same commands locally before pushing.

## Security notes

- `lib/moodle/*` is `server-only`. Never import it into a client component, and never send `MOODLE_TOKEN` to the browser.
- The pre-commit and pre-push hooks block secrets. Don't bypass them; see [../.githooks/README.md](../.githooks/README.md).
