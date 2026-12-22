// Sentry for the edge runtime. Nothing runs there today (Proxy uses Node.js in
// Next 16), so this only matters if a route opts into `runtime = 'edge'`. Loaded
// by instrumentation.ts only when NEXT_PUBLIC_SENTRY_DSN is set; same settings
// as sentry.server.config.ts, minus the Node-only request-body option.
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
  tracePropagationTargets: [],
  integrations: [
    Sentry.captureConsoleIntegration({ levels: ['error'] }),
    Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] }),
  ],
  beforeSend: (event) => scrub.event(labelConsoleEvent(event)),
  beforeSendSpan: (span) => scrub.span(span),
  beforeSendLog: (log) => scrub.log(log),
})
