import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

// Error monitoring (Sentry) is off until NEXT_PUBLIC_SENTRY_DSN is set at build
// time (set it, then redeploy). See lib/monitoring.ts.
const sentryOn = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);

const nextConfig: NextConfig = {
  // With the DSN unset, Next would leave `process.env.NEXT_PUBLIC_SENTRY_DSN` as a
  // runtime lookup, and the browser bundle would keep the whole SDK behind
  // checks it can't prove false. Defining it as `false` lets the bundler drop it.
  ...(sentryOn ? {} : { compiler: { define: { "process.env.NEXT_PUBLIC_SENTRY_DSN": false } } }),
};

// With the DSN set, the build is wrapped. With SENTRY_AUTH_TOKEN, SENTRY_ORG and
// SENTRY_PROJECT also set, it uploads source maps so production stack traces are
// readable, then deletes them from the output so they're never served.
export default sentryOn
  ? withSentryConfig(nextConfig, {
      silent: !process.env.CI,
      telemetry: false, // don't report the build plugin's own usage to Sentry
    })
  : nextConfig;
