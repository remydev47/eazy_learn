import { NextRequest, NextResponse } from 'next/server'
import { moodleAPI } from '@/lib/moodle/client'
import { signResetToken } from '@/lib/verify-token'
import { sendPasswordResetEmail } from '@/lib/email'

export const dynamic = 'force-dynamic'

/**
 * Start a password reset. Always returns { ok: true } — never reveals whether an
 * email is registered (avoids account enumeration). If it matches a user, we email
 * a short-lived reset link.
 */
export async function POST(req: NextRequest) {
  let email: string | undefined
  try {
    const body = await req.json()
    email = typeof body?.email === 'string' ? body.email.trim() : undefined
  } catch {
    /* ignore */
  }
  if (!email) return NextResponse.json({ ok: true })

  try {
    const users = await moodleAPI.getUsersByField('email', [email], { revalidate: 0 })
    const user = users[0]
    if (user?.id) {
      const token = await signResetToken({ userId: user.id, email })
      const resetUrl = `${req.nextUrl.origin}/reset-password?token=${encodeURIComponent(token)}`
      await sendPasswordResetEmail(email, user.firstname || 'there', resetUrl)
    }
  } catch (err) {
    // Log but still return ok — don't leak existence or transient failures.
    console.error('[forgot-password]', err)
  }

  return NextResponse.json({ ok: true })
}
