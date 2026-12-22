import 'server-only'

/**
 * The current time, for Server Components and route handlers.
 *
 * React's purity rule bans reading the clock during render because client
 * components re-render and must give the same output each time. A Server
 * Component renders once per request (or once per revalidation), so the clock
 * is a request-time input, like a cookie. `server-only` keeps this helper out
 * of client components, where the rule's concern is real.
 *
 * A page that uses it must not be fully static: give it `dynamic =
 * "force-dynamic"` or a `revalidate` window, or "now" freezes at build time.
 */
export function nowMs(): number {
  return Date.now()
}

/** Current Unix time in seconds (Moodle's timestamp unit). */
export function nowSec(): number {
  return Math.floor(Date.now() / 1000)
}
