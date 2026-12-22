# KodeClass LMS — Project Status

> **Last updated:** 2026-12-22 (Phase 1 on `feat/phase-1-foundation`: lint clean-up, Node 26 pin, CI, upstream timeouts)
> Update this file with every shipped change. See the documentation rule in [CLAUDE.md](CLAUDE.md).

---

## Summary

A working LMS: a Next.js 16 frontend on Vercel with a headless Moodle backend.
- **Working end to end:** self-signup with email verification, login by role, Paystack checkout (KES) with automatic enrolment, free courses, and an on-site course player.
- **Student dashboard:** runs on live Moodle data.
- **Admin dashboard:** overview, users, courses, revenue and pricing pages run on live data.
- **Instructor dashboard:** only the overview page is live.

**Phase 0** (urgent security fixes) is **complete in code** on branch `fix/phase-0-security` (pushed, not yet merged). **Phase 1** (foundation) is **in progress** on `feat/phase-1-foundation`, which is built on top of it. Everything that needs the owner is collected in [Owner actions](#owner-actions-do-these-together) below.

---

## Owner actions (do these together)

Tasks only the owner can do. They're collected here instead of interrupting the work; do them in one sitting, roughly in this order. Each says what it unblocks. Remove an item once it's done.

| # | Action | Where / how | Unblocks |
|---|---|---|---|
| 1 | **Push** `fix/phase-0-security` and `feat/phase-1-foundation`, open the Phase 0 PR and merge it, then deploy | Tell Claude "push", or `git push`; GitHub → Pull requests | Everything below that touches production |
| 2 | **Rotate the Moodle token** after the Phase 0 deploy | On the VPS: `bash ./rotate-token.sh` → Vercel `MOODLE_TOKEN` → redeploy → `bash ./rotate-token.sh --revoke-old` ([steps](infra/moodle/README.md#rotating-the-web-service-token)) | Closes the leaked dev token (commit `b05d979`) |
| 3 | **GitHub secret scanning + push protection**, and **require CI before merging** | GitHub repo → Settings → Code security → enable both; Settings → Branches → add a rule for `main` → require status checks "Lint, typecheck, build", "Dependency audit", "Secret scan" (they appear after the first CI run) | Server-side backstop for the local hooks; nothing merges red |
| 4 | **Upstash Redis** (free tier) | upstash.com → create a Redis database → copy the REST URL and token → Vercel env `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Rate limits shared across all server instances |
| 5 | **Cloudflare Turnstile** | Cloudflare → Turnstile → Add widget (your domain + `localhost`) → Vercel env `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` → redeploy | Turns the CAPTCHA on |
| 6 | **Vercel Pro** | Vercel → team Settings → Billing | Commercial use is allowed only on Pro |
| 7 | **A Moodle to develop against**: install Docker Desktop on this machine (needs WSL 2), or give access to a staging Moodle | docker.com → Docker Desktop for Windows | Phase 1 items marked *needs Moodle* below |

---

## What's built

### Public site
| Area | State |
|---|---|
| Home, About, Instructors, Resources, Events, Demos, Privacy, Terms, 404 | Static content (instructors, testimonials, events and demos come from `lib/*.ts`) |
| Contact | Form sends email via `/api/contact` (rate-limited, CAPTCHA) |
| Catalog `/courses`, detail `/courses/[slug]` | **Live** from Moodle; level from the course's category; thumbnails via `/api/course-image` |
| Pricing `/pricing` | **Live** prices from `pricing_config` (tiers + per-course) |

### Accounts
| Area | State |
|---|---|
| Signup `/signup` → `/api/auth/register` | **Live.** Creates the Moodle user and emails a verification link (24h JWT). Rate-limited, CAPTCHA |
| Verify `/verify` | **Live.** Sets `emailverified=1` |
| Login `/login` | **Live.** Moodle `token.php`, role resolution, safe `callbackUrl`, rate-limited |
| Forgot / reset password | **Live.** Emailed JWT link (1h). Rate-limited, CAPTCHA on the request form |
| Profile `/profile` | **Live.** Updates the Moodle user |

### Learning and payments
| Area | State |
|---|---|
| Checkout (single course or tier) | **Live.** Paystack init → callback and webhook → `fulfillPayment()` (checks amount and currency, idempotent) → Moodle enrolment |
| Free courses | **Live.** `/api/enroll/free` (free list in `pricing_config`) |
| Course player `/learn/[slug]` | **Live.** `core_course_get_contents`, sanitized HTML, files proxied via `/api/course-file` |
| Live classes `/live/[slug]` | **Live.** Jitsi room per course (enrolled users only) |

### Dashboards
| Dashboard | Live (Moodle data) | Static UI only (mock data) |
|---|---|---|
| Student | overview, courses, assignments, schedule, certificates | settings (use `/profile` instead); help (static FAQ by design) |
| Instructor | overview | courses, students, analytics, revenue, schedule, messages, settings; help (static FAQ) |
| Admin | overview, users, courses, revenue, pricing (editable) | analytics, logs, settings (the fake API-key fields save nothing) |

### Infrastructure
| Area | State |
|---|---|
| Moodle Docker stack (dev + prod with Caddy TLS) | Done: `infra/moodle/` |
| `setup-webservices.sh` | Creates the "Dashboard API" service, all 17 functions, the `emailverified` and `pricing_config` profile fields, and the token. **Not yet re-run against a live Moodle since the Phase 0 changes.** |
| `rotate-token.sh` | Issues a new token; `--revoke-old` removes old ones. **Not yet run live.** |
| Secret scanning | Pre-commit and pre-push hooks plus `npm run secret-scan` (32-case self-test passes) |

---

## Phase 0: urgent fixes (done in code)

The remaining Phase 0 steps are owner actions 1–5 above.


- [x] Close the admin-token leak in `/api/course-image` and `/api/course-file` (origin, path and file-area check via `toTokenFileUrl`)
- [x] Check the amount and currency paid before enrolling (`underpaymentReason` in `lib/payments.ts`)
- [x] Constant-time Paystack webhook signature check
- [x] Delete the public `/api/moodle/ping`
- [x] Upgrade vulnerable dependencies: Next 16.5.3, next-auth beta.32, nodemailer 11, sanitize-html; `shadcn` moved to devDependencies. npm audit went from 31 advisories (5 critical, 15 high) to 2 moderate, build-time only.
- [x] Complete `setup-webservices.sh` (missing functions and profile fields)
- [x] Escape user input in emails; rate-limit login, signup, forgot-password and contact; length limits on inputs
- [x] Login redirects: honour a safe `callbackUrl`, send admins to their own home, `/dashboard` redirects by role
- [x] Stop tracking `.claude/settings.local.json`; add `.gitignore` rules for secrets; add secret-scanning git hooks
- [x] CAPTCHA (Cloudflare Turnstile) on signup, forgot-password and contact (`lib/turnstile.ts`, `components/Turnstile.tsx`). Fails closed when on; **off until both keys are set**
- [x] Email-verification and reset links fail closed in production when `AUTH_SECRET` is missing (no more `'dev-secret'` fallback)

---

## Roadmap

### Phase 1: foundation (in progress, branch `feat/phase-1-foundation`)

**Doable now (no Moodle needed):**
- [x] ESLint clean (was 5 errors, 5 warnings). The clock is read in Server Components through `lib/request-time.ts`; reset-password reads its token from `searchParams`; unused code removed. The instructor overview's "Avg. Completion" now shows "—": the old number was the instructor's own progress, not the class average.
- [x] Node version: `26.x` in `engines` + `frontend/.nvmrc` (Vercel supports 26.x, 24.x, 22.x; 26 is its default)
- [x] CI (GitHub Actions, `.github/workflows/ci.yml`): lint at 0 warnings, typecheck, build, `npm audit` (prod, high+), secret scan of the tree and of every PR commit, scanner self-test
- [x] Timeouts on every Moodle and Paystack request (`lib/fetch-timeout.ts`): 10s for Moodle, 15s for Paystack. The file proxies limit only the wait for Moodle to start answering, so large files still stream.
- [ ] Rendering: move `auth()` out of the root layout so ISR works; `loading.tsx` / `error.tsx`; evaluate `use cache` + `cacheTag`
- [ ] Brand config: one file for name, contact emails, currency, locale and colours
- [ ] Error monitoring (Sentry), off until a DSN is set
- [ ] Payment receipts by email

**Needs a running Moodle** (owner action 7):
- [ ] **Moodle 5.3 LTS** (security support to Oct 2029). The `bitnamilegacy` image is frozen and unpatched. Build from the official release, pin the Moodle, Postgres and Caddy versions, and rehearse on staging with off-site backups first.
- [ ] **Per-user Moodle tokens:** keep the learner's `token.php` token in the encrypted session and use it for learner reads and actions. Moodle then enforces enrolment and file access, and progress gets recorded. Keep a least-privilege service account only for provisioning and admin tasks. Check that authenticated users have `webservice/rest:use`; Moodle's "Enable web services for mobile devices" setting grants it.
- [ ] **`local_kodeclass` Moodle plugin:**
  - role lookup in one call;
  - SQL aggregates for the admin stats and the instructor's class completion;
  - an orders table;
  - course custom fields for price, level, duration and instructor (replacing `course-metadata.ts` and `pricing_config`);
  - event observers for cache invalidation.
- [ ] **Payments:** create an order before checkout and verify against it; a reconciliation job.
- [ ] **Playwright** for signup → verify → buy (Paystack test mode) → learn.

**Decisions and platform:**
- Auth: stay on next-auth beta.32 for now (Auth.js is security-only under Better Auth). Plan the move to Better Auth once the orders DB exists.
- Vercel Pro and an uptime monitor on Moodle: owner actions.
- Run Vercel functions in the same region as Moodle: needs the VPS location (owner action, added once the region is known).

### Phase 2: learner experience
- [ ] **Course player:** curriculum sidebar with next/previous, resume where you left off, mark lessons complete, a layout that works on phones.
- [ ] **Video:** streaming service (Cloudflare Stream, Bunny or Mux) with signed URLs. The proxy has no range requests today, and Vercel's time limits are a problem.
- [ ] **Quizzes, assignments and Q&A on the site** via Moodle APIs, using the learner's token. Use autologin for SCORM and H5P.
- [ ] **Course pages:** real lesson titles and instructors, per-course SEO, `sitemap.ts`, `robots.ts`, structured data, OG images.
- [ ] **Engagement:** certificates, badges, reminder emails, calendar, notifications.
- [ ] **Remove misleading copy:** "downloadable resources", placeholder ratings, placeholder instructors.

### Phase 3: instructor and admin
- [ ] Build out or hide the static instructor sub-pages and the admin analytics, logs and settings pages
- [ ] Instructor revenue share, course-approval workflow, refunds, user-management actions
- [ ] Delete dead code: `lib/free-courses.ts`, `components/CourseCatalog.tsx`, the duplicate prices in `lib/tiers.ts`

---

## Known issues and caveats

| Issue | Impact | Planned fix |
|---|---|---|
| Learner requests use the admin service token | Moodle doesn't record views, so progress can stay at 0%; `/api/course-file` has no enrolment check | Phase 1: per-user tokens |
| Root layout calls `auth()` | Every route renders dynamically, so ISR `revalidate` has no effect | Phase 1 rendering |
| A price change between checkout and payment | The legitimate payment is refused (logged) and needs manual enrolment | Phase 1 orders table |
| Rate limits use in-memory counters without Upstash | Each serverless instance counts separately | Set the Upstash env vars |
| Moodle image `bitnamilegacy/moodle:latest` | No security patches | Phase 1: Moodle 5.3 LTS |
| Placeholder instructors and metadata (`lib/course-metadata.ts`, `lib/instructors.ts`); demo names and emails on static dashboard pages | Looks real but isn't | Phases 2–3 |
| Instructor overview "Avg. Completion" shows "—" | No class-average completion yet | Phase 1 plugin aggregates |
| `KES` / `en-KE` hard-coded in about 64 files | Changing currency or country is a code change | Phase 1 brand config |
| npm audit: 2 moderate (`@tailwindcss/typography` → `postcss-selector-parser`) | Build-time only | Wait for an upstream fix |
| No end-to-end tests (CI covers lint, types, build, audit, secrets) | User flows are checked manually | Phase 1 Playwright (needs Moodle) |

---

## Verification log

| Date | What was checked | Result |
|---|---|---|
| 2026-12-22 | `tsc --noEmit`; `next build` (placeholder env) | Pass |
| 2026-12-22 | Security helper tests (origin-bypass URLs, traversal, open redirects): 27 cases | Pass |
| 2026-12-22 | Secret-scanner self-test (32 cases); `--all` audit of tracked files | Pass; clean |
| 2026-12-22 | Pre-commit blocks a staged fake secret; pre-push blocks a range containing `b05d979` | Pass |
| 2026-12-22 | `setup-webservices.sh`, `rotate-token.sh` | Syntax check only (`bash -n`); **not run against a live Moodle** |
| 2026-12-22 | Turnstile check: 19 cases, including Cloudflare's real siteverify with its pass/fail/spent test keys, timeouts, 5xx, replay on another form | Pass |
| 2026-12-22 | Email-link signing: 9 cases (prod without `AUTH_SECRET` refuses; a token forged with the old fallback is rejected) | Pass |
| 2026-12-22 | Production build + server with test keys: contact, forgot-password and register refuse without a token and pass with one; widget box on all 3 pages | Pass |
| 2026-12-22 | `eslint .` (whole frontend) and `tsc --noEmit` after the lint clean-up | 0 errors, 0 warnings; pass |
| 2026-12-22 | Against a fake Moodle that never answers: `/courses` and `/pricing` show their fallback after 10.0s, `/api/course-image` returns 504 after 10.0s (previously they would hang until the platform killed the function) | Pass |
| 2026-12-22 | CI steps run locally: clean `npm ci` (lockfile in sync), lint `--max-warnings=0`, `tsc`, `npm audit --omit=dev --audit-level=high`, secret scan `--all` and `--push main..HEAD`; workflow YAML parses | Pass. The workflow itself first runs on GitHub after the push |
