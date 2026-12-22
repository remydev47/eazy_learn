import { BRAND } from "@/lib/brand";
import { pageMetadata } from "@/lib/seo";

// The page is a client component, which can't export metadata, so it's set here.
export const metadata = pageMetadata({
  title: "Instructors",
  description: `Meet the industry practitioners who teach ${BRAND.name} courses.`,
  path: "/instructors",
});

export default function InstructorsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
