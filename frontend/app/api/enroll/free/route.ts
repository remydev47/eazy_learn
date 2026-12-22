import { NextRequest, NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { auth } from '@/lib/auth'
import { getCatalogCourseBySlug } from '@/lib/moodle/catalog'
import { getPricing, isFree } from '@/lib/pricing'
import { moodleAPI } from '@/lib/moodle/client'

export const dynamic = 'force-dynamic'

/** Enrol the logged-in user in a FREE course directly (no payment). */
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.moodleId) {
    return NextResponse.json({ error: 'not_authenticated' }, { status: 401 })
  }

  let slug: string | undefined
  try {
    const body = await req.json()
    slug = typeof body?.slug === 'string' ? body.slug : undefined
  } catch {
    /* ignore */
  }
  if (!slug) return NextResponse.json({ error: 'not_a_free_course' }, { status: 400 })

  // Read the real free list; an outage must not fall back to defaults and grant access.
  let pricing, course
  try {
    pricing = await getPricing()
    if (!isFree(pricing, slug)) {
      return NextResponse.json({ error: 'not_a_free_course' }, { status: 400 })
    }
    course = await getCatalogCourseBySlug(slug)
  } catch (err) {
    console.error('[enroll/free] Moodle unavailable:', err)
    return NextResponse.json({ error: 'temporarily_unavailable' }, { status: 503 })
  }
  if (!course?.moodleId) return NextResponse.json({ error: 'course_not_found' }, { status: 404 })

  try {
    await moodleAPI.enrolUser(session.user.moodleId, course.moodleId)
    // Invalidate the student's cached course list so the dashboard reflects it at once.
    revalidateTag(`user:${session.user.moodleId}:courses`, 'max')
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[enroll/free]', err)
    return NextResponse.json({ error: 'enrol_failed' }, { status: 502 })
  }
}
