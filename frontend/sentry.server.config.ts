// Sentry for the Node.js server. Loaded by instrumentation.ts only when
// NEXT_PUBLIC_SENTRY_DSN is set. What it sends and how it's scrubbed: lib/monitoring.ts.
import * as Sentry from '@sentry/nextjs'
import { DATA_COLLECTION, TRACES_SAMPLE_RATE, createScrubber, labelConsoleEvent } from '@/lib/monitoring'

const scrub = createScrubber([
  process.env.MOODLE_TOKEN,
  process.env.PAYSTACK_SECRET_KEY,
  process.env.AUTH_SECRET,
  process.env.GMAIL_APP_PASSWORD,
  process.env.UPSTASH_REDIS_REST_TOKEN,
  process.env.TURNSTILE_SECRET_KEY,
])

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: TRACES_SAMPLE_RATE,
  dataCollection: DATA_COLLECTION,
  // Every outgoing request goes to someone else's service (Moodle, Paystack,
  // Upstash, Turnstile), so don't add trace headers to them.
  tracePropagationTargets: [],
  integrations: [
    // Login, signup and reset requests carry passwords: never attach request
    // bodies (DATA_COLLECTION says so too; this covers the integration's own default).
    Sentry.httpIntegration({ maxRequestBodySize: 'none' }),
    // Handled failures are logged as console.error('[scope] what failed:', err)
    // (payments, enrolment, email, Moodle). Report each one as an issue.
    Sentry.captureConsoleIntegration({ levels: ['error'] }),
    // And send warnings and errors as logs, next to the request they belong to.
    Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] }),
  ],
  beforeSend: (event) => scrub.event(labelConsoleEvent(event)),
  beforeSendSpan: (span) => scrub.span(span),
  beforeSendLog: (log) => scrub.log(log),
  _experiments: { agentSetupComplete: true },
})
