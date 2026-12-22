import 'server-only'
import { claimOnce } from './once'
import { sendPaymentReceipt, type PaymentReceipt } from './email'

const THIRTY_DAYS = 30 * 24 * 3600

/**
 * Email the receipt for a payment at most once. Best effort: callers run it with
 * `after()` once the enrolment is done, and a failure is logged, never thrown.
 *
 * Replays never reach here (fulfillPayment returns a receipt only for fresh
 * enrolments); the claim covers the callback and the webhook racing each other.
 */
export async function sendReceiptOnce(receipt: PaymentReceipt): Promise<void> {
  try {
    if (!(await claimOnce(`receipt:${receipt.reference}`, THIRTY_DAYS))) return
    await sendPaymentReceipt(receipt)
    console.log('[receipt] sent:', receipt.reference)
  } catch (err) {
    console.error('[receipt] not sent:', receipt.reference, err)
  }
}
