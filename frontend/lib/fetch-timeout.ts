import 'server-only'

/**
 * Timeouts for calls to Moodle and other upstream services.
 *
 * Without them, a hung Moodle holds every page and API route open until the
 * hosting platform kills the function, and users see a blank screen.
 */

/** Default wait for Moodle or Paystack before giving up. Normal calls take well under 1s. */
export const UPSTREAM_TIMEOUT_MS = 10_000

/** True for an error thrown because a timeout or abort signal fired. */
export function isTimeoutError(err: unknown): boolean {
  return err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')
}

/**
 * fetch() that gives up if the upstream hasn't *started* responding within `ms`.
 * Only the wait for the response headers is limited; the body may keep streaming,
 * so large files aren't cut off. Use this for file proxies. For JSON APIs, pass
 * `signal: AbortSignal.timeout(ms)` instead, which also limits reading the body.
 */
export async function fetchWithHeaderTimeout(
  input: string | URL,
  init: RequestInit = {},
  ms: number = UPSTREAM_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(
    () => controller.abort(new DOMException(`No response within ${ms} ms`, 'TimeoutError')),
    ms,
  )
  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}
