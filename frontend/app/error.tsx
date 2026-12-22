"use client";

import { useEffect } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { reportBoundaryError } from "@/lib/monitoring";

/**
 * Shown when a page throws, most often because Moodle didn't answer in time
 * (MoodleUnavailableError). Catalog, pricing and course reads throw at runtime
 * on purpose, so a failed render lands here instead of showing wrong prices or a
 * false 404. Cached pages don't get here: a failed refresh keeps the last good copy.
 *
 * In production the server's message is replaced by a generic one; `digest`
 * matches the server log line, so it's shown as a reference for support.
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    reportBoundaryError(error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />

      <main className="flex-1 flex items-center justify-center py-20">
        <div className="max-w-xl mx-auto px-4 text-center">
          <div className="mx-auto mb-6 w-14 h-14 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            </svg>
          </div>

          <h1 className="text-3xl font-bold text-slate-900 mb-3">We couldn&apos;t load this page</h1>
          <p className="text-slate-500 mb-8 max-w-md mx-auto">
            Our course server didn&apos;t respond in time. This is usually brief, so please try again in a moment.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex items-center justify-center bg-brand hover:bg-brand-dark text-white font-semibold px-8 py-3.5 rounded-xl transition-colors"
            >
              Try again
            </button>
            <Link
              href="/"
              className="inline-flex items-center justify-center border border-slate-200 hover:border-brand/40 hover:bg-blue-50/50 text-slate-700 font-semibold px-8 py-3.5 rounded-xl transition-colors"
            >
              Back to home
            </Link>
          </div>

          {digest && (
            <p className="mt-8 text-xs text-slate-400">
              If this keeps happening, contact us and quote reference <span className="font-mono">{digest}</span>.
            </p>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
