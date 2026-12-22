import type { Metadata } from "next";
import { Inter, Geist } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import Providers from "@/components/Providers";
import { BRAND } from "@/lib/brand";
import { canonicalOrigin } from "@/lib/site-url";
import { OG_LOCALE, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/seo";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Defaults for every page. Public pages set their own title, description, canonical
// link and share preview with pageMetadata() (lib/seo.ts).
export const metadata: Metadata = {
  // Turns the relative paths in page metadata (canonical, og:url, images) into
  // absolute URLs on the public site.
  metadataBase: new URL(canonicalOrigin()),
  title: {
    default: SITE_TITLE,
    template: `%s | ${BRAND.name}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: BRAND.name,
  openGraph: {
    type: "website",
    siteName: BRAND.name,
    locale: OG_LOCALE,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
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
