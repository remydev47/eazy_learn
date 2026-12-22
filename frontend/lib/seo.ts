import 'server-only'
import type { Metadata } from 'next'
import { BRAND } from './brand'
import type { CourseData } from './courses'
import { canonicalOrigin } from './site-url'

// Search and share metadata. The root layout sets the defaults and `metadataBase`
// (so relative paths here become absolute URLs); public pages call pageMetadata().
// Next merges metadata shallowly: a page's `openGraph` replaces the layout's whole
// object, which is why pageMetadata() repeats the site name and locale.

export const SITE_TITLE = `${BRAND.name} — Build Real Skills With Expert-Led Courses`
export const SITE_DESCRIPTION =
  'Industry-focused tech courses designed for career growth. Real-world projects, professional certifications, and a global community.'

/** Open Graph wants "en_KE" where the brand locale is "en-KE". */
export const OG_LOCALE = BRAND.locale.replace('-', '_')

interface PageSeo {
  /** The page's title. A string gets " | KodeClass" added by the root layout. */
  title: string | { absolute: string }
  description: string
  /** The path the page is canonical at, without query string: "/courses". */
  path: string
  /** Share image: a path on this site or an absolute URL. */
  image?: { url: string; alt: string }
  /** Keep the page out of search results. It stays crawlable, so engines see the tag. */
  noIndex?: boolean
}

export function pageMetadata({ title, description, path, image, noIndex }: PageSeo): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      siteName: BRAND.name,
      locale: OG_LOCALE,
      url: path,
      title: typeof title === 'string' ? title : title.absolute,
      description,
      ...(image ? { images: [image] } : {}),
    },
    twitter: { card: image ? 'summary_large_image' : 'summary' },
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
  }
}

/** An absolute URL on the public site, for the sitemap and structured data. */
export function absoluteUrl(pathOrUrl: string): string {
  return new URL(pathOrUrl, canonicalOrigin()).toString()
}

export function coursePath(slug: string): string {
  return `/courses/${encodeURIComponent(slug)}`
}

/** The course's own summary, or a plain sentence when Moodle has none. */
export function courseDescription(course: CourseData): string {
  return course.shortDescription || `${course.title}: a ${course.level.toLowerCase()} course on ${BRAND.name}.`
}

// ── Structured data (schema.org JSON-LD) ─────────────────────────────────────
// Only facts the site actually holds. Ratings, review and student counts and the
// instructor are placeholders (lib/course-metadata.ts), so they stay out: search
// engines treat made-up ratings as spam.

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: BRAND.name,
    url: absoluteUrl('/'),
    email: BRAND.supportEmail,
  }
}

/** `price` is what the course page charges for this course on its own (0 when free). */
export function courseJsonLd(course: CourseData, price: number, free: boolean) {
  const url = absoluteUrl(coursePath(course.slug))
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.title,
    description: courseDescription(course),
    url,
    image: absoluteUrl(course.image),
    inLanguage: 'en',
    educationalLevel: course.level,
    isAccessibleForFree: free,
    provider: { '@type': 'Organization', name: BRAND.name, url: absoluteUrl('/') },
    offers: {
      '@type': 'Offer',
      category: free ? 'Free' : 'Paid',
      price: free ? 0 : price,
      priceCurrency: BRAND.currency,
      url,
    },
  }
}
