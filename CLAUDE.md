# CLAUDE.md — KodeClass LMS

A learning platform with a custom **Next.js frontend** (marketing site, catalog, checkout, course player, three role dashboards). A **headless Moodle** backend is the source of truth for users, courses, enrolments, completion and grades.

- Current status, what's live vs static, roadmap and known issues: [PROJECT_STATUS.md](PROJECT_STATUS.md)
- Production deploy and operations: [DEPLOYMENT.md](DEPLOYMENT.md)
- The original May 2026 blueprint (Next 14, Stripe, PayPal) is in [docs/archive/](docs/archive/). It is history only; don't build from it.

---

## Documentation rule (always)

**Every change updates the docs it affects, in the same commit or PR.** This covers small fixes and config, infra and script changes as well as features. A task is not done until the docs match the code. Before finishing, go through the map below, then say in your reply which docs you updated, or that none were affected.

| Doc | What it covers | Update it when… |
|---|---|---|
| [CLAUDE.md](CLAUDE.md) | Stack, layout, how things work, conventions, commands | the stack, structure, a convention or a command changes |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | What's built, live vs static pages, roadmap, known issues | **any** shipped change; tick roadmap items; bump "Last updated" |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Production runbook, Vercel env vars, operations | an env var, deploy step, domain or ops task changes |
| [frontend/.env.example](frontend/.env.example) | Every env var the frontend reads | a `process.env.*` is added, renamed or removed |
| [frontend/README.md](frontend/README.md) | Local development setup | dev setup, scripts or prerequisites change |
| [infra/moodle/README.md](infra/moodle/README.md) | Moodle Docker stack, setup and seed scripts, token rotation | anything in `infra/` or the web-service function list changes |
| [.githooks/README.md](.githooks/README.md) | Secret-scanning hooks | the scanner, its rules or the hooks change |
| [.github/workflows/ci.yml](.github/workflows/ci.yml) | CI steps | a check is added or changed; keep it in step with the commands below |
| [docs/KodeClass-Course-Setup-Guide.html](docs/KodeClass-Course-Setup-Guide.html) | Guide for staff setting up courses in Moodle | how category, level, thumbnail, pricing or content display works changes |
| [client-requirements.md](client-requirements.md), [CLIENT_REQUIREMENTS.md](CLIENT_REQUIREMENTS.md) | What to ask a client for (technical / plain-language) | an integration (payments, email, hosting, auth) changes |
| [docs/archive/](docs/archive/) | Frozen history | never |
| `OWNER_ACTIONS.md` (local only) | Tasks only the owner can do (push, dashboards, keys, accounts), handed over in one batch | an owner-only task comes up or is done. **Never commit it:** it is gitignored and the secret scanner blocks it |

---

## Stack

| Layer | What |
|---|---|
| Frontend | **Next.js 16.5** (App Router, `proxy.ts`, not `middleware.ts`), **React 19.2**, TypeScript, Tailwind v4, shadcn/ui (base-ui), Recharts, lucide-react |
| Auth | **NextAuth v5 beta** (`next-auth@5.0.0-beta.32`), Credentials provider checked against Moodle `login/token.php`, JWT sessions |
| Backend | **Moodle** (headless, REST web services) on `bitnamilegacy/moodle:latest`, Postgres 16, Caddy for TLS; Docker on a VPS |
| Payments | **Paystack** (KES; M-Pesa and cards), on-site checkout plus webhook |
| Email | **Gmail SMTP** via nodemailer 11 |
| Live classes | Jitsi (`meet.jit.si`), with room names derived from the course slug |
| Rate limits | Upstash Redis REST, with an in-memory fallback |
| CAPTCHA | Cloudflare Turnstile on signup, forgot-password and contact; off until both keys are set |
| Monitoring | Sentry (`@sentry/nextjs` 11): errors, server logs, 10% of requests traced; off until `NEXT_PUBLIC_SENTRY_DSN` is set |
| Hosting | Vercel (root directory `frontend`, Node 26 via `engines`); Moodle on a Docker VPS |
| CI | GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)): lint (0 warnings), typecheck, build, audit, secret scans |

