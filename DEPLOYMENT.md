# KodeClass LMS — Production Deployment Runbook

> **Architecture:** Next.js frontend on **Vercel** (Pro: the free Hobby plan is for non-commercial use only) + Moodle backend on a **Docker VPS** (~$5–12/mo). The two talk over HTTPS via Moodle's web-service API.
>
> Total fixed cost: **~$26–33/month** (Vercel Pro $20 + VPS) + domain (~$1/mo amortized).

This runbook is copy-and-run. All the config files it references already live in
[`infra/moodle/`](infra/moodle/).

---

## Prerequisites (you provide these)

| What | Where to get it | Needed for |
|---|---|---|
| A VPS (Ubuntu 24.04 LTS) | Contabo VPS S (~$5), DigitalOcean ($6–12), Hetzner CX22 (~€4), or AWS Lightsail | Moodle backend |
| A domain | Truehost / Safaricom (`.co.ke`), or any registrar | Both |
| A Vercel account | <https://vercel.com>, **Pro** plan for a commercial site | Frontend |
| A Paystack account | <https://paystack.com>: test keys at once, live keys after business verification | Payments |
| A Gmail / Google Workspace account with an app password | Google Account → Security → 2-Step Verification → App passwords | Signup, reset and contact emails |
| GitHub repo access | Already done — `remydev47/eazy_learn` | Frontend |

Pick **one** subdomain scheme up front, e.g.:
- `kodeclass.com` and `www.kodeclass.com` → **Vercel** (frontend)
- `lms.kodeclass.com` → **VPS** (Moodle)

---

## Part 1 — Moodle backend on the VPS

### 1.1 Create + harden the server
```bash
# On the VPS as root (after first SSH login)
apt update && apt upgrade -y
# Create a non-root sudo user (optional but recommended)
adduser deploy && usermod -aG sudo deploy
# Firewall: allow SSH + web only
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

### 1.2 Install Docker
```bash
curl -fsSL https://get.docker.com | sh
usermod -aG docker $USER   # then log out and back in so the group applies
docker compose version     # confirm Compose v2 is present
```

### 1.3 Copy the infra files to the server
```bash
# From your LAPTOP, in the repo root:
scp -r infra/moodle <user>@<server-ip>:/opt/moodle
```

### 1.4 Set production secrets
```bash
# On the SERVER:
cd /opt/moodle
cp .env.prod.example .env
nano .env        # replace every <...> with a real value
```
Generate strong values with `openssl rand -base64 24`. Set `MOODLE_HOST=lms.kodeclass.com`.

### 1.5 Point DNS at the server
At your registrar, add an **A record**:
```
lms.kodeclass.com   →   <server-ip>
```
Wait for it to resolve (`dig +short lms.kodeclass.com` should return the IP) **before** the next step — Caddy needs it to issue the TLS cert.

### 1.6 Bring up the stack
```bash
cd /opt/moodle
docker compose -f docker-compose.prod.yml up -d
```
First boot takes **3–4 minutes** (Moodle installs + migrates). Watch:
```bash
docker compose -f docker-compose.prod.yml logs -f moodle
```
Caddy fetches a Let's Encrypt cert automatically once DNS resolves and 80/443 are open.

### 1.7 Enable web services + generate the production token
```bash
cd /opt/moodle
./setup-webservices.sh
```
Copy the token it prints — that's your **production `MOODLE_TOKEN`** for Vercel.
(It's also saved to `/opt/moodle/.token`.)

### 1.8 Verify the backend
```bash
curl -s "https://lms.kodeclass.com/webservice/rest/server.php?wstoken=<TOKEN>&wsfunction=core_webservice_get_site_info&moodlewsrestformat=json"
```
You should get JSON with your `sitename` and `"functions"` listing the Dashboard API calls. Also open
`https://lms.kodeclass.com/login/` in a browser — valid padlock, Moodle login page.

---

## Part 2 — Frontend on Vercel

### 2.1 Import the repo
1. <https://vercel.com> → **Add New… → Project** → import `remydev47/eazy_learn`.
2. **Root Directory:** set to `frontend` (the Next.js app is not at repo root).
3. Framework preset: **Next.js** (auto-detected). Leave build/output defaults.

### 2.2 Set environment variables
In the Vercel project → **Settings → Environment Variables**, add (Production scope):

