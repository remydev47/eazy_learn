"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { SessionProvider, useSession } from "next-auth/react";

/**
 * Client-side session context so the Navbar (and any client UI) knows who's logged in.
 *
 * The root layout doesn't read the session on the server: that would make every page
 * dynamic and switch off caching (ISR). So the provider loads it in the browser from
 * /api/auth/session, and refreshes it when the tab regains focus.
 */
export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <RefreshSessionAfterLogin />
      {children}
    </SessionProvider>
  );
}

/**
 * Login is a server action that ends in a client-side redirect, so the provider
 * doesn't see the new session cookie on its own. Refetch once when leaving /login.
 * (Sign-out reloads the page, so it needs nothing here.)
 */
function RefreshSessionAfterLogin() {
  const pathname = usePathname();
  const { status, update } = useSession();
  const previous = useRef(pathname);

  useEffect(() => {
    const from = previous.current;
    previous.current = pathname;
    if (from === "/login" && pathname !== "/login" && status !== "authenticated") void update();
  }, [pathname, status, update]);

  return null;
}
