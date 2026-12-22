import 'server-only'

/**
 * Public origin for links we send out (verification/reset emails, Paystack callback).
 * Prefers the configured AUTH_URL so a forged Host header can't make us email a
 * password-reset link that points at someone else's domain. Falls back to the
 * request origin for local dev, where AUTH_URL may be unset.
 */
export function siteOrigin(requestOrigin: string): string {
  const configured = process.env.AUTH_URL
  if (configured) {
    try {
      return new URL(configured).origin
    } catch {
      console.error('[site-url] AUTH_URL is not a valid URL:', configured)
    }
  }
  return requestOrigin
}
