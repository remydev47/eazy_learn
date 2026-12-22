import type { MetadataRoute } from "next";
import { canonicalOrigin } from "@/lib/site-url";

// /robots.txt, built once per deploy.
export default function robots(): MetadataRoute.Robots {
  // A Vercel preview (VERCEL_ENV "preview"): keep it out of search entirely. Without
  // VERCEL_ENV (local builds, another host) the production rules apply.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      // Course thumbnails are served through the API, and share previews and the
      // sitemap point at them, so that one API route stays crawlable.
      allow: ["/", "/api/course-image"],
      // Signed-in areas (they redirect to /login) and the API.
      disallow: ["/api/", "/dashboard", "/learn/", "/live/", "/profile"],
    },
    sitemap: `${canonicalOrigin()}/sitemap.xml`,
  };
}
