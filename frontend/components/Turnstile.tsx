"use client";

import Script from "next/script";
import { useCallback, useEffect, useImperativeHandle, useRef, type Ref } from "react";

interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string | undefined;
  reset(widgetId?: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

// Inlined at build time: changing it needs a redeploy.
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

/** True when the CAPTCHA is configured; forms wait for a token only then. */
export const TURNSTILE_ENABLED = SITE_KEY.length > 0;

export interface TurnstileHandle {
  /** Get a fresh token. Call after every submission: tokens are single-use. */
  reset(): void;
}

interface TurnstileProps {
  /** Shown in Cloudflare analytics and checked server-side (letters, digits, - and _ only). */
  action: string;
  /** Receives the token when solved, or null when it expires or errors. */
  onToken: (token: string | null) => void;
  ref?: Ref<TurnstileHandle>;
}

/**
 * Cloudflare Turnstile widget. Renders nothing when no site key is configured.
 * The server re-checks every token (lib/turnstile.ts).
 */
export default function Turnstile({ action, onToken, ref }: TurnstileProps) {
  const box = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const tokenCallback = useRef(onToken);

  useEffect(() => {
    tokenCallback.current = onToken;
  }, [onToken]);

  const renderWidget = useCallback(() => {
    if (!TURNSTILE_ENABLED || !box.current || !window.turnstile || widgetId.current) return;
    widgetId.current =
      window.turnstile.render(box.current, {
        sitekey: SITE_KEY,
        action,
        theme: "light",
        size: "flexible",
        callback: (token: string) => tokenCallback.current(token),
        "expired-callback": () => tokenCallback.current(null),
        "error-callback": () => tokenCallback.current(null),
      }) ?? null;
  }, [action]);

  useEffect(() => {
    // The script may already be loaded (e.g. after client-side navigation).
    renderWidget();
    return () => {
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [renderWidget]);

  useImperativeHandle(
    ref,
    () => ({
      reset() {
        tokenCallback.current(null);
        if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
      },
    }),
    [],
  );

  if (!TURNSTILE_ENABLED) return null;

  return (
    <>
      <Script
        id="cf-turnstile"
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderWidget}
      />
      <div ref={box} className="min-h-[65px]" />
    </>
  );
}
