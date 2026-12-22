"use client";

import { BRAND } from "@/lib/brand";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";

const ROLE_HOME: Record<string, string> = {
  admin: "/dashboard/admin",
  instructor: "/dashboard/instructor",
  student: "/dashboard/student",
};

function initialsOf(name?: string | null) {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "U";
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { data: session, status } = useSession();
  const user = session?.user;
  // The session loads in the browser (pages are cached for everyone). Until it
  // arrives, show neither the account menu nor "Log In", so neither flashes wrongly.
  const loading = !user && status === "loading";
  const dashboardHref = ROLE_HOME[user?.role ?? "student"] ?? "/dashboard/student";

  // Close the account dropdown on outside click.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const links = [
    { label: "Home",     href: "/" },
    { label: "Courses",  href: "/courses" },
    { label: "Pricing",  href: "/pricing" },
    { label: "Events",   href: "/events" },
    { label: "Demos",    href: "/demos" },
    { label: "About",    href: "/about" },
    { label: "Contact",  href: "/contact" },
  ];

  return (
    <nav className="sticky top-0 z-50 bg-white border-b border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link href="/" className="flex items-center shrink-0">
            <span className="text-xl font-bold text-slate-900">{BRAND.wordmark[0]}</span>
            <span className="text-xl font-bold text-brand">{BRAND.wordmark[1]}</span>
          </Link>

          <div className="hidden md:flex items-center gap-8">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-sm text-slate-600 hover:text-slate-900 transition-colors font-medium"
              >
                {l.label}
              </Link>
            ))}
          </div>

          {/* Right side: account menu when signed in, else login/signup */}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setMenu((v) => !v)}
                  className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 hover:bg-slate-50 transition-colors"
                  aria-haspopup="menu"
                  aria-expanded={menu}
                >
                  <span className="w-8 h-8 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center">
                    {initialsOf(user.name)}
                  </span>
                  <span className="text-sm font-medium text-slate-700 max-w-[120px] truncate">{user.name}</span>
                  <svg className={`w-4 h-4 text-slate-400 transition-transform ${menu ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {menu && (
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-2" role="menu">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-sm font-semibold text-slate-900 truncate">{user.name}</p>
                      <p className="text-xs text-slate-500 truncate">{user.email}</p>
                    </div>
                    <Link href={dashboardHref} onClick={() => setMenu(false)} className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
                      Dashboard
                    </Link>
                    <Link href="/profile" onClick={() => setMenu(false)} className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
                      Profile &amp; settings
                    </Link>
                    <button
                      onClick={() => signOut({ callbackUrl: "/" })}
                      className="w-full text-left px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 border-t border-slate-100 mt-1"
                      role="menuitem"
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : loading ? (
              <span aria-hidden="true" className="block w-[196px] h-10 rounded-lg bg-slate-100 animate-pulse" />
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-sm text-slate-700 font-medium px-4 py-2 hover:text-slate-900 transition-colors"
                >
                  Log In
                </Link>
                <Link
                  href="/signup"
                  className="text-sm bg-brand text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-brand-dark transition-colors"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setOpen(!open)}
            className="md:hidden p-2 rounded-md text-slate-600 hover:text-slate-900"
            aria-label="Toggle menu"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {open ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {open && (
          <div className="md:hidden py-4 border-t border-slate-100 flex flex-col gap-1">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="text-sm text-slate-600 font-medium py-2.5 px-2 rounded-md hover:bg-slate-50"
              >
                {l.label}
              </Link>
            ))}
            {user ? (
              <div className="pt-3 border-t border-slate-100 mt-2 flex flex-col gap-1">
                <div className="flex items-center gap-2 px-2 py-2">
                  <span className="w-8 h-8 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center">
                    {initialsOf(user.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{user.name}</p>
                    <p className="text-xs text-slate-500 truncate">{user.email}</p>
                  </div>
                </div>
                <Link href={dashboardHref} onClick={() => setOpen(false)} className="text-sm text-slate-700 font-medium py-2.5 px-2 rounded-md hover:bg-slate-50">
                  Dashboard
                </Link>
                <Link href="/profile" onClick={() => setOpen(false)} className="text-sm text-slate-700 font-medium py-2.5 px-2 rounded-md hover:bg-slate-50">
                  Profile &amp; settings
                </Link>
                <button
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="text-left text-sm text-rose-600 font-medium py-2.5 px-2 rounded-md hover:bg-rose-50"
                >
                  Sign out
                </button>
              </div>
            ) : loading ? null : (
              <div className="flex gap-3 pt-3 border-t border-slate-100 mt-2">
                <Link href="/login" onClick={() => setOpen(false)} className="text-sm text-slate-700 font-medium py-2">
                  Log In
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setOpen(false)}
                  className="text-sm bg-brand text-white font-semibold px-4 py-2 rounded-lg"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
