/**
 * Error monitoring (Sentry): what the browser, server and edge configs share.
 * The configs are instrumentation-client.ts, sentry.server.config.ts and
 * sentry.edge.config.ts.
 *
 * Off until NEXT_PUBLIC_SENTRY_DSN is set. Without it nothing initialises,
 * next.config doesn't wrap the build, and the browser bundle leaves the SDK out.
 *
 * DATA_COLLECTION switches off what the SDK would otherwise collect by default:
 * request and response bodies (logins and signups carry passwords), cookies,
 * most headers, user details and local variables in stack frames.
 *
 * Everything sent to Sentry also passes through a scrubber. Sentry records URLs
 * in breadcrumbs and spans, and some of ours carry secrets: Moodle tokens travel
 * in query strings (`wstoken=` in lib/moodle/auth.ts, `token=` on file URLs),
 * and the verify and reset links carry JWTs. The scrubber blanks those, the
 * values of the server's own secrets, Paystack secret keys and email addresses.
 * It keeps only a few request headers and drops request bodies, cookies and IPs.
 *
 * Isomorphic: no `server-only`, because the browser config uses it too.
 */
import type { ExhaustiveDataCollection } from '@sentry/nextjs'

/** Share of requests traced: all of them locally, 10% in production. */
export const TRACES_SAMPLE_RATE = process.env.NODE_ENV === 'production' ? 0.1 : 1

const FILTERED = '[Filtered]'

const PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  // Moodle web-service and file tokens in URLs (wstoken=…, token=…), plain or URL-encoded.
  [/\b((?:ws)?token(?:=|%3D))[^&#\s"'\\]+/gi, `$1${FILTERED}`],
  // JWTs: email-verification and password-reset links.
  [/\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]+/g, FILTERED],
  // Paystack secret keys.
  [/\bsk_(?:live|test)_[0-9A-Za-z]+/g, FILTERED],
  // Email addresses (learners' usernames are their emails).
  [/[\w.%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, '[email]'],
]

/** Request headers worth sending; the rest (cookies, auth, forwarded IPs) are dropped. */
const HEADERS = ['host', 'user-agent', 'referer', 'accept-language', 'content-type', 'content-length', 'x-vercel-id']
const KEEP_HEADERS = new Set(HEADERS)

/**
 * What the SDK may collect, for all three configs. Every key is listed
 * (`satisfies ExhaustiveDataCollection`), so an SDK update that adds a new kind
 * of data fails the typecheck until someone decides on it here.
 */
export const DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: { allow: HEADERS }, response: false },
  httpBodies: [],
  urlQueryParams: { deny: ['token', 'wstoken'] },
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  // Local variables can hold passwords and tokens.
  stackFrameVariables: false,
  // Source lines around each stack frame: our code, no user data.
  frameContextLines: 5,
} satisfies ExhaustiveDataCollection

/** Attribute and field names that hold a client IP address. */
const IP_KEY = /(^|[._-])(ip|ip_address|client_ip|client\.address|remote_addr|x-forwarded-for|x-real-ip)$/i

type Scrubbable = {
  request?: { data?: unknown; cookies?: unknown; headers?: Record<string, unknown> }
  user?: Record<string, unknown>
}

/**
 * Builds the before-send hooks. Pass the server's secret values (unset ones are
 * skipped) so they're blanked wherever they show up; the browser passes none.
 */
export function createScrubber(secrets: ReadonlyArray<string | undefined> = []) {
  const needles = secrets.filter((s): s is string => typeof s === 'string' && s.length >= 8)

  const text = (s: string): string => {
    for (const n of needles) if (s.includes(n)) s = s.split(n).join(FILTERED)
    for (const [re, to] of PATTERNS) s = s.replace(re, to)
    return s
  }

  // Rewrites every string in place. Skips the SDK's internal metadata (scopes,
  // live request objects, not sent) and anything already visited, since that
  // metadata can hold cycles.
  const walk = (v: unknown, seen: WeakSet<object>): unknown => {
    if (typeof v === 'string') return text(v)
    if (v === null || typeof v !== 'object' || seen.has(v)) return v
    seen.add(v)
    const o = v as Record<string, unknown>
    for (const k of Object.keys(o)) {
      if (k === 'sdkProcessingMetadata') continue
      if (IP_KEY.test(k)) { delete o[k]; continue }
      o[k] = walk(o[k], seen)
    }
    return v
  }

  return {
    /** For `beforeSend` (errors and messages). Drops the event if scrubbing fails. */
    event<T extends object>(event: T): T | null {
      try {
        const e = event as Scrubbable
        if (e.request) {
          delete e.request.data
          delete e.request.cookies
          if (e.request.headers) {
            e.request.headers = Object.fromEntries(
              Object.entries(e.request.headers).filter(([k]) => KEEP_HEADERS.has(k.toLowerCase())),
            )
          }
        }
        return walk(event, new WeakSet()) as T
      } catch {
        return null
      }
    },
    /** For `beforeSendSpan`. A span can't be dropped, so on failure it goes without attributes. */
    span<T extends { attributes?: unknown }>(span: T): T {
      try {
        return walk(span, new WeakSet()) as T
      } catch {
        return { ...span, attributes: {} }
      }
    },
    /** For `beforeSendLog`. Drops the log if scrubbing fails. */
    log<T extends object>(log: T): T | null {
      try {
        return walk(log, new WeakSet()) as T
      } catch {
        return null
      }
    },
  }
}

/**
 * For events the server makes from console.error('[scope] what failed:', …):
 * tags the scope (`scope:webhook`) so issues can be filtered and alerted on,
 * and groups message-only ones (no Error object) by that first argument, so a
 * payment reference or id in a later argument doesn't open a new issue each time.
 */
export function labelConsoleEvent<T extends object>(event: T): T {
  const e = event as {
    logger?: string
    exception?: unknown
    extra?: { arguments?: unknown }
    tags?: Record<string, unknown>
    fingerprint?: string[]
  }
  if (e.logger !== 'console' || !Array.isArray(e.extra?.arguments)) return event
  const first = e.extra.arguments[0]
  if (typeof first !== 'string') return event
  const label = first.replace(/\u001b\[[0-9;]*m/g, '').trim().slice(0, 200) // drop terminal colour codes
  const scope = /^\[([\w/-]+)\]/.exec(label)?.[1]
  if (scope) e.tags = { ...e.tags, scope }
  if (!e.exception && label) e.fingerprint = ['console', label]
  return event
}

/**
 * Reports an error that an error boundary (app/error.tsx, app/global-error.tsx)
 * caught in the browser. Errors from the server carry a `digest` and were
 * already reported there by `onRequestError`, so they're skipped. Loads the SDK
 * lazily: it's already in memory when monitoring is on, and gone from the
 * bundle when it's off.
 */
export function reportBoundaryError(error: unknown): void {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return
  if (typeof error === 'object' && error !== null && 'digest' in error && error.digest) return
  void import('@sentry/nextjs').then((Sentry) => Sentry.captureException(error)).catch(() => {})
}
