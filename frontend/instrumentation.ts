// Server instrumentation: error monitoring (Sentry), off until NEXT_PUBLIC_SENTRY_DSN
// is set. With it unset the SDK is never loaded, so it costs nothing at start-up.
import type { Instrumentation } from 'next'

export async function register() {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return
  if (process.env.NEXT_RUNTIME === 'nodejs') await import('./sentry.server.config')
  if (process.env.NEXT_RUNTIME === 'edge') await import('./sentry.edge.config')
}

// Errors thrown in Server Components, route handlers, server actions and Proxy.
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return
  const { captureRequestError } = await import('@sentry/nextjs')
  captureRequestError(...args)
}
