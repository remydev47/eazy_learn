import 'server-only'

/**
 * Cloudflare Turnstile (CAPTCHA) verification for public forms.
 *
 * On only when BOTH keys are set: NEXT_PUBLIC_TURNSTILE_SITE_KEY (the browser
 * widget) and TURNSTILE_SECRET_KEY (this check). With only the secret set, the
 * widget would never render and every submission would fail, so a half-set
 * configuration is treated as off.
 *
 * When on, it fails closed: a missing, invalid or unverifiable token is refused.
 * Tokens are single-use and expire after 5 minutes (Cloudflare enforces both).
 */

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const TIMEOUT_MS = 5000
const MAX_TOKEN_LENGTH = 2048 // Cloudflare's documented maximum

export type TurnstileResult = { ok: true } | { ok: false; reason: 'missing' | 'invalid' | 'unavailable' }

let warnedOff = false

export function turnstileEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)
}

export async function verifyTurnstile(
  token: unknown,
  ip: string | undefined,
  expectedAction: string,
): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!turnstileEnabled() || !secret) {
    if (process.env.NODE_ENV === 'production' && !warnedOff) {
      warnedOff = true
      console.warn('[turnstile] keys not set: CAPTCHA is off (rate limits still apply)')
    }
    return { ok: true }
  }

  if (typeof token !== 'string' || !token || token.length > MAX_TOKEN_LENGTH) {
    return { ok: false, reason: 'missing' }
  }

  const body = new URLSearchParams({ secret, response: token })
  if (ip && ip !== 'unknown') body.set('remoteip', ip)

  try {
    const res = await fetch(SITEVERIFY, {
      method: 'POST',
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) return { ok: false, reason: 'unavailable' }
    const data = (await res.json()) as { success?: boolean; action?: string; 'error-codes'?: string[] }
    if (!data.success) return { ok: false, reason: 'invalid' }
    // A token solved for one form must not be replayed against another.
    if (data.action && data.action !== expectedAction) return { ok: false, reason: 'invalid' }
    return { ok: true }
  } catch (err) {
    console.error('[turnstile] siteverify failed:', err)
    return { ok: false, reason: 'unavailable' }
  }
}

/** HTTP status and user-facing message for a failed check. */
export function turnstileFailure(reason: 'missing' | 'invalid' | 'unavailable'): { status: number; error: string } {
  return reason === 'unavailable'
    ? { status: 503, error: "We couldn't run the security check. Please try again in a moment." }
    : { status: 400, error: 'Please complete the security check and try again.' }
}
