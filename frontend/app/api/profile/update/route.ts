import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { moodleAPI, MoodleAPIError } from '@/lib/moodle/client'

export const dynamic = 'force-dynamic'

/** Update the signed-in user's own profile: name and/or password. */
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.moodleId) {
    return NextResponse.json({ error: 'not_authenticated' }, { status: 401 })
  }
  const userId = session.user.moodleId

  let firstname: string | undefined
  let lastname: string | undefined
  let password: string | undefined
  try {
    const body = await req.json()
    firstname = typeof body?.firstname === 'string' ? body.firstname.trim() : undefined
    lastname = typeof body?.lastname === 'string' ? body.lastname.trim() : undefined
    password = typeof body?.password === 'string' ? body.password : undefined
  } catch {
    /* ignore */
  }

  try {
    if (firstname && lastname) {
      await moodleAPI.updateUserName(userId, firstname, lastname)
    }
    if (password) {
      if (password.length < 8) {
        return NextResponse.json({ error: 'weak_password' }, { status: 400 })
      }
      await moodleAPI.setUserPassword(userId, password)
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    const msg = err instanceof MoodleAPIError ? err.message : 'update_failed'
    console.error('[profile/update]', err)
    return NextResponse.json({ error: 'policy', message: msg }, { status: 400 })
  }
}
