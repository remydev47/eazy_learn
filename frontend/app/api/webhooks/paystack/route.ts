import { NextRequest, NextResponse, after } from 'next/server'
import { revalidateTag } from 'next/cache'
import { isValidWebhookSignature } from '@/lib/paystack'
import { fulfillPayment } from '@/lib/payments'
import { sendReceiptOnce } from '@/lib/receipts'

export const dynamic = 'force-dynamic'

/**
 * Paystack webhook — the reliable backstop that confirms payment even if the user
 * closes the tab before the browser callback runs. Verifies the signature, then
 * enrols the student. Set this URL in the Paystack dashboard:
 *   https://kodeclass.com/api/webhooks/paystack
 */
export async function POST(req: NextRequest) {
  const raw = await req.text()
  const signature = req.headers.get('x-paystack-signature')

  if (!isValidWebhookSignature(raw, signature)) {
    return NextResponse.json({ error: 'invalid_signature' }, { status: 401 })
  }

  let event: { event?: string; data?: { reference?: string } }
  try {
    event = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'bad_json' }, { status: 400 })
  }

  if (event.event === 'charge.success' && event.data?.reference) {
    const reference = event.data.reference
    let result
    try {
      result = await fulfillPayment(reference, req.nextUrl.origin)
    } catch (err) {
      // Paystack or Moodle unreachable: ask Paystack to retry later.
      console.error('[webhook] fulfil threw; asking Paystack to retry:', reference, err)
      return NextResponse.json({ error: 'temporarily_unavailable' }, { status: 503 })
    }
    if (result.ok && result.userId) revalidateTag(`user:${result.userId}:courses`, 'max')
    const receipt = result.receipt
    if (receipt) after(() => sendReceiptOnce(receipt)) // after the response; never blocks the 200/503
    if (result.retryable) {
      // 5xx makes Paystack retry (it retries for up to 72 hours); the replay only
      // enrols what's still missing.
      console.error('[webhook] fulfil incomplete; asking Paystack to retry:', result.reason ?? 'partial', reference)
      return NextResponse.json({ error: 'retry' }, { status: 503 })
    }
    // Permanent outcomes (done, replay, refused amount, bad metadata) answer 200 so
    // Paystack stops retrying. Refusals are logged for follow-up.
    if (!result.ok) console.error('[webhook] fulfil refused:', result.reason, reference)
    else if (result.alreadyProcessed) console.log('[webhook] replay ignored (already fulfilled):', reference)
  }

  return NextResponse.json({ received: true })
}
