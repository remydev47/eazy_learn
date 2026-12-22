import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

// Error monitoring (Sentry) is off until NEXT_PUBLIC_SENTRY_DSN is set at build
// time (set it, then redeploy). See lib/monitoring.ts.
const sentryOn = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);

const nextConfig: NextConfig = {
  images: {
    // Local paths next/image may optimise; anything else gets a 400. Next 16 refuses
    // a local src with a query string unless a pattern allows it, which broke every
    // page showing a course thumbnail uploaded in Moodle.
    localPatterns: [
      { pathname: "/assets/**", search: "" },
      // ?url=<Moodle file URL> varies per course, so the query can't be pinned here;
      // the route itself accepts only course images on our Moodle (toTokenFileUrl).
      { pathname: "/api/course-image" },
    ],
  },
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
