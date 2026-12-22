import Link from 'next/link'
import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import { after } from 'next/server'
import { fulfillPayment, type FulfillResult } from '@/lib/payments'
import { sendReceiptOnce } from '@/lib/receipts'
import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'Payment status',
  description: 'The result of your payment and course enrolment.',
  path: '/payment/callback',
  noIndex: true,
})

export const dynamic = 'force-dynamic'

// Paystack redirects here after checkout with ?reference=... (and ?trxref=...).
export default async function PaymentCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>
}) {
  const params = await searchParams
  const reference = params.reference ?? params.trxref

  let result: FulfillResult
  if (!reference) {
    result = { ok: false, reason: 'no payment reference' }
  } else {
    try {
      result = await fulfillPayment(reference)
    } catch (err) {
      // Paystack or Moodle unreachable. The webhook retries until enrolment completes.
      console.error('[payment/callback] fulfil threw:', reference, err)
      result = { ok: false, retryable: true, reason: 'temporarily unavailable' }
    }
  }
  // Email the receipt after the page is sent (AUTH_URL gives its dashboard link).
  const receipt = result.receipt
  if (receipt) after(() => sendReceiptOnce(receipt))
  // Not finished yet, but nothing is wrong with the payment: the webhook will finish it.
  const pending = !result.ok && result.retryable

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm max-w-md w-full p-8 text-center">
        {result.ok ? (
          <>
            <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-slate-900 mb-2">You&apos;re enrolled! 🎉</h1>
            <p className="text-slate-500 mb-6">
              Payment received. {result.tier
                ? result.retryable
                  ? <>You now have access to <strong>{result.enrolled} {result.tier} courses</strong>; the rest will be added in the next few minutes.</>
                  : <>You now have access to <strong>all {result.enrolled} {result.tier} courses</strong>.</>
                : <>You&apos;re enrolled in your course.</>} Start learning right away.
            </p>
            <div className="flex flex-col gap-3">
              <Link
                href="/dashboard/student"
                className="w-full bg-brand hover:bg-brand-dark text-white font-semibold py-3 rounded-lg transition-colors"
              >
                Go to my dashboard
              </Link>
              <Link href="/courses" className="text-sm text-slate-500 hover:text-slate-900">
                Browse courses
              </Link>
            </div>
          </>
        ) : pending ? (
          <>
            <Clock className="w-14 h-14 text-amber-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-slate-900 mb-2">Confirming your payment</h1>
            <p className="text-slate-500 mb-2">
              We couldn&apos;t finish just now. If your payment went through, your course will appear on your
              dashboard within a few minutes: we keep trying automatically. You don&apos;t need to pay again.
            </p>
            <p className="text-xs text-slate-400 mb-6">
              If it isn&apos;t there within an hour, contact support with reference <strong>{reference}</strong>.
            </p>
            <Link
              href="/dashboard/student"
              className="inline-block bg-brand hover:bg-brand-dark text-white font-semibold px-6 py-3 rounded-lg transition-colors"
            >
              Go to my dashboard
            </Link>
          </>
        ) : (
          <>
            <XCircle className="w-14 h-14 text-rose-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-slate-900 mb-2">Payment not completed</h1>
            <p className="text-slate-500 mb-2">We couldn&apos;t confirm your enrolment.</p>
            <p className="text-xs text-slate-400 mb-6">{result.reason}</p>
            <Link
              href="/courses"
              className="inline-block bg-slate-900 hover:bg-slate-800 text-white font-semibold px-6 py-3 rounded-lg transition-colors"
            >
              Back to courses
            </Link>
          </>
        )}
      </div>
    </main>
  )
}
