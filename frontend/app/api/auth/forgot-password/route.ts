import { NextRequest, NextResponse } from 'next/server'
import { moodleAPI } from '@/lib/moodle/client'
import { signResetToken } from '@/lib/verify-token'
import { sendPasswordResetEmail } from '@/lib/email'
import { rateLimit, clientIp } from '@/lib/rate-limit'
import { siteOrigin } from '@/lib/site-url'
import { verifyTurnstile, turnstileFailure } from '@/lib/turnstile'

export const dynamic = 'force-dynamic'

/**
 * Start a password reset. Always returns { ok: true } — never reveals whether an
 * email is registered (avoids account enumeration). If it matches a user, we email
 * a short-lived reset link.
 */
export async function POST(req: NextRequest) {
  let email: string | undefined
  let turnstileToken: unknown
  try {
    const body = await req.json()
    turnstileToken = body?.turnstileToken
    // Keep the case as typed: older Moodle accounts may store mixed-case emails.
    email = typeof body?.email === 'string' ? body.email.trim() : undefined
  } catch {
    /* ignore */
  }
  if (!email || email.length > 254) return NextResponse.json({ ok: true })

  // Throttle per IP and per address so this can't be used to flood an inbox.
  // Over the limit we still answer ok (no enumeration) but send nothing.
  const ip = clientIp(req.headers)
  const byIp = await rateLimit('forgot-ip', ip, 10, 60 * 60)
  if (!byIp.ok) return NextResponse.json({ ok: true })

  // CAPTCHA before the per-address limit, so bots can't use up someone's 3 resets an hour.
  // A failed check is safe to report: it says nothing about whether the account exists.
  const captcha = await verifyTurnstile(turnstileToken, ip, 'forgot-password')
  if (!captcha.ok) {
    const { status, error } = turnstileFailure(captcha.reason)
    return NextResponse.json({ error }, { status })
  }

  const byEmail = await rateLimit('forgot-email', email, 3, 60 * 60)
  if (!byEmail.ok) return NextResponse.json({ ok: true })

  try {
    const users = await moodleAPI.getUsersByField('email', [email], { revalidate: 0 })
    const user = users[0]
    if (user?.id) {
      const token = await signResetToken({ userId: user.id, email })
      const resetUrl = `${siteOrigin(req.nextUrl.origin)}/reset-password?token=${encodeURIComponent(token)}`
      await sendPasswordResetEmail(email, user.firstname || 'there', resetUrl)
    }
  } catch (err) {
    // Log but still return ok — don't leak existence or transient failures.
    console.error('[forgot-password]', err)
  }

  return NextResponse.json({ ok: true })
}
