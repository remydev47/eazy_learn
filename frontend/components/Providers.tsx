"use client";

import { SessionProvider } from "next-auth/react";
import type { Session } from "next-auth";

/** Client-side session context so the Navbar (and any client UI) knows who's logged in.
 *  Seeded with the server-resolved session to avoid a "logged out" flash on first paint. */
export default function Providers({
  children,
  session,
}: {
  children: React.ReactNode;
  session: Session | null;
}) {
  return <SessionProvider session={session}>{children}</SessionProvider>;
}
