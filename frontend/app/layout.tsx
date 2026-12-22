import type { Metadata } from "next";
import { Inter, Geist } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import Providers from "@/components/Providers";
import { BRAND } from "@/lib/brand";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: `${BRAND.name} — Build Real Skills With Expert-Led Courses`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    "Industry-focused tech courses designed for career growth. Real-world projects, professional certifications, and a global community.",
};

// No auth() here: reading the session in the root layout makes every route dynamic,
// which switches off caching (ISR) site-wide. The session loads in the browser
// (components/Providers.tsx); pages that need it on the server call auth() themselves.
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang={BRAND.locale}
      className={cn("h-full", "antialiased", inter.variable, "font-sans", geist.variable)}
      // The brand colour behind Tailwind's `brand` utilities (app/globals.css).
      style={{ "--brand": BRAND.colors.primary } as React.CSSProperties}
    >
      <body className="min-h-full flex flex-col bg-white text-slate-900">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
