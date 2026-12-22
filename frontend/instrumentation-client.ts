// Browser error monitoring (Sentry). Runs before hydration. Off until
// NEXT_PUBLIC_SENTRY_DSN is set at build time; until then the checks below are
// `if (undefined)` and the bundler leaves the SDK out. Uncaught errors and
// unhandled rejections are reported; errors that an error boundary catches go
// through reportBoundaryError() in app/error.tsx and app/global-error.tsx.
import * as Sentry from '@sentry/nextjs'
import { DATA_COLLECTION, TRACES_SAMPLE_RATE, createScrubber } from '@/lib/monitoring'

if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  const scrub = createScrubber()
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    tracesSampleRate: TRACES_SAMPLE_RATE,
    dataCollection: DATA_COLLECTION,
    beforeSend: (event) => scrub.event(event),
    beforeSendSpan: (span) => scrub.span(span),
  })
}

export const onRouterTransitionStart = process.env.NEXT_PUBLIC_SENTRY_DSN
  ? Sentry.captureRouterTransitionStart
  : undefined
