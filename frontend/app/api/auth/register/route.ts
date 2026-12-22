import { NextRequest, NextResponse } from 'next/server'
import { moodleAPI, MoodleAPIError } from '@/lib/moodle/client'
import { signVerifyToken } from '@/lib/verify-token'
import { sendVerificationEmail } from '@/lib/email'
import { rateLimit, clientIp } from '@/lib/rate-limit'
import { siteOrigin } from '@/lib/site-url'
import { verifyTurnstile, turnstileFailure } from '@/lib/turnstile'

export const dynamic = 'force-dynamic'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NAME_MAX = 100

/**
 * Headless signup: creates a Moodle user via the API (confirmed, manual auth) so the
 * student never touches Moodle's UI. The email doubles as the username. After this
 * succeeds the client signs them in via NextAuth and lands on /dashboard/student.
 */
export async function POST(req: NextRequest) {
  // Each signup sends an email from our account — throttle to stop it being used as a spam relay.
  const limit = await rateLimit('register-ip', clientIp(req.headers), 5, 60 * 60)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many sign-up attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } },
    )
  }

  let body: { firstname?: string; lastname?: string; email?: string; password?: string; turnstileToken?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  }

  const firstname = body.firstname?.trim()
  const lastname = body.lastname?.trim()
  const email = body.email?.trim().toLowerCase()
  const password = body.password ?? ''

  if (!firstname || !lastname || !email || !EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ error: 'Please provide your name and a valid email.' }, { status: 400 })
  }
  if (firstname.length > NAME_MAX || lastname.length > NAME_MAX || /[<>]/.test(firstname + lastname)) {
    return NextResponse.json({ error: 'Please enter a real first and last name.' }, { status: 400 })
  }
  if (password.length < 8 || password.length > 128) {
    return NextResponse.json({ error: 'Password must be 8–128 characters.' }, { status: 400 })
  }

  // CAPTCHA after the cheap checks, before any Moodle call or email.
  const captcha = await verifyTurnstile(body.turnstileToken, clientIp(req.headers), 'signup')
  if (!captcha.ok) {
    const { status, error } = turnstileFailure(captcha.reason)
    return NextResponse.json({ error }, { status })
  }

  // Reject duplicates up front for a friendly message (Moodle would also reject).
  try {
    const existing = await moodleAPI.getUsersByField('email', [email])
    if (existing.length) {
      return NextResponse.json({ error: 'An account with that email already exists. Try logging in.' }, { status: 409 })
    }
  } catch {
    /* non-fatal — fall through to create, which will also enforce uniqueness */
  }

  try {
    const [created] = await moodleAPI.createUser({
      username: email, // email-as-username (extendedusernamechars enabled in Moodle)
      password,
      firstname,
      lastname,
      email,
    })

    // Mark unverified, then email a verification link. Login is blocked until verified.
    await moodleAPI.setUserCustomField(created.id, 'emailverified', '0')
    const token = await signVerifyToken({ userId: created.id, email })
    const origin = siteOrigin(req.nextUrl.origin)
    try {
      await sendVerificationEmail(email, firstname, `${origin}/verify?token=${token}`)
    } catch (mailErr) {
      console.error('[auth/register] verification email failed:', mailErr)
      // Account exists but email failed — surface so they can retry / contact support.
      return NextResponse.json(
        { ok: true, needsVerification: true, emailWarning: true, username: created.username },
      )
    }

    return NextResponse.json({ ok: true, needsVerification: true, username: created.username })
  } catch (err) {
    if (err instanceof MoodleAPIError) {
      // Surface Moodle's password-policy / duplicate messages to the user.
      const msg = /password/i.test(err.message)
        ? 'Password is too weak — use 8+ characters with a mix of letters, numbers, and a symbol.'
        : /exist|already/i.test(err.message)
          ? 'An account with that email already exists. Try logging in.'
          : 'Could not create your account. Please try again.'
      return NextResponse.json({ error: msg }, { status: 400 })
    }
    console.error('[auth/register]', err)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
