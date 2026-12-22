import 'server-only'

/**
 * `claimOnce(key, ttlSec)` answers true for the first caller only, so a side effect
 * runs once even when two requests race (the payment callback and the webhook
 * fulfil the same payment at the same moment).
 *
 * - With UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN set, the claim is shared
 *   across every server instance (Redis `SET key 1 NX EX ttl`).
 * - Without them, or if Redis doesn't answer, it falls back to memory per server
 *   instance: a race between two instances can then run the effect twice.
 */

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN

const memory = new Map<string, number>() // key → expiry (ms)

function memoryClaim(key: string, ttlSec: number): boolean {
  const now = Date.now()
  if (memory.size > 10_000) {
    for (const [k, exp] of memory) if (exp <= now) memory.delete(k)
  }
  const exp = memory.get(key)
  if (exp && exp > now) return false
  memory.set(key, now + ttlSec * 1000)
  return true
}

async function redisClaim(key: string, ttlSec: number): Promise<boolean | null> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null
  try {
    const res = await fetch(UPSTASH_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(['SET', key, '1', 'NX', 'EX', String(ttlSec)]),
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { result?: string | null }
    return data.result === 'OK'
  } catch {
    return null
  }
}

export async function claimOnce(key: string, ttlSec: number): Promise<boolean> {
  return (await redisClaim(`once:${key}`, ttlSec)) ?? memoryClaim(`once:${key}`, ttlSec)
}
