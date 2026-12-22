import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/moodle/catalog";
import { coursePath } from "@/lib/course-links";
import { absoluteUrl } from "@/lib/seo";

// Public pages worth finding in search. Sign-in, account and payment pages, and the
// dashboard preview (/demo), are left out.
const PAGES = [
  "/",
  "/courses",
  "/pricing",
  "/events",
  "/about",
  "/instructors",
  "/resources",
  "/demos",
  "/contact",
  "/privacy",
  "/terms",
];

// Refreshed in the background like the catalog pages. This is only the upper bound:
// the shortest cache window of the data it reads wins (30s today, from the pricing
// read inside getCatalog). If Moodle is down during a refresh, the last good sitemap
// stays; during a build it lists the pages above without courses (see getCatalog).
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const courses = await getCatalog();
  return [
    ...PAGES.map((path) => ({ url: absoluteUrl(path) })),
    ...courses.map((course) => ({
      url: absoluteUrl(coursePath(course.slug)),
      images: [absoluteUrl(course.image)],
    })),
  ];
}
