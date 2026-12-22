import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { toTokenFileUrl } from '@/lib/moodle/files'
import { fetchWithHeaderTimeout, isTimeoutError } from '@/lib/fetch-timeout'

export const dynamic = 'force-dynamic'

/**
 * Streams a Moodle file to a logged-in user with the web-service token added
 * server-side (the token is never exposed to the browser). Only proxies
 * pluginfile.php URLs on our own Moodle origin (validated by toTokenFileUrl).
 *
 * TODO(phase 1): this still doesn't check that the user is enrolled in the course
 * the file belongs to. Fetching with the learner's own Moodle token fixes that.
 */
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return new NextResponse('Unauthorized', { status: 401 })

  const target = toTokenFileUrl(req.nextUrl.searchParams.get('url'))
  if (!target) return new NextResponse('Bad request', { status: 400 })

  // redirect: 'manual' — never follow a redirect anywhere with the token attached.
  // The timeout limits only the wait for Moodle to start answering; the file itself
  // can take as long as it needs to stream.
  let res: Response
  try {
    res = await fetchWithHeaderTimeout(target, { cache: 'no-store', redirect: 'manual' })
  } catch (err) {
    if (isTimeoutError(err)) return new NextResponse('Gateway timeout', { status: 504 })
    return new NextResponse('Bad gateway', { status: 502 })
  }
  if (!res.ok) return new NextResponse('Not found', { status: 404 })

  const headers = new Headers()
  headers.set('Content-Type', res.headers.get('Content-Type') ?? 'application/octet-stream')
  // Inline display (not forced download).
  headers.set('Content-Disposition', 'inline')
  headers.set('Cache-Control', 'private, max-age=300')
  return new NextResponse(res.body, { status: 200, headers })
}
