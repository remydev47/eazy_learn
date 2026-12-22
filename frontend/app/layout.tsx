import type { Metadata } from "next";
import { Inter, Geist } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import Providers from "@/components/Providers";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "KodeClass — Build Real Skills With Expert-Led Courses",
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
    <html lang="en" className={cn("h-full", "antialiased", inter.variable, "font-sans", geist.variable)}>
      <body className="min-h-full flex flex-col bg-white text-slate-900">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
