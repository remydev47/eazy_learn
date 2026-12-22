import 'server-only'
import { verifyTransaction, PaystackNotFoundError, type PaystackVerifyResult } from './paystack'
import { moodleAPI } from './moodle/client'
import { courseLevel, getCatalog } from './moodle/catalog'
import { htmlToText } from './text'
import { getTierById } from './tiers'
import { getPricing, coursePrice, tierPrice } from './pricing'
import { siteOrigin } from './site-url'
import { BRAND } from './brand'
import type { PaymentReceipt } from './email'

/**
 * The amount Paystack actually charged must cover the CURRENT server-side price.
 * Never trust `metadata` alone: anyone holding the (public-by-design) Paystack public
 * key can open a transaction on our account with any amount and any metadata.
 * Returns a failure reason, or null when the payment covers the price.
 *
 * Known gap until orders are stored (phase 1): if an admin RAISES a price between
 * checkout and payment, a legitimate payment is refused here and logged for review.
 */
function underpaymentReason(tx: PaystackVerifyResult, expectedKes: number): string | null {
  if (tx.currency !== BRAND.currency) return `unexpected currency ${tx.currency}`
  const expectedSubunit = Math.round(expectedKes * 100)
  if (!(tx.amount >= expectedSubunit)) {
    return `amount ${tx.amount / 100} ${BRAND.currency} is below the price ${expectedKes} ${BRAND.currency}`
  }
  return null
}

export interface FulfillResult {
  ok: boolean
  reason?: string
  tier?: string
  enrolled?: number
  /** Moodle user id that was enrolled — lets callers invalidate that user's cache. */
  userId?: number
  /** True when there was nothing new to do (webhook replay / callback + webhook race). */
  alreadyProcessed?: boolean
  /**
   * The failure (or partial success) was temporary, e.g. Moodle didn't answer. The
   * webhook then answers 5xx so Paystack retries; a replay finishes the job, because
   * fulfilment skips anything already enrolled.
   */
  retryable?: boolean
  /**
   * Set only when this call enrolled something new: the receipt to email. Callers send
   * it with `sendReceiptOnce()` (lib/receipts.ts) inside `after()`, so neither the
   * buyer nor Paystack waits on the mail server. Replays never carry one.
   */
  receipt?: PaymentReceipt
}

function receiptFor(
  tx: PaystackVerifyResult,
  reference: string,
  item: string,
  courses: string[],
  pending: number,
  origin: string | undefined,
): PaymentReceipt {
  const site = siteOrigin(origin ?? '')
  return {
    to: tx.customer.email,
    reference,
    amountKes: tx.amount / 100,
    item,
    courses,
    pending: pending || undefined,
    paidAt: tx.paid_at ?? '',
    dashboardUrl: /^https?:\/\//.test(site) ? `${site}/dashboard/student` : undefined,
  }
}

/**
 * Verify a Paystack reference and enrol the student in what they paid for:
 *   - type "tier"   → every course of that level
 *   - type "course" → just that course
 * Idempotent — safe from both the browser callback and the webhook.
 *
 * Throws if Paystack or Moodle can't be reached (prices, the catalog and what the buyer
 * already has are never read from fallbacks here). Callers treat a throw like
 * `retryable: true`. An unknown reference is a permanent failure, not a throw.
 *
 * `origin` (the request's origin) is only a fallback for the receipt's dashboard link;
 * AUTH_URL wins when set (see lib/site-url.ts).
 */
