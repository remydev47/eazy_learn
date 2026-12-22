# Git hooks — secret scanning

These hooks stop passwords, API keys, tokens and other secrets from being committed
or pushed.

| Hook | When | What it scans |
|---|---|---|
| `pre-commit` | `git commit` | the staged changes |
| `pre-push` | `git push` | every commit being pushed (catches `--no-verify` commits) |

Both run [`scripts/secret-scan.sh`](../scripts/secret-scan.sh), which needs only git and
bash (Git Bash on Windows is fine).

## Turn them on

They switch on automatically the first time you run `npm install` in `frontend/`
(its `prepare` script). To enable them by hand, run once per clone:

```bash
git config core.hooksPath .githooks
```

## What gets blocked

- **Files**: `.env` / `.env.*` (except `*.example`), `*.pem`, `*.key`, `*.p12`, SSH
  private keys, Moodle's `.token`, `.claude/settings.local.json`, `credentials.json`,
  `.netrc` / `.pgpass`, and database or Moodle backups (`backup-*.sql`, `*.dump`,
  `moodledata-*.tgz`).
- **Private notes**: `OWNER_ACTIONS.md`, the owner's local to-do list, in any letter
  case. It is also gitignored; the scanner catches it if someone forces it in with
  `git add -f`. To fix, run `git rm --cached OWNER_ACTIONS.md` (the file stays on disk).
- **Content**: private keys; Paystack/Stripe secret keys; AWS, GitHub, Google, Slack,
  npm, Sentry and AI-provider keys; JWTs; Moodle web-service tokens; passwords in URLs; and
  `PASSWORD` / `SECRET` / `TOKEN` / `API_KEY` values written into code or env files.
  Obvious placeholders (`<your-key>`, `${VAR}`, `process.env.X`, `change_me`) pass.

## When it blocks you

1. Move the value out of the code: `frontend/.env.local` locally, Vercel environment
   variables or the server's `.env` in production.
2. If it was ever committed or pushed before, **rotate it**. Removing it from git
   doesn't un-leak it. For the Moodle token use `infra/moodle/rotate-token.sh`.
3. False positive? Add `secret-scan:allow` in a comment on that line, or add a path
   regex to `.secretscanignore` at the repo root.

Audit the whole repo at any time with `bash scripts/secret-scan.sh --all`, and run the
scanner's self-test with `bash scripts/secret-scan.test.sh`.

Hooks run on your machine and can be skipped with `--no-verify`. For a check nobody can
skip, also turn on GitHub secret scanning with push protection for the repository.
