import 'server-only'

const MOODLE_URL = process.env.MOODLE_URL ?? ''
const MOODLE_TOKEN = process.env.MOODLE_TOKEN ?? ''

function moodleBase(): { origin: string; path: string } | null {
  try {
    const u = new URL(MOODLE_URL)
    // Moodle may live under a sub-path (e.g. https://example.com/moodle).
    return { origin: u.origin, path: u.pathname.replace(/\/+$/, '') }
  } catch {
    return null
  }
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Validate a Moodle file URL and return the token-authenticated download URL, or null.
 *
 * The URL must be on OUR Moodle origin (exact scheme + host + port, compared after
 * parsing — a string-prefix check lets `https://lms.example.com.attacker.net` through)
 * and must point at `pluginfile.php/<contextid>/...`. Only then is the web-service
 * token attached, so the token can never be sent to another host.
 *
 * Pass `component`/`filearea` to restrict further, e.g. course overview images only.
 */
export function toTokenFileUrl(
  raw: string | null | undefined,
  restrict: { component?: string; filearea?: string } = {},
): URL | null {
  if (!raw) return null
  const base = moodleBase()
  if (!base) return null

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.origin !== base.origin || url.username || url.password) return null

  // pathname is already normalised by the URL parser (no `..` segments survive).
  const tail =
    restrict.component && restrict.filearea
      ? `${escapeRe(restrict.component)}/${escapeRe(restrict.filearea)}/`
      : ''
  const re = new RegExp(`^${escapeRe(base.path)}/(webservice/)?pluginfile\\.php/\\d+/${tail}`)
  const match = url.pathname.match(re)
  if (!match) return null

  // Token-authenticated files are served from /webservice/pluginfile.php.
  if (!match[1]) {
    url.pathname = url.pathname.replace(`${base.path}/pluginfile.php/`, `${base.path}/webservice/pluginfile.php/`)
  }
  url.searchParams.set('token', MOODLE_TOKEN)
  return url
}
