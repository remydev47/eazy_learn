# KodeClass LMS — Project Status

> **Last updated:** 2026-12-23 (Phase 1 on `feat/phase-1-foundation`: lint clean-up, Node 26 pin, CI, upstream timeouts; owner tasks moved to a local, uncommitted file; prices never read from fallbacks, webhook retries, error pages; public pages cached with ISR; payment receipts by email; brand config; dependency advisories fixed; error monitoring with Sentry, off until a DSN is set; Moodle scripts share one helper with a configurable container, path and user; Phase 2 started: sitemap, robots.txt, page and course metadata, structured data, and the Moodle course thumbnails Next 16 refused; course pages fixed for hidden courses, short names that need encoding, and uploaded images on the dashboards; dead code removed; misleading copy removed, course pages list the real lessons, and the player no longer shows what Moodle hides; a default share image for every page; dashboard pages with made-up data are labelled and out of the menus; the course player shows one lesson at a time with a lesson list, previous and next, "continue where you left off" and a phone layout, and page lessons show their real content)
> Update this file with every shipped change. See the documentation rule in [CLAUDE.md](CLAUDE.md).

---

## Summary

A working LMS: a Next.js 16 frontend on Vercel with a headless Moodle backend.
- **Working end to end:** self-signup with email verification, login by role, Paystack checkout (KES) with automatic enrolment, free courses, and an on-site course player.
- **Student dashboard:** runs on live Moodle data.
- **Admin dashboard:** overview, users, courses, revenue and pricing pages run on live data.
- **Instructor dashboard:** only the overview page is live.

**Phase 0** (urgent security fixes) is **complete in code** on branch `fix/phase-0-security` (pushed to GitHub, not yet merged). **Phase 1** (foundation) is **in progress** on `feat/phase-1-foundation` (also pushed), which is built on top of it. Tasks only the owner can do (pushing, dashboards, keys, accounts) are listed in `OWNER_ACTIONS.md` at the repo root. That file stays on the owner's machine: it is gitignored and the secret scanner blocks it, so it is never committed.

---

## What's built

### Public site
| Area | State |
|---|---|
| Home, About, Events, Demos, Privacy, Terms, 404 | Static content (events and demo videos come from `lib/events.ts` and `lib/demos.ts`). The copy states only what the platform does: no ratings, learner counts, logos, testimonials or team until the owner supplies real ones |
| Instructors `/instructors` | **Live:** each course's teachers (Moodle course contacts) with the courses they teach. Cached (ISR) with the catalog |
| Contact | Form sends email via `/api/contact` (rate-limited, CAPTCHA) |
| Catalog `/courses`, detail `/courses/[slug]` | **Live** from Moodle; level from the course's category; thumbnails via `/api/course-image`; the course page lists the real sections and lesson titles. Cached (ISR), refreshed every 30s |
| Pricing `/pricing` | **Live** prices from `pricing_config` (tiers + per-course). Cached (ISR) for 30s; saving prices expires the cache at once |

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
| Checkout (single course or tier) | **Live.** Paystack init → callback and webhook → `fulfillPayment()` (checks amount and currency, idempotent) → Moodle enrolment. If Moodle or Paystack is down, checkout refuses (503) rather than price from defaults, and the webhook answers 503 so Paystack retries until enrolment completes. The buyer gets an emailed receipt (once per payment) |
| Free courses | **Live.** `/api/enroll/free` (free list in `pricing_config`) |
| Course player `/learn/[slug]` | **Live.** One lesson at a time, with the lesson list (a panel on phones), previous and next, and "continue where you left off" kept in the browser. `core_course_get_contents`, sanitized HTML, page bodies fetched from Moodle, files proxied via `/api/course-file`. Shows pages, files, folders, links and text-and-media areas; leaves out what Moodle hides from students and every other kind of activity |
| Live classes `/live/[slug]` | **Live.** Jitsi room per course (enrolled users only) |