Brand: **KodeClass** (`kodeclass.com`, Moodle at `lms.kodeclass.com`), set in `frontend/lib/brand.ts`. Older docs and infra examples say "Ezay Tech" or `ezaytech.co.ke`. The `ezay-moodle-*` container names are real; don't rename them.

**Next.js:** this version has breaking changes compared with most training data. Read the relevant guide in `frontend/node_modules/next/dist/docs/` before writing Next code (see [frontend/AGENTS.md](frontend/AGENTS.md)).

## Repo layout

```
frontend/              Next.js app (everything user-facing)
  app/                 routes: public pages, /courses, /learn/[slug], /live/[slug], /dashboard/{student,instructor,admin}, /api/*
  components/          UI (components/ui = shadcn, components/dashboard = charts/sidebars, components/learn = course player)
  lib/moodle/          server-only Moodle client, auth, catalog mapper, course contents (what learners see), file-URL helper, HTML sanitizer
  lib/                 brand, seo, site-url, course-links, text, monitoring, payments, paystack, pricing, tiers, email, rate-limit, turnstile, safe-redirect, roles, verify-token, live
  app/sitemap.ts, app/robots.ts   /sitemap.xml and /robots.txt
  proxy.ts             route protection + role locks (edge-safe; uses lib/auth.config.ts)
  instrumentation*.ts, sentry.*.config.ts   error monitoring (Sentry) for server, browser and edge
infra/moodle/          docker-compose (dev + prod), Caddyfile, setup/seed/rotate scripts
scripts/               secret-scan.sh (+ self-test)
.githooks/             pre-commit / pre-push secret scanning
docs/                  course setup guide; archive/ = old plans
```

## How it works

- **Login:** `lib/moodle/auth.ts` posts the credentials to Moodle `login/token.php`. On success it loads the user with the service token and resolves their role (`student` | `instructor` | `admin`). The per-user token is currently discarded. Login is refused while the `emailverified` profile field is `'0'` (signup sets it that way). Users created directly in Moodle, without the field, can log in. Each role's home page is in `lib/roles.ts`, and `/dashboard` redirects there.
- **Data:** every Moodle call goes through `lib/moodle/client.ts` (`server-only`), using the single `MOODLE_TOKEN` for the "Dashboard API" (`dashboard_api`) service. Don't keep a second copy of Moodle data anywhere else. Calls give up after 10s (`timeoutMs` per call) and throw `MoodleUnavailableError`. The catalog and pricing reads (`getCatalog`, `getCatalogCourseBySlug`, `getPricing`) rethrow at runtime and fall back (empty catalog, default prices) only during `next build`, so an outage never blocks a deploy. A page that can't load then shows `app/error.tsx` (a cached page keeps its last good copy instead); optional strips such as the home page's featured courses catch the error and hide.
- **Catalog:** comes from Moodle courses. A course's level comes from its Moodle category (Beginner, Intermediate or Advanced); see `lib/moodle/catalog.ts`. Everything a course page states comes from Moodle or the pricing store: title, summary, level, price, the lesson outline, and the teachers (Moodle course contacts, listed on `/instructors`). `lib/course-metadata.ts` holds only display defaults: topical labels for the seeded courses and stock pictures.
  - **Outline:** the course page lists the course's sections and lesson titles from `getCourseOutline()` (`lib/moodle/contents.ts`), cached for 60s. It's built with the same `learnerSections()` and `buildLessons()` as the player, so it lists exactly the player's lessons.
  - **Hidden courses** ("Course visibility: Hide" in Moodle) are left out of the catalog and the sitemap. `getCatalogCourseBySlug()` treats them as not found, so their course page is a 404 and checkout and free enrolment refuse them. The player and the live room use `getCourseBySlugIncludingHidden()` and, as Moodle does, let only staff in. Enrolled learners see `CourseUnavailable` and keep their enrolment; anyone else gets a 404.
  - **Thumbnails:** `courseThumbnail()` turns a course's uploaded image (overview files, or the `courseimage` URL that enrolment lists return) into a path on `/api/course-image`, or null for Moodle's generated pattern. Use it everywhere a course image is shown: `next/image` refuses Moodle's own host.
