// Server-side catalog fetchers. Maps Moodle's MoodleCourse shape onto the
// frontend's existing CourseData shape so the UI layer doesn't need rewriting.

import 'server-only'
import { cache } from 'react'
import { moodleAPI } from './client'
import { toTokenFileUrl } from './files'
import type { MoodleCourse } from './types'
import { getCourseMetadata, KNOWN_SHORTNAMES } from '../course-metadata'
import type { CourseData, Level } from '../courses'
import { getPricing, coursePrice, isFree, type PricingConfig } from '../pricing'
import { isBuildPhase } from '../build-phase'
import { htmlToText } from '../text'

const FRONTPAGE_COURSE_ID = 1 // Moodle's built-in "Site" course — never in the catalog.
const KNOWN = new Set(KNOWN_SHORTNAMES)

/** Level (which drives price) is read from the course's Moodle category name, so the
 *  client sets it entirely in Moodle — put a course under Beginner/Intermediate/Advanced. */
function levelFromCategory(categoryname?: string): Level | null {
  const n = (categoryname ?? '').toLowerCase()
  if (n.includes('beginner')) return 'Beginner'
  if (n.includes('intermediate')) return 'Intermediate'
  if (n.includes('advanced')) return 'Advanced'
  return null
}

/**
 * The course's uploaded image as a path on our public thumbnail proxy (which adds the
 * token server-side), or null when there's none to show. Reads the overview files, or
 * the `courseimage` URL that core_enrol_get_users_courses returns instead. Moodle's
 * generated pattern for courses without an image (course/generated/course.svg) doesn't
 * count. Only URLs the proxy accepts are used, so a card never points at a dead image,
 * and next/image never sees Moodle's host (no remote hosts are allowed).
 */
export function courseThumbnail(course: Pick<MoodleCourse, 'overviewfiles' | 'courseimage'>): string | null {
  const file = course.overviewfiles?.find((f) => f.mimetype?.startsWith('image/') && f.fileurl)
  const url = file?.fileurl ?? course.courseimage
  // Only a validity check: the token-carrying URL it returns is never used here.
  if (!url || !toTokenFileUrl(url, { component: 'course', filearea: 'overviewfiles' })) return null
  return `/api/course-image?url=${encodeURIComponent(url)}`
}

function shortDescriptionFrom(summary: string, maxLen = 180): string {
  const plain = htmlToText(summary)
  if (plain.length <= maxLen) return plain
  return plain.slice(0, maxLen).replace(/[\s,.;:!?]+\S*$/, '') + '…'
}

/** A course's level, which sets its price: from its Moodle category, else the seed defaults. */
export function courseLevel(course: Pick<MoodleCourse, 'shortname' | 'categoryname'>): Level {
  return levelFromCategory(course.categoryname) ?? getCourseMetadata(course.shortname).level
}

/** A Moodle course as the public pages show it, priced from the pricing store. */
function mapMoodleCourse(course: MoodleCourse, pricing: PricingConfig): CourseData {
  const meta = getCourseMetadata(course.shortname)
  const level = courseLevel(course)
  // The seeded courses sit in level categories, so they keep a topical label instead.
  const category = KNOWN.has(course.shortname)
    ? meta.category
    : (htmlToText(course.categoryname) || meta.category)
  return {
    id: course.id,
    slug: course.shortname,
    title: htmlToText(course.fullname),
    shortDescription: shortDescriptionFrom(course.summary),
    overview: htmlToText(course.summary) || category,
    category,
    level,
    price: coursePrice(pricing, level),
    isFree: isFree(pricing, course.shortname),
    image: courseThumbnail(course) ?? meta.image,
    teachers: (course.contacts ?? []).map((c) => htmlToText(c.fullname)).filter(Boolean),
    moodleId: course.id,
  }
}

/**
 * Fetch the full catalog from Moodle (excluding Moodle's built-in Site frontpage course).
 *
 * If Moodle is unreachable: during a build, returns an empty list so the deploy still
 * succeeds (ISR pages refresh once Moodle is back); at runtime, throws, so a cached
 * page keeps its last good copy instead of caching an empty catalog.
 */
export async function getCatalog(): Promise<CourseData[]> {
  try {
    const [result, pricing] = await Promise.all([
      moodleAPI.getAllCoursesDetailed({ revalidate: 60 }),
      getPricing(),
    ])
    return (result.courses ?? [])
      .filter((c) => c.id !== FRONTPAGE_COURSE_ID && c.visible !== 0)
      .map((c) => mapMoodleCourse(c, pricing))
  } catch (err) {
    if (!isBuildPhase()) throw err
    console.error('[catalog] getCatalog failed during build; using an empty catalog:', err)
    return []
  }
}

/** A course looked up by slug, with whether it's hidden in Moodle ("Course visibility: Hide"). */
export type CourseBySlug = CourseData & { hidden: boolean }

/**
 * Look up a single course by its URL slug (= Moodle shortname). Returns null only when
 * the course doesn't exist; an outage throws (null during a build), so it's never cached
 * as a 404. Memoised per request, so a page and its generateMetadata share one lookup.
 */
const lookupCourseBySlug = cache(async (slug: string): Promise<CourseBySlug | null> => {
  try {
    const [result, pricing] = await Promise.all([
      moodleAPI.getCoursesByField('shortname', slug, { revalidate: 60 }),
      getPricing(),
    ])
    const course = result.courses?.[0]
    if (!course || course.id === FRONTPAGE_COURSE_ID) return null
    return { ...mapMoodleCourse(course, pricing), hidden: course.visible === 0 }
  } catch (err) {
    if (!isBuildPhase()) throw err
    console.error('[catalog] course lookup failed during build:', err, { slug })
    return null
  }
})

/**
 * A course for the public pages, checkout and free enrolment. A course hidden in
 * Moodle counts as not found, as in the catalog and the sitemap: it can't be seen,
 * bought or joined until it's shown again.
 */
export async function getCatalogCourseBySlug(slug: string): Promise<CourseBySlug | null> {
  const course = await lookupCourseBySlug(slug)
  return course && !course.hidden ? course : null
}

/**
 * A course including hidden ones, for the course player and the live room. Moodle
 * keeps hidden courses from students but not from staff, and those pages do the same:
 * check `hidden` before letting a learner in.
 */
export function getCourseBySlugIncludingHidden(slug: string): Promise<CourseBySlug | null> {
  return lookupCourseBySlug(slug)
}
