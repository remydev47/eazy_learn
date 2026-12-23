import 'server-only'
import { moodleAPI } from './client'
import { toTokenFileUrl } from './files'
import { isBuildPhase } from '../build-phase'
import { UPSTREAM_TIMEOUT_MS } from '../fetch-timeout'
import type { CourseModule, CourseModuleContent, CourseSection } from './types'
import type { OutlineItemKind, OutlineSection } from '../courses'
import { htmlToText } from '../text'

// What learners see of a course's contents, shared by the course player and the
// public outline on the course page, so the outline never lists something the player
// won't show.

/**
 * The activity types the player can show. Everything else is left out, there and in
 * the outline: quizzes, assignments, forums and most other activities need a Moodle
 * login, which learners don't have, and the rest (books, H5P...) the player can't
 * display yet.
 */
const PLAYABLE = new Set(['label', 'page', 'resource', 'url', 'folder'])

function isLearnerModule(m: CourseModule): boolean {
  return m.visible !== 0 && m.visibleoncoursepage !== 0 && PLAYABLE.has(m.modname)
}

/** True when an HTML field has text or media to show (Moodle may store "<p></p>"). */
export function hasContent(html: string | null | undefined): boolean {
  if (!html) return false
  return htmlToText(html) !== '' || /<(img|video|audio|iframe)\b/i.test(html)
}

/**
 * The sections and activities learners may see. The service token belongs to a
 * site-level account, so core_course_get_contents also returns what's hidden from
 * students (visible: 0) and activities kept off the course page; Moodle keeps those
 * from students, and so does this. Sections left with nothing to show are dropped.
 * Names come back as plain text (Moodle sends them escaped: "Q&amp;A").
 */
export function learnerSections(sections: CourseSection[]): CourseSection[] {
  return sections
    .filter((s) => s.visible !== 0)
    .map((s) => ({
      ...s,
      name: htmlToText(s.name),
      modules: (s.modules ?? [])
        .filter(isLearnerModule)
        .map((m) => ({ ...m, name: htmlToText(m.name) })),
    }))
    .filter((s) => s.modules.length > 0 || hasContent(s.summary))
}

export const sectionTitle = (s: Pick<CourseSection, 'name' | 'section'>) =>
  s.name || `Section ${s.section}`

/** The embeddable player URL for a YouTube or Vimeo link, or null. */
export function videoEmbedUrl(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]+)/)
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`
  const vim = url.match(/vimeo\.com\/(\d+)/)
  if (vim) return `https://player.vimeo.com/video/${vim[1]}`
  return null
}

function itemKind(m: CourseModule): OutlineItemKind {
  if (m.modname === 'url') return videoEmbedUrl(m.contents?.[0]?.fileurl ?? '') ? 'video' : 'link'
  if (m.modname === 'resource') {
    const file = m.contents?.find((c) => c.type === 'file')
    return file?.mimetype?.startsWith('video/') ? 'video' : 'document'
  }
  if (m.modname === 'folder') return 'document'
  return 'page'
}

/**
 * One step of the course player. Each activity is a lesson; a text-and-media area
 * (label) has no title of its own, so it's shown with the activity after it (or, at
 * the end of a section, the one before). A section with no activity, only text, is
 * one lesson named after the section.
 */
export interface Lesson {
  /** Its value in the player URL (?lesson=): the activity id, or "s<section id>". */
  key: string
  title: string
  kind: OutlineItemKind
  /** The activity, or null for a section shown as one lesson. */
  module: CourseModule | null
  /** The section summary (HTML), on the section's first lesson only. */
  summary: string
  /** Text-and-media areas shown before and after the activity. */
  before: CourseModule[]
  after: CourseModule[]
}

export interface LessonSection {
  title: string
  lessons: Lesson[]
}

/** The player's lessons, by section, from learnerSections(). */
export function buildLessons(sections: CourseSection[]): LessonSection[] {
  return sections.map((s) => {
    const lessons: Lesson[] = []
    let labels: CourseModule[] = []
    for (const m of s.modules) {
      if (m.modname === 'label') {
        labels.push(m)
        continue
      }
      lessons.push({
        key: String(m.id),
        title: m.name,
        kind: itemKind(m),
        module: m,
        summary: lessons.length === 0 ? s.summary ?? '' : '',
        before: labels,
        after: [],
      })
      labels = []
    }
    if (lessons.length === 0) {
      lessons.push({
        key: `s${s.id}`,
        title: sectionTitle(s),
        kind: 'page',
        module: null,
        summary: s.summary ?? '',
        before: labels,
        after: [],
      })
    } else {
      lessons[lessons.length - 1].after = labels
    }
    return { title: sectionTitle(s), lessons }
  })
}

/**
 * A course's public outline: its section titles and the titles of the lessons learners
 * will find in the player, the same list the player's sidebar shows. Null only during
 * a build with Moodle unreachable; at runtime an outage throws, so a cached course page
 * keeps its last good copy.
 */
export async function getCourseOutline(courseId: number): Promise<OutlineSection[] | null> {
  try {
    const sections = await moodleAPI.getCourseContents(courseId, { revalidate: 60 })
    return buildLessons(learnerSections(sections)).map((s) => ({
      title: s.title,
      items: s.lessons.map((l) => ({ title: l.title, kind: l.kind })),
    }))
  } catch (err) {
    if (!isBuildPhase()) throw err
    console.error('[catalog] course outline unavailable during build:', err, { courseId })
    return null
  }
}

/**
 * Moodle serves a page's body with its own files as bare relative names
 * (src="diagram.png"). Point each one at the file's Moodle URL from the activity's
 * contents, so rewriteAndSanitize() then routes it through /api/course-file.
 * Names that match no file are left alone.
 */
function linkPageFiles(html: string, files: CourseModuleContent[]): string {
  const byPath = new Map<string, string>()
  for (const f of files) {
    if (f.type !== 'file' || !f.fileurl || f.filename === 'index.html') continue
    byPath.set(`${(f.filepath ?? '/').replace(/^\/+/, '')}${f.filename}`, f.fileurl)
  }
  if (byPath.size === 0) return html
  return html.replace(/\b(src|href)=(["'])([^"']*)\2/gi, (whole, attr: string, quote: string, value: string) => {
    // Leave absolute URLs, site paths, anchors and data: URIs as they are.
    if (/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(value)) return whole
    let path = value.split(/[?#]/)[0].replace(/^\.\//, '')
    try {
      path = decodeURIComponent(path)
    } catch {
      // Not percent-encoded: use it as it is.
    }
    const url = byPath.get(path)
    return url ? `${attr}=${quote}${url}${quote}` : whole
  })
}

/**
 * The body of a page activity, as Moodle stores it (HTML, not yet sanitised), or null
 * when it has none. core_course_get_contents doesn't include it: it lists the body as
 * a file, index.html, which is fetched here with the service token (server-side only).
 * Throws when Moodle can't be reached or refuses.
 */
export async function getPageBody(m: CourseModule): Promise<string | null> {
  const index = m.contents?.find((c) => c.type === 'file' && c.filename === 'index.html')
  const url = toTokenFileUrl(index?.fileurl, { component: 'mod_page', filearea: 'content' })
  if (!url) return null
  url.searchParams.delete('forcedownload')
  const res = await fetch(url, {
    cache: 'no-store',
    redirect: 'manual',
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`Moodle page body: HTTP ${res.status}`)
  return linkPageFiles(await res.text(), m.contents ?? [])
}
