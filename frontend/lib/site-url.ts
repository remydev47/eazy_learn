import 'server-only'
import { BRAND } from './brand'

/** AUTH_URL's origin, or null when it's unset or invalid. */
function configuredOrigin(): string | null {
  const configured = process.env.AUTH_URL
  if (!configured) return null
  try {
    return new URL(configured).origin
  } catch {
    console.error('[site-url] AUTH_URL is not a valid URL:', configured)
    return null
  }
}

/**
 * Public origin for links we send out (verification/reset emails, Paystack callback).
 * Prefers the configured AUTH_URL so a forged Host header can't make us email a
 * password-reset link that points at someone else's domain. Falls back to the
 * request origin for local dev, where AUTH_URL may be unset.
 */
export function siteOrigin(requestOrigin: string): string {
  return configuredOrigin() ?? requestOrigin
}

/**
 * The origin search engines should see: canonical links, share previews, the sitemap
 * and structured data. AUTH_URL's origin (set in production), else the brand domain,
 * so a preview deployment without AUTH_URL still points search engines at the live site.
 */
export function canonicalOrigin(): string {
  return configuredOrigin() ?? `https://${BRAND.domain}`
}
