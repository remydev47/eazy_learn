/**
 * True while `next build` runs (Next sets NEXT_PHASE for the build and its workers).
 *
 * Moodle reads use this to decide what to do when Moodle is unreachable:
 *   - during a build: fall back (empty catalog, default prices), so a Moodle
 *     outage never blocks a deploy; cached pages refresh on their next revalidation;
 *   - at runtime: throw. A cached (ISR) page then keeps serving its last good copy
 *     instead of caching an empty catalog, a false 404 or the default prices, and
 *     checkout refuses rather than charging a fallback price.
 */
export function isBuildPhase(): boolean {
  return process.env.NEXT_PHASE === 'phase-production-build'
}
