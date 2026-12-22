"use client";

import { useEffect } from "react";
import "./globals.css";

/**
 * Last-resort error page, used only when the root layout itself fails (page
 * errors are handled by app/error.tsx). It replaces the root layout, so it
 * renders its own <html> and <body>, and it can't export `metadata`.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex items-center justify-center bg-white text-slate-900 font-sans">
        <title>Something went wrong | KodeClass</title>
        <main className="max-w-md mx-auto px-4 py-20 text-center">
          <p className="text-sm font-bold text-[#1A6EF5] mb-3">KodeClass</p>
          <h1 className="text-2xl font-bold mb-3">Something went wrong</h1>
          <p className="text-slate-500 mb-8">Please try again in a moment.</p>
          <button
            type="button"
            onClick={() => retry()}
            className="bg-[#1A6EF5] hover:bg-blue-600 text-white font-semibold px-8 py-3 rounded-xl transition-colors"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
