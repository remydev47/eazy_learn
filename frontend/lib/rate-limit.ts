import 'server-only'

/**
 * Fixed-window rate limiter for abuse-prone endpoints (login, signup, password reset,
 * contact).
 *
 * - With UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN set, counts are shared
 *   across every server instance (the reliable mode for Vercel).
 * - Without them it falls back to an in-memory counter per server instance. That
 *   still stops a burst from one client hitting a warm instance, but a determined
 *   attacker spread across instances can exceed it — configure Upstash in production.
 *
 * Fails open: if Redis is unreachable we fall back to memory rather than locking
 * everyone out.
 */

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN

export interface RateLimitResult {
  ok: boolean
  /** Seconds until the current window resets. */
  retryAfter: number
}

const memory = new Map<string, { count: number; expiresAt: number }>()

function memoryHit(key: string, windowSec: number): number {
  const now = Date.now()
  if (memory.size > 10_000) {
    for (const [k, v] of memory) if (v.expiresAt <= now) memory.delete(k)
  }
  const entry = memory.get(key)
  if (!entry || entry.expiresAt <= now) {
    memory.set(key, { count: 1, expiresAt: now + windowSec * 1000 })
    return 1
  }
  entry.count += 1
  return entry.count
}

async function redisHit(key: string, windowSec: number): Promise<number | null> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null
  try {
    const res = await fetch(`${UPSTASH_URL}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([
        ['INCR', key],
        // The key already embeds the window number, so refreshing the TTL is harmless.
        ['EXPIRE', key, String(windowSec)],
      ]),
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    })
    if (!res.ok) return null
    const data = (await res.json()) as Array<{ result?: number }>
    return typeof data[0]?.result === 'number' ? data[0].result : null
  } catch {
    return null
  }
}

/** Count one hit against `name:id` and report whether it is within `limit` per `windowSec`. */
export async function rateLimit(
  name: string,
  id: string,
  limit: number,
  windowSec: number,
): Promise<RateLimitResult> {
  const nowSec = Math.floor(Date.now() / 1000)
  const window = Math.floor(nowSec / windowSec)
  const key = `rl:${name}:${id.toLowerCase()}:${window}`
  const count = (await redisHit(key, windowSec)) ?? memoryHit(key, windowSec)
  return { ok: count <= limit, retryAfter: windowSec - (nowSec % windowSec) }
}

/** Best-effort client IP. On Vercel, x-forwarded-for is set by the platform. */
export function clientIp(headers: Headers): string {
  return (
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip') ||
    'unknown'
  )
}
