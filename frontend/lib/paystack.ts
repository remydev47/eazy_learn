import 'server-only'
import crypto from 'crypto'
import { UPSTREAM_TIMEOUT_MS } from './fetch-timeout'
import { BRAND } from './brand'

// Paystack is usually fast; allow a little longer than Moodle before giving up.
const PAYSTACK_TIMEOUT_MS = UPSTREAM_TIMEOUT_MS + 5_000

const SECRET = process.env.PAYSTACK_SECRET_KEY

if (!SECRET && process.env.NODE_ENV === 'production') {
  console.warn('[paystack] PAYSTACK_SECRET_KEY missing — payments will fail')
}

const API = 'https://api.paystack.co'

export interface PaystackInitResult {
  authorization_url: string
  access_code: string
  reference: string
}

export interface PaystackVerifyResult {
  status: string // 'success' | 'failed' | ...
  amount: number // in subunit (KES * 100)
  currency: string
  reference: string
  metadata: Record<string, unknown>
  customer: { email: string }
  /** ISO time the payment completed. */
  paid_at?: string
}

/** Initialize a Paystack transaction. amount is in the major unit (KES); we convert to subunit. */
export async function initializeTransaction(params: {
  email: string
  amountKes: number
  callbackUrl: string
  metadata: Record<string, unknown>
}): Promise<PaystackInitResult> {
  const res = await fetch(`${API}/transaction/initialize`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SECRET}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: params.email,
      amount: Math.round(params.amountKes * 100), // KES -> subunit
      currency: BRAND.currency,
      callback_url: params.callbackUrl,
      metadata: params.metadata,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(PAYSTACK_TIMEOUT_MS),
  })
  const json = await res.json()
  if (!json.status) throw new Error(json.message || 'Paystack initialize failed')
  return json.data
}

/** Paystack answered and has no such transaction: a retry won't change that. */
export class PaystackNotFoundError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PaystackNotFoundError'
  }
}

/**
 * Verify a transaction by reference. Returns the transaction data (check .status === 'success').
 * Throws PaystackNotFoundError for an unknown reference (permanent), and a plain Error
 * when Paystack can't be reached or refuses for another reason (worth retrying).
 */
export async function verifyTransaction(reference: string): Promise<PaystackVerifyResult> {
  const res = await fetch(`${API}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${SECRET}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(PAYSTACK_TIMEOUT_MS),
  })
  const json = await res.json().catch(() => null)
  if (json?.status && json.data) return json.data
  if (res.status === 400 || res.status === 404) {
    throw new PaystackNotFoundError(json?.message || 'Transaction not found')
  }
  throw new Error(json?.message || `Paystack verify failed (HTTP ${res.status})`)
}

/** Total successful revenue (KES) + transaction count from Paystack. Test-mode figures
 *  until live keys are set. Returns zeros if the call fails so the dashboard still renders. */
export async function getRevenueTotals(): Promise<{ totalKes: number; count: number }> {
  try {
    const res = await fetch(`${API}/transaction/totals`, {
      headers: { Authorization: `Bearer ${SECRET}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(PAYSTACK_TIMEOUT_MS),
    })
    const json = await res.json()
    if (!json.status) return { totalKes: 0, count: 0 }
    const d = json.data ?? {}
    const byCur: Array<{ currency: string; amount: number }> = d.total_volume_by_currency ?? []
    const kes = byCur.find((c) => c.currency === BRAND.currency)?.amount ?? d.total_volume ?? 0
    return { totalKes: Math.round(kes / 100), count: d.total_transactions ?? 0 }
  } catch {
    return { totalKes: 0, count: 0 }
  }
}

export interface PaystackTxn {
  reference: string
  amountKes: number
  status: string
  email: string
  paidAt: string | null
  channel: string
}

/** Recent transactions (most recent first). Empty on failure. */
export async function listTransactions(limit = 25): Promise<PaystackTxn[]> {
  try {
    const res = await fetch(`${API}/transaction?perPage=${limit}`, {
      headers: { Authorization: `Bearer ${SECRET}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(PAYSTACK_TIMEOUT_MS),
    })
    const json = await res.json()
    if (!json.status || !Array.isArray(json.data)) return []
    return json.data.map((t: Record<string, unknown>) => ({
      reference: String(t.reference ?? ''),
      amountKes: Math.round(Number(t.amount ?? 0) / 100),
      status: String(t.status ?? ''),
      email: String((t.customer as { email?: string })?.email ?? ''),
      paidAt: (t.paid_at as string) ?? null,
      channel: String(t.channel ?? ''),
    }))
  } catch {
    return []
  }
}

/** Validate a Paystack webhook signature (HMAC SHA512 of the raw body with the secret key). */
export function isValidWebhookSignature(rawBody: string, signature: string | null): boolean {
  if (!signature || !SECRET) return false
  const expected = crypto.createHmac('sha512', SECRET).update(rawBody).digest()
  const given = Buffer.from(signature, 'hex')
  // Constant-time compare; a length mismatch (or non-hex input) is simply invalid.
  return given.length === expected.length && crypto.timingSafeEqual(given, expected)
}
