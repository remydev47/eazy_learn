/**
 * Turn an untrusted redirect target (e.g. ?callbackUrl=) into a same-site path, or null.
 *
 * Accepts relative paths ("/learn/x") and absolute URLs on one of `allowedHosts`
 * (NextAuth passes the full URL, e.g. "https://kodeclass.com/learn/x"). Rejects
 * other hosts, protocol-relative "//evil.com", "/\evil.com", javascript: URLs, and
 * the login page itself (to avoid bouncing back to it).
 */
export function safeRedirectPath(
  target: string | null | undefined,
  allowedHosts: Array<string | null | undefined>,
): string | null {
  if (!target) return null
  const hosts = allowedHosts.filter((h): h is string => !!h).map((h) => h.toLowerCase())
  if (hosts.length === 0) return null

  let url: URL
  try {
    // Resolve against a known host: a relative path stays on it, anything that
    // names another host ("//evil.com", "/\evil.com") moves off it.
    url = new URL(target, `https://${hosts[0]}`)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (!hosts.includes(url.host.toLowerCase())) return null
  if (url.pathname === '/login' || url.pathname.startsWith('/login/')) return null
  return url.pathname + url.search + url.hash
}
