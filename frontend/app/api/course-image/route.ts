import { NextRequest, NextResponse } from 'next/server'
import { toTokenFileUrl } from '@/lib/moodle/files'
import { fetchWithHeaderTimeout, isTimeoutError } from '@/lib/fetch-timeout'

export const dynamic = 'force-dynamic'

/**
 * PUBLIC proxy for course card thumbnails (Moodle course "overview" images).
 *
 * Unlike /api/course-file (which is login-gated for private content), catalog
 * thumbnails must load for logged-out visitors. To keep this safe it only accepts
 * `pluginfile.php/<ctx>/course/overviewfiles/...` URLs on our own Moodle origin
 * (validated by toTokenFileUrl), so it can't be used to pull private content files
 * or to send the token to another host. It also refuses anything that isn't an image.
 */
export async function GET(req: NextRequest) {
  const target = toTokenFileUrl(req.nextUrl.searchParams.get('url'), {
    component: 'course',
    filearea: 'overviewfiles',
  })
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

  const contentType = res.headers.get('Content-Type') ?? ''
  if (!contentType.startsWith('image/')) return new NextResponse('Forbidden', { status: 403 })

  const headers = new Headers()
  headers.set('Content-Type', contentType)
  // Public marketing image — safe to cache on the CDN/browser.
  headers.set('Cache-Control', 'public, max-age=3600, s-maxage=86400')
  return new NextResponse(res.body, { status: 200, headers })
}
