"use client";

import { BRAND } from "@/lib/brand";
import { useRef, useState } from "react";
import Link from "next/link";
import Turnstile, { TURNSTILE_ENABLED, type TurnstileHandle } from "@/components/Turnstile";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);
  const waitingForCaptcha = TURNSTILE_ENABLED && !captcha;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, turnstileToken: captcha }),
      });
      // Only a failed security check is reported; anything else shows the same
      // confirmation whether or not the account exists (no enumeration).
      if (res.status === 400 || res.status === 503) {
        const data = await res.json().catch(() => ({}));
        if (data?.error) {
          setError(data.error);
          turnstile.current?.reset();
          return;
        }
      }
      setSent(true);
    } catch {
      setSent(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-block">
            <span className="text-2xl font-bold text-brand">{BRAND.name}</span>
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 mt-6">Forgot your password?</h1>
          <p className="text-sm text-slate-500 mt-1">Enter your email and we&apos;ll send you a reset link.</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8">
          {sent ? (
            <div className="text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-lg font-semibold text-slate-900 mb-1">Check your email</h2>
              <p className="text-sm text-slate-500">
                If an account exists for <strong>{email}</strong>, a password-reset link is on its way. It expires in 1 hour.
              </p>
              <Link href="/login" className="inline-block mt-6 text-sm font-semibold text-brand hover:underline">
                ← Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-5">
              {error && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">{error}</div>
              )}
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">Email address</label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  className="block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
                  placeholder="you@example.com"
                />
              </div>
              <Turnstile ref={turnstile} action="forgot-password" onToken={setCaptcha} />
              <button
                type="submit"
                disabled={loading || waitingForCaptcha}
                className="w-full inline-flex items-center justify-center gap-2 bg-brand hover:bg-brand-dark disabled:opacity-60 text-white font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors"
              >
                {loading ? "Sending…" : waitingForCaptcha ? "Checking you're human…" : "Send reset link"}
              </button>
              <p className="text-center text-xs text-slate-500">
                Remembered it?{" "}
                <Link href="/login" className="font-semibold text-brand hover:underline">Sign in</Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
