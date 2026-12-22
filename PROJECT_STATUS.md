# KodeClass LMS — Project Status

> **Last updated:** 2026-12-22 (Phase 0 code complete: CAPTCHA, email-link secret; branch `fix/phase-0-security`)
> Update this file with every shipped change. See the documentation rule in [CLAUDE.md](CLAUDE.md).

---

## Summary

A working LMS: a Next.js 16 frontend on Vercel with a headless Moodle backend.
- **Working end to end:** self-signup with email verification, login by role, Paystack checkout (KES) with automatic enrolment, free courses, and an on-site course player.
- **Student dashboard:** runs on live Moodle data.
- **Admin dashboard:** overview, users, courses, revenue and pricing pages run on live data.
- **Instructor dashboard:** only the overview page is live.

**Phase 0** (urgent security fixes) is **complete in code** on branch `fix/phase-0-security` (pushed, not yet merged). What remains is operational and needs the owner: merge and deploy, rotate the token on the server, set the Turnstile and Upstash keys in Vercel, and turn on GitHub push protection. **Phase 1** (foundation) has not started.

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

- [x] Close the admin-token leak in `/api/course-image` and `/api/course-file` (origin, path and file-area check via `toTokenFileUrl`)
- [x] Check the amount and currency paid before enrolling (`underpaymentReason` in `lib/payments.ts`)
- [x] Constant-time Paystack webhook signature check
- [x] Delete the public `/api/moodle/ping`
- [x] Upgrade vulnerable dependencies: Next 16.5.3, next-auth beta.32, nodemailer 11, sanitize-html; `shadcn` moved to devDependencies. npm audit went from 31 advisories (5 critical, 15 high) to 2 moderate, build-time only.
- [x] Complete `setup-webservices.sh` (missing functions and profile fields)
- [x] Escape user input in emails; rate-limit login, signup, forgot-password and contact; length limits on inputs
- [x] Login redirects: honour a safe `callbackUrl`, send admins to their own home, `/dashboard` redirects by role
- [x] Stop tracking `.claude/settings.local.json`; add `.gitignore` rules for secrets; add secret-scanning git hooks
- [ ] **Rotate the Moodle token** on the live server once this branch is deployed (`infra/moodle/rotate-token.sh`, steps in [infra/moodle/README.md](infra/moodle/README.md)). The old dev token is still in git history (commit `b05d979`).
- [ ] Merge `fix/phase-0-security` → `main` (open the PR on GitHub)
- [ ] Turn on GitHub secret scanning and push protection for the repo
- [ ] Set `UPSTASH_REDIS_REST_URL` / `_TOKEN` in Vercel so rate limits are shared across instances
- [x] CAPTCHA (Cloudflare Turnstile) on signup, forgot-password and contact (`lib/turnstile.ts`, `components/Turnstile.tsx`). Fails closed when on; **off until both keys are set**
- [x] Email-verification and reset links fail closed in production when `AUTH_SECRET` is missing (no more `'dev-secret'` fallback)
- [ ] Create a Turnstile widget in Cloudflare (domain + `localhost`) and set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` in Vercel, then redeploy

---

## Roadmap

### Phase 1: foundation (2–4 weeks)
- [ ] **Moodle 5.3 LTS** (security support to Oct 2029). The `bitnamilegacy` image is frozen and unpatched. Build from the official release, pin the Moodle, Postgres and Caddy versions, and rehearse on staging with off-site backups first.
- [ ] **Per-user Moodle tokens:** keep the learner's `token.php` token in the encrypted session and use it for learner reads and actions. Moodle then enforces enrolment and file access, and progress gets recorded. Keep a least-privilege service account only for provisioning and admin tasks. Check that authenticated users have `webservice/rest:use`; Moodle's "Enable web services for mobile devices" setting grants it.
- [ ] **`local_kodeclass` Moodle plugin:**
  - role lookup in one call;
  - SQL aggregates for the admin stats;
  - an orders table;
  - course custom fields for price, level, duration and instructor (replacing `course-metadata.ts` and `pricing_config`);
  - event observers for cache invalidation.
- [ ] **Rendering:**
  - move `auth()` out of the root layout, which currently makes every page dynamic;
  - adopt `use cache` + `cacheTag`;
  - add `loading.tsx` / `error.tsx` and Suspense;
  - add timeouts on Moodle requests;
  - run Vercel functions in the same region as Moodle.
- [ ] **Payments:** create an order before checkout and verify against it; receipts; a reconciliation job.
- [ ] **Auth:** stay on next-auth beta.32 for now (Auth.js is security-only under Better Auth). Plan the move to Better Auth once the orders DB exists.
- [ ] **Platform:** Vercel Pro (Hobby is non-commercial only); Node 24 or 26 with `engines` set in `package.json`.
- [ ] **Engineering:**
  - CI running lint, typecheck, build and audit;
  - Playwright for signup → verify → buy (Paystack test mode) → learn;
  - Sentry plus an uptime monitor on Moodle.
- [ ] **Brand config:** one file for name, contact emails, currency, locale and colours, so moving to a new client is a config change.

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
| `KES` / `en-KE` hard-coded in about 64 files | Changing currency or country is a code change | Phase 1 brand config |
| ESLint: 5 errors and 5 warnings (react-hooks purity / set-state-in-effect) | Already there before Phase 0; build unaffected | Clean up with CI |
| npm audit: 2 moderate (`@tailwindcss/typography` → `postcss-selector-parser`) | Build-time only | Wait for an upstream fix |
| No automated tests or CI | Regressions caught manually | Phase 1 engineering |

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