| Key | Value |
|---|---|
| `MOODLE_URL` | `https://lms.kodeclass.com` |
| `NEXT_PUBLIC_MOODLE_URL` | `https://lms.kodeclass.com` |
| `MOODLE_TOKEN` | *(production token from step 1.7)* |
| `MOODLE_AUTH_SERVICE` | `moodle_mobile_app` |
| `AUTH_SECRET` | *(generate fresh: `openssl rand -base64 32`)* |
| `AUTH_URL` | `https://kodeclass.com` |
| `AUTH_TRUST_HOST` | `true` |
| `PAYSTACK_SECRET_KEY` | *(Paystack dashboard → Settings → API keys)* |
| `GMAIL_USER` / `GMAIL_APP_PASSWORD` | *(the account that sends verification, reset and contact emails)* |
| `CONTACT_EMAIL` | *(inbox that receives contact-form messages)* |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | *(recommended: Cloudflare → Turnstile → add a widget for your domain. Turns on the CAPTCHA on signup, forgot-password and contact. Off unless both are set. The site key is built into the page, so **redeploy** after changing it)* |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | *(recommended — makes the login/signup/reset/contact rate limits shared across all server instances, and stops two instances from both emailing a payment receipt; without them each instance counts separately)* |
| `NEXT_PUBLIC_SENTRY_DSN` | *(recommended: Sentry → create a Next.js project → Project settings → Client Keys (DSN). Turns on error monitoring; off while empty. Read at build time, so **redeploy** after setting or changing it. Not a secret)* |
| `SENTRY_AUTH_TOKEN` / `SENTRY_ORG` / `SENTRY_PROJECT` | *(recommended with the DSN: Sentry → Settings → Organization Tokens, plus the org and project slugs. Used only during the build, to upload source maps so stack traces show the real code; they're deleted from the deploy afterwards. The token is secret)* |

> Every variable, with comments, is in [`frontend/.env.example`](frontend/.env.example). Keep this table and that file in sync.

> `AUTH_URL` is also used to build the links in verification and password-reset
> emails and the Paystack callback, so it must be the real public site URL.
> Search engines get it too: canonical links, share previews, `/sitemap.xml` and
> `/robots.txt` all use its origin (the brand domain from `lib/brand.ts` when it's unset).
> Changing the domain means changing `AUTH_URL` and redeploying.

> **Do NOT reuse the local-dev `AUTH_SECRET` or `MOODLE_TOKEN`.** Generate fresh for production.

### 2.3 Deploy + attach the domain
1. Click **Deploy**. The build is decoupled from Moodle (ISR + graceful fallback), so it succeeds even if Moodle is briefly unreachable.
2. Project → **Settings → Domains** → add `kodeclass.com` and `www.kodeclass.com`.
3. Vercel shows the exact DNS records to add at your registrar (an A record for the apex and/or a CNAME for `www`). Add them. SSL is automatic.

### 2.4 Point Paystack at the site
In the Paystack dashboard → **Settings → API Keys & Webhooks**, set the webhook URL to
`https://kodeclass.com/api/webhooks/paystack`. The webhook is the reliable backstop that enrols a buyer
even if they close the tab before the browser returns to `/payment/callback`. Do this in test mode first,
then again for live mode (each mode has its own keys and webhook URL).

The webhook answers **503** when it couldn't finish an enrolment (Moodle or Paystack unreachable, or a
course that failed to enrol). Paystack then retries for up to 72 hours, and each retry enrols only what is
still missing. A few failed deliveries during a Moodle outage are expected; failures that keep coming
mean Moodle needs attention (see the logs below).

After a successful enrolment the site emails the buyer a receipt from `GMAIL_USER` (replies go to
`CONTACT_EMAIL`). Paystack can also email customers its own receipt: check your Paystack settings, and
turn one of them off if buyers get two.

---

## Part 3 — Post-deploy smoke test

```bash
# Frontend up
curl -s -o /dev/null -w "%{http_code}\n" https://kodeclass.com            # 200
curl -s -o /dev/null -w "%{http_code}\n" https://kodeclass.com/courses    # 200
# Login flow (in a browser): sign in as admin → lands on /dashboard/admin
```
- Catalog shows the live courses.
- Course detail pages show live prices; the Buy / Enrol button opens Paystack checkout (or enrols directly for free courses).
- An enrolled learner can open the course at `/learn/<slug>` and files load.
- Contact form delivers to `CONTACT_EMAIL`; signup sends a verification email.
- A Paystack **test-mode** purchase enrols the buyer (check the course appears on `/dashboard/student`).

---

## Part 4 — Before you call it "launched"

The full list and current state are in [`PROJECT_STATUS.md`](PROJECT_STATUS.md). The deploy-related ones:

- [ ] **Rotate `MOODLE_TOKEN`** after deploying the Phase 0 fixes (`rotate-token.sh`, see Ongoing operations below). The old dev token is in git history.
- [ ] **Vercel Pro**: required for a commercial site.
- [ ] **Upstash Redis** env vars set, so rate limits (and the once-per-payment receipt check) are shared across instances.
- [ ] **Turnstile keys** set (both), then redeploy. Check that the widget appears on `/signup` and that a signup still works.
- [ ] **Sentry** DSN (and the source-map token, org and project) set, then redeploy. Send a test error (see Errors below) and check it arrives with a readable stack trace. Set alert rules.
- [ ] **Paystack live mode**: live secret key in Vercel and the live webhook URL set (step 2.4).
- [ ] **GitHub secret scanning + push protection** on for the repo (see `.githooks/README.md`).
- [ ] **Backups** for the `/opt/moodle` volumes automated and copied off the server (see below).
- [ ] **Search engines**: verify the domain in Google Search Console and Bing Webmaster Tools and submit `https://<domain>/sitemap.xml`. Check that `https://<domain>/robots.txt` shows the production rules: a preview deployment shows `Disallow: /` on purpose.

---

## Ongoing operations

| Task | Command (on the VPS, in `/opt/moodle`) |
|---|---|
| Tail logs | `docker compose -f docker-compose.prod.yml logs -f moodle` |
| Restart Moodle | `docker compose -f docker-compose.prod.yml restart moodle` |
| Update images | `docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d` |
| Re-run WS setup | `./setup-webservices.sh` (idempotent) |
| **Rotate `MOODLE_TOKEN`** | `bash ./rotate-token.sh` → update Vercel + redeploy → `bash ./rotate-token.sh --revoke-old` (see `infra/moodle/README.md`) |
| **Backup DB** | `docker exec ezay-moodle-db pg_dump -U moodle moodle > backup-$(date +%F).sql` |
| **Backup uploads** | `docker run --rm -v moodle_moodle_files:/d -v $PWD:/b alpine tar czf /b/moodledata-$(date +%F).tgz -C /d .` |

Automate the two backups with a daily cron and copy them off-box (e.g. to object storage).

**Failed Paystack webhooks** (Paystack dashboard → Settings → API Keys & Webhooks, or the Vercel function
logs for `/api/webhooks/paystack`): a 503 means enrolment didn't finish and Paystack will retry. If a buyer
reports a missing course, check Moodle is up; the next retry enrols them. Log lines starting
`[webhook] fulfil refused` are permanent refusals (for example an amount below the price) and need a manual
look.

**Errors (Sentry)**, once `NEXT_PUBLIC_SENTRY_DSN` is set:
- **What arrives:** uncaught errors from the browser and the server, and every server `console.error` (the app logs handled failures that way: Moodle unreachable, enrolment or receipt failures, webhook problems). Server warnings and errors also go to Sentry's Logs, and 10% of requests are traced.
- **Triage:** each issue from a log line carries a `scope` tag from its `[scope]` prefix (`webhook`, `payments`, `forgot-password`, `auth`…). Alert on `scope:webhook` and `scope:payments` at least. When the same error repeats back to back (an outage), the SDK sends it once; the repeats are still in the Vercel logs and Sentry's Logs.
- **What's never sent:** request bodies (passwords), cookies, IP addresses, local variables, and only a few request headers. Tokens in URLs (`wstoken=`, `token=`), JWTs, the server's secret values, Paystack secret keys and email addresses are replaced with `[Filtered]` / `[email]` before anything leaves (`lib/monitoring.ts`).
- **Test it:** on the live site, open the browser console and run `setTimeout(() => { throw new Error('Sentry test') })`. It should appear under Issues within a minute.
- **Turn it off:** delete `NEXT_PUBLIC_SENTRY_DSN` and redeploy. With no DSN the SDK isn't in the build at all.

---

## Cost summary

| Item | Monthly |
|---|---|
| VPS (Contabo S / Hetzner CX22 / DigitalOcean) | ~$5–12 |
| Vercel Pro (frontend, 1 seat) | $20 |
| Domain (amortized) | ~$1 |
| Email (Gmail SMTP; Google Workspace if on your own domain) | $0–7 |
| Upstash Redis (free tier covers this traffic) | $0 |
| Sentry (free Developer plan: one user, a monthly event quota; Team plan if more people need access) | $0 |
| Paystack | per-transaction fee only |
| **Total** | **~$26–40** |

Optional later: object storage for recordings (~$5–10), managed Postgres, custom Moodle theme.