- **Pricing:** a JSON blob in the hidden `pricing_config` profile field on Moodle user id 2. Admins edit it at `/dashboard/admin/pricing`. Read it with `getPricing()`, and use `coursePrice`, `tierPrice` and `isFree` from `lib/pricing.ts`. The read is cached for 30s under the `pricing` tag; saving expires the tag at once (`{ expire: 0 }`), so checkout, the editor and the cached pages all see the new prices on the next request.
- **Rendering and caching:** the root layout doesn't call `auth()`, so public pages are static or ISR: `/`, `/courses`, `/courses/[slug]` and `/pricing` refresh every 30s, `/events` every 5 minutes. A failed refresh keeps serving the last good copy. The session loads in the browser (`components/Providers.tsx`; the navbar shows a neutral placeholder until it arrives, and the session is refetched after leaving `/login`). Pages that need the user call `auth()` themselves and are dynamic. `loading.tsx` exists only behind login (`/dashboard`, `/learn/[slug]`): streaming fixes the status at 200, which would turn public 404s into soft 404s. Cache Components (`use cache`) isn't on; see PROJECT_STATUS.md.
- **Search and sharing:**
  - The root layout sets the default title and description, and `metadataBase` from `canonicalOrigin()` (`lib/site-url.ts`: `AUTH_URL`'s origin, else the brand domain). Relative URLs in page metadata become absolute URLs on the live site.
  - Each public page sets its title, description, canonical link and share preview with `pageMetadata()` (`lib/seo.ts`). A client-component page can't export metadata, so a pass-through `layout.tsx` next to it does.
  - **Share image:** a page without its own gets `DEFAULT_SHARE_IMAGE`, the picture `app/opengraph-image.tsx` generates at build time (`/opengraph-image`, from `BRAND`). `pageMetadata()` names it explicitly: Next applies the file only to the root segment, because a page's `openGraph` replaces what it would inherit.
  - Course pages take theirs from Moodle: the summary becomes the description, and the course image becomes the share image. They also carry schema.org `Course` data (`components/JsonLd.tsx`, `courseJsonLd()`); the home page carries `Organization`.
  - `app/sitemap.ts` lists the public pages and every visible course, and refreshes with the catalog. `app/robots.ts` blocks the API (except `/api/course-image`), the dashboards, the course player, live rooms and `/profile`. On a Vercel preview it blocks everything.
  - Pages in private flows (forgot and reset password, verify, payment callback) and the `/demo` preview are `noindex`.
- **Payments:**
  - `POST /api/payments/initialize` starts a Paystack transaction.
  - Paystack calls `/api/webhooks/paystack`, which checks the HMAC signature in constant time, and redirects the buyer to `/payment/callback`.
  - Both of those call `fulfillPayment()`, which checks the amount and currency against the server-side price and then enrols the buyer through `enrol_manual_enrol_users`. It is idempotent.
  - `fulfillPayment()` throws when Paystack or Moodle can't be reached, and returns `retryable: true` when an enrolment didn't finish. The webhook answers 503 in both cases, so Paystack retries (for up to 72 hours) and the replay enrols only what's missing. The callback page shows "Confirming your payment" meanwhile. An unknown reference and a refused amount are permanent (200, logged).
  - **Receipts:** on a fresh enrolment `fulfillPayment()` returns `receipt` details (it never sends mail itself). The webhook and the callback page pass them to `sendReceiptOnce()` (`lib/receipts.ts`) inside `after()`, so nobody waits on Gmail. A claim per reference (`lib/once.ts`: Upstash `SET NX`, in memory without Upstash) stops the callback and the webhook from both sending. Best effort: a failure is logged, not retried. Replies go to `CONTACT_EMAIL`.
- **Signup and verification:** `/api/auth/register` creates the Moodle user, then emails a 24h JWT link (`lib/verify-token.ts`). `/verify` sets `emailverified`. Forgot and reset password follow the same pattern.
- **Error monitoring:** Sentry, off until `NEXT_PUBLIC_SENTRY_DSN` is set at build time. Without it `next.config.ts` doesn't wrap the build and defines the DSN as `false`, so the SDK is left out of the browser bundle, and `instrumentation.ts` never loads it. With it: `instrumentation-client.ts` (browser), `sentry.server.config.ts` and `sentry.edge.config.ts`, which share `lib/monitoring.ts`: the data-collection policy (no bodies, cookies, user info or local variables), the scrubber every event, span and log passes through, and the console labelling. On the server every `console.error` becomes an issue tagged with its `[scope]` prefix; `app/error.tsx` and `app/global-error.tsx` report browser-side errors only (server ones carry a `digest` and were reported by `onRequestError`).
- **Course player:** `/learn/[slug]` shows one lesson at a time, named by `?lesson=` (none, or one that's gone, opens the first), with the lesson list beside it (a panel on phones) and previous and next.
  - **What's in it:** `learnerSections()` (`lib/moodle/contents.ts`) filters `core_course_get_contents`. The service token sees everything, so it drops what Moodle hides from students (hidden sections and activities, and activities not shown on the course page). It keeps only what the player can show: pages, files, folders, links and text-and-media areas (labels). Quizzes, assignments, forums, books, H5P and the rest are left out.
  - **Lessons:** `buildLessons()` makes each activity a lesson. A label has no title, so it's shown with the activity after it (at the end of a section, the one before). A section with only text is one lesson, under its name. A lesson's key is the activity id, or `s<section id>`.
  - **Content:** Moodle HTML goes through `rewriteAndSanitize()` (`lib/moodle/html.ts`). A page's body isn't in `core_course_get_contents`, only listed as a file (`index.html`): `getPageBody()` fetches it with the token for the lesson on screen and points its relative file names at the page's files. Files are served through `/api/course-file` and `/api/course-image`, which add the token server-side using `toTokenFileUrl()`.
  - **Progress:** "Continue where you left off" and the ticks on opened lessons are kept in the browser (`components/learn/lesson-progress.ts`), not in Moodle. They aren't completion; that needs per-user tokens.

## Conventions and security rules

- Never send `MOODLE_TOKEN` or Moodle URLs that carry a token to the browser. Build file URLs only with `toTokenFileUrl()`, which checks the origin, path and file area.
- Use redirect targets from users only after passing them through `safeRedirectPath()`. Build absolute links (in emails and payment callbacks) with `siteOrigin()` from `lib/site-url.ts`.
- Every public form or API route gets a `rateLimit()` (`lib/rate-limit.ts`), and its inputs get length limits. A form that sends email or creates accounts also gets a CAPTCHA: `<Turnstile>` (`components/Turnstile.tsx`) in the form, `verifyTurnstile()` (`lib/turnstile.ts`) in the route. Check inputs first, then the CAPTCHA, then do the work; reset the widget after every failed submit, because tokens are single-use.
- Escape user values in email HTML with the helpers in `lib/email.ts`.
- Moodle email matching is case-sensitive, so never lowercase emails before Moodle lookups.
- Moodle's web services return names escaped (`Q&amp;A`) and summaries as HTML. Show them through `htmlToText()` (`lib/text.ts`), never raw: React would escape them again.
- **Copy states only facts.** No invented ratings, learner or content counts, testimonials, company logos, team members or instructors, and no features that aren't built (certificates, recordings, downloads). Real ones can go in once the owner supplies them. A dashboard page that still shows made-up data carries `<SampleDataBanner />` (`components/dashboard/SampleDataBanner.tsx`) and stays out of the menus until it's connected; label a made-up block on a live page with `<SampleDataTag />`.
- Every call to Moodle, Paystack or another upstream service has a timeout: `AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)` for APIs, `fetchWithHeaderTimeout()` for file proxies (it limits only the wait for headers, so big files still stream). Both are in `lib/fetch-timeout.ts`. Email goes through the nodemailer transport in `lib/email.ts`, which has its own connection, greeting and socket timeouts.
- Don't read the session, cookies or headers in the root layout or in components shared by public pages: it makes every page dynamic and switches off caching. Read them in the page that needs them, or on the client with `useSession()`.
- Never fall back to default prices, an empty catalog or "not found" at runtime when Moodle fails: throw, and let the caller answer 503 or show the error page. Build-only fallbacks check `isBuildPhase()` (`lib/build-phase.ts`).
- Read the clock in Server Components with `nowMs()` / `nowSec()` from `lib/request-time.ts` (`server-only`), never `Date.now()` in render. A page that does this needs `dynamic = "force-dynamic"` or a `revalidate` window, or "now" freezes at build time.
- **Logging:** log a handled failure as `console.error('[scope] what failed:', err)`, passing the Error itself, not just its message. With Sentry on, each one is an issue tagged `scope`, grouped by the error (or by that first argument when there's no Error), so put ids and references in later arguments. Use `console.warn` or `console.log` for expected outcomes (a wrong password is not an error). Never log secrets or personal data: the scrubber is a safety net.
- **Course links:** build them with `coursePath`, `learnPath`, `lessonPath` and `livePath` (`lib/course-links.ts`), which encode the short name. Read a `[slug]` param with `slugFromParam()`: at request time Next passes it still URL-encoded, so a short name with a space would otherwise never match.
- **New public page:** export `metadata = pageMetadata({ title, description, path })` (or `generateMetadata` for data-driven pages), and add the path to `PAGES` in `app/sitemap.ts` if it should be found in search. A page in a private flow gets `noIndex: true` and stays out of the sitemap. Structured data holds only real facts: search engines treat invented ratings as spam.
- **Images:** `next/image` optimises only the local paths in `images.localPatterns` (`next.config.ts`): `/assets/**` without a query string, and `/api/course-image`. Any other local path gets a 400 and fails the page that uses it, so add a pattern first. Remote hosts would need `remotePatterns` (none are configured).
- Keep `npx eslint .` at 0 errors and 0 warnings.
- **Brand:** the name, support email, domain, currency, locale, time zone and colour live in `lib/brand.ts` (`BRAND`). Format money, numbers and dates with its `formatMoney`, `formatNumber` and `formatDate`, never a bare `toLocaleString()`: that uses the server's or the visitor's settings, so server and browser disagree (hydration errors) and dates come out in UTC on Vercel. Count "today" and "tomorrow" with `calendarDaysBetween()`. Colour with the `brand` Tailwind token (`bg-brand`, `text-brand`, `hover:bg-brand-dark`, `bg-brand-light`), never a hex; charts and email HTML read `BRAND.colors.primary`.
- Money is in `BRAND.currency` (KES). Paystack amounts are in the smallest unit (×100).
- **Secrets:** the hooks in `.githooks/` block secrets on every commit and push (`npm install` enables them via `prepare`). Never bypass them with `--no-verify`. If you get a false positive, use an inline `secret-scan:allow` marker or `.secretscanignore`.
- **Always commit:** once a change is finished and checked (typecheck, build and secret scan pass), commit it, code and docs together, without waiting to be asked. Work on a feature branch, never directly on `main`. Pushing, opening PRs and merging still need the owner's go-ahead. Use conventional commit messages (`fix(scope): …`, `feat(scope): …`, `chore(…)`, `docs(…)`).

## Commands (run in `frontend/` unless noted)

```bash
npm install                 # also enables the git hooks
npm run dev                 # http://localhost:3000 (needs .env.local; see .env.example)
npx tsc --noEmit            # typecheck
npm run lint
npm run build
npm run secret-scan         # scan all tracked files
bash ../scripts/secret-scan.test.sh   # scanner self-test (~90s on Windows)
```

Local Moodle: `cd infra/moodle && docker compose up -d && ./setup-webservices.sh`. See [infra/moodle/README.md](infra/moodle/README.md).

CI runs the commands above on every PR and push to `main`; keep them passing locally before you commit. There are no automated end-to-end tests yet (Playwright is on the Phase 1 roadmap).