export async function fulfillPayment(reference: string, origin?: string): Promise<FulfillResult> {
  let tx: PaystackVerifyResult
  try {
    tx = await verifyTransaction(reference)
  } catch (err) {
    if (err instanceof PaystackNotFoundError) return { ok: false, reason: 'payment not found' }
    throw err
  }
  if (tx.status !== 'success') {
    return { ok: false, reason: `payment ${tx.status}` }
  }

  const userId = Number(tx.metadata?.userId)
  if (!userId) return { ok: false, reason: 'missing userId in metadata' }
  const type = tx.metadata?.type
  const pricing = await getPricing()

  // Single course purchase.
  if (type === 'course') {
    const courseId = Number(tx.metadata?.courseId)
    if (!courseId) return { ok: false, reason: 'missing courseId' }
    try {
      // Price by the course's real level in Moodle, not by anything in metadata.
      const { courses } = await moodleAPI.getCoursesByField('id', String(courseId), { revalidate: 0 })
      const course = courses?.[0]
      if (!course) return { ok: false, reason: `course ${courseId} not found` }
      const short = underpaymentReason(tx, coursePrice(pricing, courseLevel(course)))
      if (short) {
        console.error('[payments] refused course payment:', short, reference)
        return { ok: false, reason: short }
      }
      // Idempotency: enrolment state is the processed-marker. If already enrolled,
      // this is a replay (Paystack retry, or callback + webhook both firing) — no-op.
      // If the lookup fails, retry later rather than guess "not enrolled": a guess
      // would repeat one-time side effects such as the receipt.
      const enrolledCourses = await moodleAPI.getEnrolledCourses(userId, { revalidate: 0 })
      if (enrolledCourses.some((c) => c.id === courseId)) {
        return { ok: true, enrolled: 0, userId, alreadyProcessed: true }
      }
      await moodleAPI.enrolUser(userId, courseId)
      // A fresh enrol (replays returned above), so this is the one place for one-time
      // side effects such as the receipt.
      return { ok: true, enrolled: 1, userId, receipt: receiptFor(tx, reference, htmlToText(course.fullname), [htmlToText(course.fullname)], 0, origin) }
    } catch (err) {
      console.error('[payments] course enrol failed:', err)
      return { ok: false, reason: 'enrolment failed', retryable: true }
    }
  }

  // Tier purchase → enrol in every course of the level.
  const tierId = typeof tx.metadata?.tier === 'string' ? (tx.metadata.tier as string) : undefined
  const tier = tierId ? getTierById(tierId) : undefined
  if (!tier) return { ok: false, reason: 'missing/invalid tier in metadata' }

  const short = underpaymentReason(tx, tierPrice(pricing, tier.level))
  if (short) {
    console.error('[payments] refused tier payment:', short, reference)
    return { ok: false, reason: short, tier: tier.id }
  }

  const catalog = await getCatalog()
  const courses = catalog.filter((c) => c.level === tier.level)
  if (courses.length === 0) return { ok: false, reason: `no courses for tier ${tier.id}`, tier: tier.id }

  // Idempotency + self-healing: only enrol the courses they don't already have.
  // A replay finds everything enrolled → alreadyProcessed; a partial prior run
  // completes the rest. A failed lookup throws (retry later), as above.
  const enrolledCourses = await moodleAPI.getEnrolledCourses(userId, { revalidate: 0 })
  const enrolledIds = new Set(enrolledCourses.map((c) => c.id))
  const toEnrol = courses.filter((c) => !enrolledIds.has(c.moodleId))
  if (toEnrol.length === 0) return { ok: true, tier: tier.id, enrolled: 0, userId, alreadyProcessed: true }

  let enrolled = 0
  const added: string[] = []
  for (const course of toEnrol) {
    try {
      await moodleAPI.enrolUser(userId, course.moodleId)
      enrolled++
      added.push(course.title)
    } catch (err) {
      console.error(`[payments] enrol failed (course ${course.moodleId}):`, err)
    }
  }
  if (enrolled === 0) return { ok: false, reason: 'enrolment failed', tier: tier.id, retryable: true }
  // Some courses failed: report success for what was enrolled, and ask for a retry
  // so the replay enrols the rest.
  // The receipt lists what this run added. A replay that adds the rest also carries
  // one, but sendReceiptOnce() sends only the first per reference.
  return {
    ok: true, tier: tier.id, enrolled, userId, retryable: enrolled < toEnrol.length,
    receipt: receiptFor(tx, reference, `${tier.name} tier`, added, toEnrol.length - enrolled, origin),
  }
}
