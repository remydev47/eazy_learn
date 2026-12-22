import 'server-only'
import { moodleAPI } from './moodle/client'
import type { Level } from './courses'
import { isBuildPhase } from './build-phase'

// Pricing lives in Moodle (a hidden custom profile field on the admin user) so the
// Admin → Pricing page can edit it and it persists. DEFAULT_PRICING applies only while
// the field is still empty (a fresh install), or during a build when Moodle is down.
const STORE_USER_ID = 2 // Moodle admin user holds the site pricing config
const FIELD = 'pricing_config'
/** Cache tag on the pricing read. Saving prices expires it, which also expires every
 *  cached page that shows a price (catalog, pricing, home). */
export const PRICING_TAG = 'pricing'

export interface PricingConfig {
  perCourse: Record<Level, number>
  tier: Record<Level, number>
  free: string[] // course slugs that are free
}

export const DEFAULT_PRICING: PricingConfig = {
  perCourse: { Beginner: 1000, Intermediate: 2000, Advanced: 3000 },
  tier: { Beginner: 3000, Intermediate: 7000, Advanced: 10000 },
  free: ['intro-web-development', 'intro-linux-servers', 'intro-aws'],
}

function merge(raw: Partial<PricingConfig> | null): PricingConfig {
  if (!raw) return DEFAULT_PRICING
  return {
    perCourse: { ...DEFAULT_PRICING.perCourse, ...(raw.perCourse ?? {}) },
    tier: { ...DEFAULT_PRICING.tier, ...(raw.tier ?? {}) },
    free: Array.isArray(raw.free) ? raw.free : DEFAULT_PRICING.free,
  }
}

/**
 * Read the current pricing config from Moodle.
 *
 * Throws if Moodle can't be read (except during a build). Falling back to the defaults
 * at runtime would let checkout charge, the free-enrol route grant, and the admin
 * editor overwrite, prices that aren't the real ones.
 */
export async function getPricing(): Promise<PricingConfig> {
  let raw: string | undefined
  try {
    const users = await moodleAPI.getUsersByField('id', [String(STORE_USER_ID)], { revalidate: 30, tags: [PRICING_TAG] })
    raw = users[0]?.customfields?.find((f) => f.type === FIELD || f.shortname === FIELD)?.value
  } catch (err) {
    if (!isBuildPhase()) throw err
    console.error('[pricing] read failed during build, using defaults:', err)
    return DEFAULT_PRICING
  }
  // An empty field means pricing was never saved (fresh install): defaults are correct.
  // A corrupt value throws (JSON.parse) rather than silently pricing at defaults.
  return raw ? merge(JSON.parse(raw)) : DEFAULT_PRICING
}

/** Persist a new pricing config to Moodle. */
export async function savePricing(config: PricingConfig): Promise<void> {
  await moodleAPI.setUserCustomField(STORE_USER_ID, FIELD, JSON.stringify(config))
}

export const coursePrice = (p: PricingConfig, level: Level) => p.perCourse[level] ?? 0
export const tierPrice = (p: PricingConfig, level: Level) => p.tier[level] ?? 0
export const isFree = (p: PricingConfig, slug: string) => p.free.includes(slug)
