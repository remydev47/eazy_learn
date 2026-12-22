import { NextRequest, NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { auth } from '@/lib/auth'
import { getPricing, savePricing, DEFAULT_PRICING, PRICING_TAG, type PricingConfig } from '@/lib/pricing'
import type { Level } from '@/lib/courses'

export const dynamic = 'force-dynamic'

async function requireAdmin() {
  const session = await auth()
  return session?.user?.role === 'admin'
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  try {
    return NextResponse.json(await getPricing())
  } catch (err) {
    // Never send defaults: the editor would show them as real and could save over the real prices.
    console.error('[admin/pricing] read failed:', err)
    return NextResponse.json({ error: 'pricing_unavailable' }, { status: 503 })
  }
}

const LEVELS: Level[] = ['Beginner', 'Intermediate', 'Advanced']
const num = (v: unknown) => Math.max(0, Math.round(Number(v) || 0))

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

  let body: Partial<PricingConfig>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  }

  // Sanitise into a clean config (never trust raw client input).
  const config: PricingConfig = {
    perCourse: { ...DEFAULT_PRICING.perCourse },
    tier: { ...DEFAULT_PRICING.tier },
    free: Array.isArray(body.free) ? body.free.filter((s): s is string => typeof s === 'string') : DEFAULT_PRICING.free,
  }
  for (const l of LEVELS) {
    if (body.perCourse && body.perCourse[l] != null) config.perCourse[l] = num(body.perCourse[l])
    if (body.tier && body.tier[l] != null) config.tier[l] = num(body.tier[l])
  }

  try {
    await savePricing(config)
    // Expire at once (no stale window): checkout, the editor and the cached pages that
    // show prices must all read the new prices on their next request.
    revalidateTag(PRICING_TAG, { expire: 0 })
    return NextResponse.json({ ok: true, config })
  } catch (err) {
    console.error('[admin/pricing] save failed:', err)
    return NextResponse.json({ error: 'save_failed' }, { status: 502 })
  }
}