### Dashboards
| Dashboard | Live (Moodle data) | Sample data only: marked with a "Sample data" notice, left out of the menus, linked from `/demo` |
|---|---|---|
| Student | overview, courses, assignments, schedule, completed courses (`/dashboard/student/certificates`; certificates aren't built) | settings (use `/profile` instead). Help is a static FAQ by design |
| Instructor | overview (its engagement chart is marked as sample data; recent activity says it isn't connected) | courses, students, analytics, revenue, schedule, messages, settings. Help is a static FAQ by design |
| Admin | overview, users, courses, revenue, pricing (editable) | analytics, logs, settings (the API-key fields save nothing) |

### Infrastructure
| Area | State |
|---|---|
| Moodle Docker stack (dev + prod with Caddy TLS) | Done: `infra/moodle/` |
| `setup-webservices.sh` | Creates the "Dashboard API" service, all 17 functions, the `emailverified` and `pricing_config` profile fields, and the token. **Not yet re-run against a live Moodle since the Phase 0 changes.** |
| `rotate-token.sh` | Issues a new token; `--revoke-old` removes old ones. **Not yet run live.** |
| Secret scanning | Pre-commit and pre-push hooks plus `npm run secret-scan` (35-case self-test passes) |
| Error monitoring | Sentry (`@sentry/nextjs` 11) wired for browser, server and edge. **Off until the owner sets `NEXT_PUBLIC_SENTRY_DSN`** and redeploys |

---

## Phase 0: urgent fixes (done in code)

The remaining Phase 0 steps are owner tasks: push and deploy, rotate the Moodle token, turn on GitHub secret scanning, and set the Upstash and Turnstile keys.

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
- [x] No prices or catalog from fallbacks at runtime. Before this, a Moodle outage made checkout charge the **default** prices, `/api/enroll/free` grant courses from the default free list, the admin pricing editor load (and could save) the defaults, and a missing course look like a 404. Reads now throw at runtime and fall back only during a build (`lib/build-phase.ts`); the routes answer 503.
- [x] Payment retries: the webhook answers 503 when fulfilment didn't finish (it used to answer 200, so Paystack never retried and the buyer stayed unenrolled). An unknown reference is permanent; a failed "already enrolled?" lookup retries instead of enrolling on a guess. The callback page shows "Confirming your payment" instead of "Payment not completed".
- [x] Error pages: `app/error.tsx` (navbar, "Try again" via `retry()`, a reference that matches the server log) and `app/global-error.tsx`
- [x] Rendering: `auth()` is out of the root layout, so caching works. `/`, `/courses`, `/courses/[slug]` and `/pricing` are ISR (30s), `/events` 5 minutes (was `force-dynamic`), the other public pages static. The session loads in the browser; the navbar shows a placeholder until it arrives and refetches it after login. `loading.tsx` for `/dashboard` and `/learn/[slug]`. Saving prices expires the `pricing` cache tag at once (before, the editor and checkout could read the old prices for 30s). **`use cache` deferred:** Cache Components replaces every `dynamic`/`revalidate` export (24 here) in one migration, and pays off with the plugin's cache-invalidation events, so it moves to the Moodle-dependent list below.
- [x] Brand config: `lib/brand.ts` holds the name, wordmark, domain, support email, currency, locale, time zone, primary colour and footer social links (each shown only once it has a URL). Money, numbers and dates go through its `formatMoney`, `formatNumber` and `formatDate`, which always pass the brand locale and time zone. Prices read "Ksh 4,000" whatever the visitor's browser language (no hydration mismatch), and dates are Nairobi dates although Vercel runs in UTC (a 6 pm event used to show as 15:00). The colour reaches Tailwind as the `brand` token (`bg-brand`, `hover:bg-brand-dark`, `bg-brand-light`); the charts and emails use it directly. The static dashboard mock-ups now show KES instead of dollars. Sample content (`lib/events.ts`, `lib/demos.ts`, testimonials, instructor bios) keeps its own wording
- [x] Error monitoring (Sentry), off until a DSN is set. With no DSN the build isn't wrapped and the SDK isn't in the browser bundle at all. With one, Sentry gets uncaught browser and server errors, every server `console.error` as an issue tagged with its `[scope]` (handled failures such as Moodle down, enrolment, receipts and webhooks are logged that way), server warnings and errors as logs, and 10% of requests as traces. Nothing personal or secret leaves: no request bodies, cookies, IPs or local variables; tokens in URLs, JWTs, the server's secret values, Paystack keys and emails are replaced first (`lib/monitoring.ts`). Auth.js no longer logs a wrong password as an error, so it doesn't open an issue each time
- [x] Dependency advisories (Dec 2026): new high-severity advisories in `domutils` (under `sanitize-html`, which cleans course HTML) and `es-toolkit` (under `recharts`) would have failed CI's audit. Fixed with `npm audit fix`: in-range updates only, no change to `package.json`
- [x] Payment receipts by email: item, amount, date, reference and the courses unlocked, with a "Start learning" link. Sent once per payment after the response (`after()`), deduplicated across the callback and the webhook (`lib/once.ts`; shared across instances once Upstash is set). Best effort: a failed send is logged, not retried. The Gmail transport now times out (10s connect, 20s socket) instead of nodemailer's 2 and 10 minute defaults.
- [x] Moodle scripts: the five scripts in `infra/moodle/` run Moodle's PHP through one helper, `lib.sh`. The container name, Moodle's code folder and the user that owns it can be overridden (`MOODLE_CONTAINER`, `MOODLE_ROOT`, `MOODLE_USER`), which the Moodle 5.3 image needs: its files won't be at `/opt/bitnami/moodle`. Checked against a stub `docker`: with the defaults the scripts make the same calls as before.

**Needs a running Moodle** (blocked until there is one to develop against). The development machine can't run one yet: Docker needs WSL2, which won't start while virtualization is off in the firmware, and a native Windows Moodle fails because Smart App Control blocks PHP's zip extension, which 5.3 requires. The ways forward: turn on virtualization and install Docker Desktop, or a staging Moodle (needed for the 5.3 rehearsal anyway).
- [ ] **Moodle 5.3 LTS** (security support to Oct 2029). The `bitnamilegacy` image is frozen and unpatched. Build from the official release, pin the Moodle, Postgres and Caddy versions, and rehearse on staging with off-site backups first. 5.3 needs PHP 8.3 or later (8.4 supported) with the `sodium` and `zip` extensions and `max_input_vars` of at least 5000, and **PostgreSQL 17 or later**: production runs 16, so the database is upgraded in the same move. Its web root is the new `public/` folder, not the code root.
- [ ] **Per-user Moodle tokens:** keep the learner's `token.php` token in the encrypted session and use it for learner reads and actions. Moodle then enforces enrolment and file access, and progress gets recorded. Keep a least-privilege service account only for provisioning and admin tasks. Check that authenticated users have `webservice/rest:use`; Moodle's "Enable web services for mobile devices" setting grants it.
- [ ] **`local_kodeclass` Moodle plugin:**
  - role lookup in one call;
  - SQL aggregates for the admin stats and the instructor's class completion;
  - an orders table;
  - course custom fields for price, level and a "What you'll learn" list (replacing the defaults in `course-metadata.ts` and `pricing_config`);
  - event observers for cache invalidation.
- [ ] **Payments:** create an order before checkout and verify against it; a reconciliation job.
- [ ] **Playwright** for signup → verify → buy (Paystack test mode) → learn.
- [ ] **Cache Components** (`cacheComponents`, `use cache`, `cacheLife`, `cacheTag`): migrate the route segment configs, and invalidate by tag from the plugin's event observers instead of time windows.

**Decisions and platform:**
- Auth: stay on next-auth beta.32 for now (Auth.js is security-only under Better Auth). Plan the move to Better Auth once the orders DB exists.
- Vercel Pro and an uptime monitor on Moodle: owner tasks.
- Run Vercel functions in the same region as Moodle: needs the VPS location from the owner.

### Phase 2: learner experience
- [x] **Course player** (on `feat/phase-1-foundation`): one lesson at a time, with the lesson list beside it (a "Course content" panel on phones), previous and next, and "continue where you left off". Opened lessons get a tick. Both are kept in the browser (localStorage), not in Moodle, so another device starts fresh.
  - Page lessons show their real content. Moodle's contents list leaves a page's body out (it lists it as a file, `index.html`), so the player used to show only the page's description, which is usually empty. Images in a page load too.
  - Folders show their files. Books, H5P and the other activities the player can't show are now left out, like quizzes, assignments and forums, so the course page no longer lists lessons that only showed a title.
  - A PDF lesson has an "Open it in a new tab" link, because many phone browsers can't show a PDF inside a page. An iframe from a host that isn't allowed is now removed instead of left as an empty box.
- [ ] **Mark lessons complete** in Moodle, so progress and completion count: needs per-user tokens (Phase 1).
- [ ] **Video:** streaming service (Cloudflare Stream, Bunny or Mux) with signed URLs. The proxy has no range requests today, and Vercel's time limits are a problem.
- [ ] **Quizzes, assignments and Q&A on the site** via Moodle APIs, using the learner's token. Use autologin for SCORM and H5P.
- [x] **Search and sharing** (on `feat/phase-1-foundation`):
  - Every public page has its own title, description and canonical link, plus a share preview (Open Graph and Twitter tags). Before, every page had the home page's title.
  - Course pages take these from Moodle: the summary becomes the description, and the course image becomes the share picture. They also carry schema.org `Course` data with the real price.
  - The home page carries `Organization` data. Google no longer shows course rich results (it dropped them in 2025); Bing and AI search tools still read the data. It has no ratings or reviews: there are none yet.
  - `/sitemap.xml` lists the public pages and every visible course, with images, and refreshes with the catalog.
  - `/robots.txt` keeps crawlers out of the API, the dashboards, the course player, live rooms and `/profile`. Vercel previews block everything.
  - The password-reset, verify and payment pages and the `/demo` preview are `noindex`.
  - Fixed along the way:
    - Next 16 refuses a local image with a query string unless `images.localPatterns` allows it. Every page showing a course thumbnail uploaded in Moodle (`/api/course-image?url=…`) would have failed once these branches deploy. `next.config.ts` now allows `/assets/**` and `/api/course-image`.
    - 5 of the 9 fallback course pictures pointed at files that don't exist.
- [x] **Course links, visibility and images** (on `feat/phase-1-foundation`):
  - **Hidden courses:** a course hidden in Moodle used to open at its direct link and could be bought or enrolled in for free there. It is now a 404 on its course page, and checkout and free enrolment refuse it. In the player and the live room, staff still get in, as in Moodle. Enrolled learners are told the course is closed for now and keep their enrolment; anyone else gets a 404.
  - **Short names that need URL-encoding** (a space, "#", "%"): their pages used to 404, because Next passes the route param still encoded at request time. The param is now decoded, and every course link is encoded (`lib/course-links.ts`). This also covers a cached page refreshing in the background, which used to turn such a course into a 404 once its 30s window passed. Live-room names keep only letters, digits, "_", "." and "-". Rooms for names made of those (all lowercase-with-hyphens names) are unchanged.
  - **Dashboard images:** the student and instructor dashboards passed Moodle's own image URL to `next/image`, which allows no remote host, so a course with an uploaded image would break the page. They now use the same thumbnail proxy as the catalog (`courseThumbnail()`), and fall back to a local picture when the course has none.
- [x] **Remove misleading copy** (on `feat/phase-1-foundation`):
  - Removed: the hero's "4.8 · rated by 12,000+ students", "4k+ hours" and "12,000+ enrolled", the fake progress card with a made-up instructor, the "Trusted by" logos (Google, Microsoft and others) and the three invented testimonials. Also the About page's figures (84,000+ learners, 1,200+ courses), its "Since 2022" story and fictional team, and the instructors page's invented people at real companies, ratings and student counts.
  - Course pages: no more "Top rated course 2024", student count, "Multi-language support", "Verified certificate", "on-demand video", "downloadable resources", the made-up "What you'll learn" list or the "Session 1…8, 1.25 hr live" curriculum. They now show the course's real sections and lesson titles from Moodle, counts taken from them, and only what every course has.
  - Certificates and session recordings (promised on the home and pricing pages) don't exist, so the copy no longer offers them. The "Pro subscription" card, "MOST POPULAR" badge, "highest-rated" and "100+ courses" are gone too.
  - `/resources` (downloads that went nowhere) is removed, with its footer and 404-page links; so are the blog teasers on `/demos` that led nowhere, a made-up success story, the catalog's newsletter form that saved nothing, and footer social icons that linked to "#" (they come back once `BRAND.social` has URLs).
  - `/instructors` now lists the real teachers from Moodle.
  - Moodle names and summaries are decoded before display (`htmlToText()`): "Q&A" used to show as "Q&amp;A", and summaries showed "&nbsp;".
- [x] **Course pages: real lesson titles and instructors** (the teachers are on `/instructors`; the course page keeps no instructor section, at the client's request).
- [x] **Share image:** every page without its own picture now shares a generated one (`app/opengraph-image.tsx`: wordmark, the three levels, M-Pesa or card, the domain; built from `BRAND`). Before, only course pages had a picture, so other links shared as a bare title. Twitter cards are now the large kind everywhere.
- [ ] **Engagement:** certificates, badges, reminder emails, calendar, notifications.

### Phase 3: instructor and admin
- [x] Hide or label the static dashboard pages (on `feat/phase-1-foundation`):
  - The instructor sub-pages, admin analytics, logs and settings, and student settings carry a fixed "Sample data" notice (`components/dashboard/SampleDataBanner.tsx`); the settings pages add that changes aren't saved. The instructor menus no longer list them (admin's already didn't).
  - The instructor overview no longer shows a fake "New student enrolled" feed, a period picker that changed nothing, or "Create Course" and bell buttons that did nothing; its engagement chart is labelled as an example.
  - Student "Certificates" is now "Completed courses", without the "View certificate" link to Moodle. The menus drop links to a student Messages page that never existed.
  - Both help FAQs answered with features that don't exist (certificates, a Messages page, PayPal payouts at 70%, free previews, ratings, uploading in the site). They now describe how the platform works.
  - `/demo` said "No login required" and "all data is mock data"; both were false. It now says each dashboard needs its role's sign-in and marks the sample pages. The home page's second button goes to Pricing instead of this tour.
- [ ] Build out the sample pages with real data: instructor courses, students, analytics, revenue, schedule, messages and settings; admin analytics, logs and settings
- [ ] Instructor revenue share, course-approval workflow, refunds, user-management actions
- [x] Delete dead code: `lib/free-courses.ts`, `components/CourseCatalog.tsx` and the static course list it used (`lib/courses.ts` keeps only the types), and the unused prices in `lib/tiers.ts` (prices live only in the pricing store)

---

## Known issues and caveats

| Issue | Impact | Planned fix |
|---|---|---|
| Learner requests use the admin service token | Moodle doesn't record views, so progress can stay at 0%; `/api/course-file` has no enrolment check | Phase 1: per-user tokens |
| A price change between checkout and payment | The legitimate payment is refused (logged) and needs manual enrolment | Phase 1 orders table |
| Rate limits use in-memory counters without Upstash | Each serverless instance counts separately | Set the Upstash env vars |
| Moodle image `bitnamilegacy/moodle:latest` | No security patches | Phase 1: Moodle 5.3 LTS |
| Sample-data dashboard pages still exist (demo names and emails) | Reachable by URL and from `/demo`, each with a "Sample data" notice | Phase 3: build them out |
| Books, H5P, SCORM and other activities the player can't show | Left out of the player and the course page's list (the setup guide says which kinds show) | Phase 2: quizzes, assignments and H5P on the site |
| Moodle's "Restrict access" rules (dates, completion, groups) aren't applied: the service token sees past them | A restricted lesson shows in the player and the course page's list | Per-user tokens (Phase 1) |
| Instructor overview "Avg. Completion" shows "—" | No class-average completion yet | Phase 1 plugin aggregates |
| The sample events in `lib/events.ts` are all in the past | `/events` shows "No upcoming events right now", but stays in the navbar | Owner: real event dates, or hide the page |
| npm audit: 2 moderate (`@tailwindcss/typography` → `postcss-selector-parser`) | Build-time only | Wait for an upstream fix |
| No end-to-end tests (CI covers lint, types, build, audit, secrets) | User flows are checked manually | Phase 1 Playwright (needs Moodle) |

---

## Verification log

| Date | What was checked | Result |
|---|---|---|
| 2026-12-22 | `tsc --noEmit`; `next build` (placeholder env) | Pass |
| 2026-12-22 | Security helper tests (origin-bypass URLs, traversal, open redirects): 27 cases | Pass |
| 2026-12-22 | Secret-scanner self-test (32 cases); `--all` audit of tracked files | Pass; clean |
| 2026-12-22 | `OWNER_ACTIONS.md` kept out of git: `git check-ignore` matches it; the scanner blocks it on commit and push in any letter case, even after `git add -f` (self-test now 34 cases) | Pass |
| 2026-12-22 | Pre-commit blocks a staged fake secret; pre-push blocks a range containing `b05d979` | Pass |
| 2026-12-22 | `setup-webservices.sh`, `rotate-token.sh` | Syntax check only (`bash -n`); **not run against a live Moodle** |
| 2026-12-22 | Turnstile check: 19 cases, including Cloudflare's real siteverify with its pass/fail/spent test keys, timeouts, 5xx, replay on another form | Pass |
| 2026-12-22 | Email-link signing: 9 cases (prod without `AUTH_SECRET` refuses; a token forged with the old fallback is rejected) | Pass |
| 2026-12-22 | Production build + server with test keys: contact, forgot-password and register refuse without a token and pass with one; widget box on all 3 pages | Pass |
| 2026-12-22 | `eslint .` (whole frontend) and `tsc --noEmit` after the lint clean-up | 0 errors, 0 warnings; pass |
| 2026-12-22 | Against a fake Moodle that never answers: `/courses` and `/pricing` show their fallback after 10.0s, `/api/course-image` returns 504 after 10.0s (previously they would hang until the platform killed the function) | Pass |
| 2026-12-22 | Payment fulfilment, real `lib/payments.ts` against mocked Paystack and Moodle: 21 cases (unknown reference permanent; outage, 5xx and bad key retried; underpaid vs the real price refused; replay skipped; failed lookup never enrols; partial tier asks for a retry; runtime pricing never falls back, build does) | Pass |
| 2026-12-22 | `next build` with Moodle unreachable (CI placeholder env) | Pass: catalog and pricing fall back during the build only |
| 2026-12-22 | Route table after moving `auth()` out of the root layout: `/`, `/courses`, `/courses/[slug]`, `/pricing` ISR 30s, `/events` 5m, other public pages static; personal pages still dynamic. With Moodle down the cached pages keep serving (STALE/HIT, 200) | Pass |
| 2026-12-22 | Route guard on the now-static dashboard pages: no session → 307 to login, student → 302 to their home, instructor → 200 | Pass |
| 2026-12-22 | Navbar in headless Edge (CDP): logged out shows Log In; logged in on a static page shows the account; leaving `/login` refreshes the session, while a control navigation elsewhere does not | Pass (4 cases) |
| 2026-12-23 | Fulfilment suite re-run with receipts: 26 cases (receipt only on a fresh enrolment, link from AUTH_URL over the request origin, none on replay, refusal or failure, partial tier lists what was added) | Pass |
| 2026-12-23 | Receipt email with a fake mail transport: 7 cases (content and Nairobi date, transport timeouts, no second send for a reference, one send when callback and webhook race, HTML escaping and a clean subject, partial-tier wording, SMTP failure logged not thrown) | Pass |
| 2026-12-23 | `lib/brand.ts` helpers on a UTC clock: 8 checks (money "Ksh 4,000" with cents only when present; a 6 pm Nairobi event shows 18:00; 22:30 UTC on the 23rd is the 24th in Nairobi; calendar days counted in Nairobi just after local midnight and across a year end) | Pass |
| 2026-12-23 | Production build against a fake Moodle, server in UTC, headless Edge with a German browser language: prices "Ksh 4,000 / 8,000 / 1,500", no hydration or console errors, buttons coloured from `--brand`, wordmark and page-title template | Pass (6 cases) |
| 2026-12-23 | Fulfilment (26) and receipt (7) suites re-run after the brand change | Pass |
| 2026-12-23 | After `npm audit fix`: `npm audit --omit=dev --audit-level=high` clean (2 moderate left, as listed), lint, `tsc`, CI-style build, fulfilment (26), receipt (7) and brand (8) suites | Pass |
| 2026-12-23 | Course HTML sanitizer (`lib/moodle/html.ts`) on the updated `domutils`: 6 checks (scripts and event handlers removed, `javascript:` links dropped, iframes limited to YouTube and Vimeo, `@@PLUGINFILE@@` rewritten to the proxy, 5,000 nested divs done in about 15ms and capped at 1,000 levels) | Pass |
| 2026-12-23 | Sentry scrubber and labelling (`lib/monitoring.ts`): 14 checks (no token, secret value, Paystack key, JWT, email, IP, password or cookie left in an event; headers cut to an allow-list; URLs keep their shape; trace ids and package names untouched; SDK metadata with a cycle skipped; spans and logs scrubbed; an event that can't be scrubbed is dropped; console events tagged by scope and grouped by label) | Pass |
| 2026-12-23 | Build without a DSN: no client chunk contains Sentry code, static chunks 1.79 MB (2.33 MB before the `false` define), route table identical to the build before Sentry | Pass |
| 2026-12-23 | Build with a DSN pointing at a local fake Sentry, Moodle unreachable, recognisable fake secrets: a page render failure, file-proxy requests, forgot-password, a reset link with a JWT and two logins. Errors, logs and sampled spans arrive; the outgoing file URL shows `token=[Filtered]`; a failed sign-in opens no issue; a Moodle error during login opens one `[auth]` issue; none of the token, auth secret, email, password, JWT, client IP or cookies in any envelope | Pass |
| 2026-12-23 | Same build in headless Edge: SDK starts; an uncaught error and an unhandled rejection arrive with the email and the reset-link token scrubbed; a server error shown by `app/error.tsx` isn't reported a second time from the browser; the SDK tells Sentry not to infer IPs | Pass (5 cases) |
| 2026-12-23 | Real Sentry project receives a test error with a readable stack trace | **Not run**: needs the owner's Sentry account and DSN |
| 2026-12-23 | Receipt sent from the real webhook and callback after a Paystack test payment | **Not run**: needs Paystack test keys (part of the Playwright item) |
| 2026-12-23 | Production build and server against a fake Moodle (3 courses: one with an uploaded image, one with `</script><script>` in its title, one without a summary), `AUTH_URL` set: `/robots.txt` rules and sitemap line; `/sitemap.xml` with 11 pages and the courses, absolute URLs on the `AUTH_URL` origin, images; on all 18 public and private-flow pages the title, description, canonical and robots tags; course pages' share tags and `Course` data with the configured price; the hostile title escaped in the title, meta tags and JSON-LD, no script injected; `noindex` on the 5 private-flow pages; the image optimizer serves `/assets/**` and refuses other paths and query strings | Pass |
| 2026-12-23 | Build as a Vercel preview (`VERCEL_ENV=preview`): `/robots.txt` is `Disallow: /` | Pass |
| 2026-12-23 | Course pages against a fake Moodle with sign-in (a hidden course; short names `no summary`, `100%-python`, `c# basics`; a course added after the build; an uploaded image) and a production server: encoded URLs reach the prerendered pages and the canonical links match; the course added later renders on demand with one Moodle lookup for page and metadata; a background refresh looks up the decoded name and keeps the page; the hidden course is a 404 and is left out of the catalog and the sitemap; free enrolment and checkout refuse it with 404 and nothing is enrolled | Pass |
| 2026-12-23 | Same server, signed in as an enrolled student, an instructor and a user enrolled in nothing: on the hidden course the student is told it's closed, the instructor gets in, the other user gets a 404; encoded names open in the player and live room for the enrolled; the room for `intro-python` is the same as before and new names give valid room names; signed-out visitors go to sign-in with an encoded `callbackUrl`; the three dashboards load with the uploaded image through the proxy (a real PNG; Moodle got the token, the browser never did) and encoded links | Pass |
| 2026-12-23 | A request whose path holds a malformed escape (`/courses/100%-python`, typed by hand) | Next answers 500 itself, before any app code. The site's links send `100%25-python`, which works |
| 2026-12-23 | Production build and server against a fake Moodle with course contents (a hidden section, a hidden file, an activity not shown on the course page, quizzes, a forum, a label, a video file, a PDF, YouTube and plain links, a section without a name, names escaped as Moodle sends them) and course contacts: the course page lists 7 lessons in 2 sections with 2 videos, and nothing hidden, no quizzes, forum or label. An empty course says its lesson list is coming. Every public page is free of the removed claims, `/resources` is a 404 and out of the sitemap, `/instructors` lists the two teachers with their courses (an HTML name is escaped), and "Q&amp;A" and "&nbsp;" display decoded in titles, summaries and structured data | Pass |
| 2026-12-23 | Same server, signed in as an enrolled student: the player shows the label, section summary, page, files and the YouTube embed, and none of the hidden section, hidden file, stealth activity, quizzes or forum; the student dashboard renders (no "Sessions" badge) | Pass |
| 2026-12-23 | Headless Edge: home, About, Instructors and a course page render with no console errors; the outline opens and closes | Pass |
| 2026-12-23 | `htmlToText()`: 12 cases (named and numeric entities, double escapes, tags, line breaks, invalid code points, empty input) | Pass |
| 2026-12-23 | Production build and server: the 15 public and private-flow pages and the 404 each carry exactly one `og:image` and `twitter:image` with size and alt (the default; course pages their own picture), `/opengraph-image` returns a 1200×630 PNG, prerendered at build time | Pass |
| 2026-12-23 | Production build and server against a fake Moodle: the 11 sample-data pages each carry the notice (the 3 settings pages say changes aren't saved) and no menu links to them; `/demo` tags 10 pages as sample and has no dead Messages link; signed in as an instructor, the overview shows the labelled chart and no fake activity or dead buttons, and links to no sample page; signed in as a student, "Completed courses" lists completed courses with links to the player, and the menu says Completed | Pass |
| 2026-12-23 | Course player, production build and server against a fake Moodle: a page whose body is a file holding a relative image, a script and an iframe from another host; a page whose body fails to load; a folder; labels before and after activities; a book; plus the earlier hidden, stealth, quiz and forum items. Signed in as an enrolled student, each of the 10 lessons opens at its own link with the right previous and next; an unknown lesson opens the first; the page body shows, with its image through the proxy and without the script or the iframe; the failing page shows a retry note and logs `[learn]`; nothing hidden, no book, no token. The course page lists the same 10 lessons in 3 sections. A user enrolled in nothing gets "Enrol to access"; signed out, the login link keeps the lesson | Pass |
| 2026-12-23 | Same server in headless Edge at 1280px and 390px: no console errors; a chosen lesson is remembered and ticked; opening the player without a lesson offers "Continue where you left off"; the lesson list and Next change lesson without a reload and without flashing the loading screen; on a phone the list starts closed, opens, and closes after picking a lesson; no sideways scroll | Pass |
| 2026-12-23 | The live site in Google Search Console and a share preview on WhatsApp | **Not run**: needs the deployed domain and the owner's Search Console access |
| 2026-12-22 | Against a fake Moodle: save a tier price as admin → the cached `/pricing` page goes HIT → MISS and shows the new price on the next request; the editor reads it at once | Pass |
| 2026-12-22 | Production server, Moodle unreachable: `/courses`, `/pricing`, `/courses/[slug]` answer 500 with the error page (checked in headless Edge: message, "Try again", reference matching the server log); `/`, `/about`, `/events` 200 with the featured strip hidden | Pass |
| 2026-12-22 | CI steps run locally: clean `npm ci` (lockfile in sync), lint `--max-warnings=0`, `tsc`, `npm audit --omit=dev --audit-level=high`, secret scan `--all` and `--push main..HEAD`; workflow YAML parses | Pass. The workflow itself first runs on GitHub after the push |
