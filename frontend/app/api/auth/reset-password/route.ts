import { NextRequest, NextResponse } from 'next/server'
import { moodleAPI, MoodleAPIError } from '@/lib/moodle/client'
import { verifyResetToken } from '@/lib/verify-token'

export const dynamic = 'force-dynamic'

/** Complete a password reset: verify the token, then set the new Moodle password. */
export async function POST(req: NextRequest) {
  let token: string | undefined
  let password: string | undefined
  try {
    const body = await req.json()
    token = typeof body?.token === 'string' ? body.token : undefined
    password = typeof body?.password === 'string' ? body.password : undefined
  } catch {
    /* ignore */
  }

  if (!token || !password) {
    return NextResponse.json({ error: 'missing_fields' }, { status: 400 })
  }
  if (password.length < 8) {
    return NextResponse.json({ error: 'weak_password' }, { status: 400 })
  }

  const payload = await verifyResetToken(token)
  if (!payload) {
    return NextResponse.json({ error: 'invalid_or_expired' }, { status: 400 })
  }

  try {
    await moodleAPI.setUserPassword(payload.userId, password)
    return NextResponse.json({ ok: true })
  } catch (err) {
    // Moodle rejects passwords that fail its policy (length, digits, symbols, etc.).
    const msg = err instanceof MoodleAPIError ? err.message : 'reset_failed'
    console.error('[reset-password]', err)
    return NextResponse.json({ error: 'policy', message: msg }, { status: 400 })
  }
}
