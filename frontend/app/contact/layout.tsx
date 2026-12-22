import { BRAND } from "@/lib/brand";
import { pageMetadata } from "@/lib/seo";

// The page is a client component, which can't export metadata, so it's set here.
export const metadata = pageMetadata({
  title: "Contact us",
  description: `Questions, teaching on ${BRAND.name} or enterprise pricing: send us a message and we reply within one business day.`,
  path: "/contact",
});

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
