import 'server-only'
import { moodleAPI } from './client'
import { isBuildPhase } from '../build-phase'
import type { CourseModule, CourseSection } from './types'
import type { OutlineItemKind, OutlineSection } from '../courses'
import { htmlToText } from '../text'

// What learners see of a course's contents, shared by the course player and the
// public outline on the course page, so the outline never lists something the player
// won't show.

/**
 * Activities that need a Moodle login (quizzes, assignments, forums and the like).
 * Learners have no Moodle session, so these would only lead to Moodle's login page:
 * the player leaves them out, and so does the outline.
 */
const MOODLE_ONLY = new Set([
  'forum', 'quiz', 'assign', 'workshop', 'choice', 'feedback',
  'survey', 'chat', 'lesson', 'scorm', 'wiki', 'glossary', 'data',
])

function isLearnerModule(m: CourseModule): boolean {
  return m.visible !== 0 && m.visibleoncoursepage !== 0 && !MOODLE_ONLY.has(m.modname)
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
    .filter((s) => s.modules.length > 0 || (s.summary?.trim() ?? '') !== '')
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
  if (m.modname === 'page') return 'page'
  if (m.modname === 'url') return videoEmbedUrl(m.contents?.[0]?.fileurl ?? '') ? 'video' : 'link'
  if (m.modname === 'resource') {
    const file = m.contents?.find((c) => c.type === 'file')
    return file?.mimetype?.startsWith('video/') ? 'video' : 'document'
  }
  return 'other'
}

/**
 * A course's public outline: its section titles and the titles of the lessons learners
 * will find in the player. Text-and-media areas (labels) aren't listed: they have no
 * title of their own. Null only during a build with Moodle unreachable; at runtime an
 * outage throws, so a cached course page keeps its last good copy.
 */
export async function getCourseOutline(courseId: number): Promise<OutlineSection[] | null> {
  try {
    const sections = await moodleAPI.getCourseContents(courseId, { revalidate: 60 })
    return learnerSections(sections)
      .map((s) => ({
        title: sectionTitle(s),
        items: s.modules
          .filter((m) => m.modname !== 'label')
          .map((m) => ({ title: m.name, kind: itemKind(m) })),
      }))
      .filter((s) => s.items.length > 0)
  } catch (err) {
    if (!isBuildPhase()) throw err
    console.error('[catalog] course outline unavailable during build:', err, { courseId })
    return null
  }
}
