import { pageMetadata } from "@/lib/seo";

// The page is a client component, which can't export metadata, so it's set here.
export const metadata = pageMetadata({
  title: "Resources",
  description: "E-books, articles, templates and tools curated by our instructors. No sign-up needed to download.",
  path: "/resources",
});

export default function ResourcesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
